import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'

export async function listQuizzes(userId: string, courseId?: string, savedOnly = false) {
  const quizzes = await prisma.quiz.findMany({
    where: {
      userId,
      artifact: { is: { deletedAt: null, status: 'ready', ...(savedOnly ? { isSaved: true } : {}) } },
      ...(courseId ? { courseId } : {}),
    },
    include: {
      course: { select: { id: true, name: true, color: true } },
      _count: { select: { questions: true } },
      attempts: {
        where: { userId },
        orderBy: { startedAt: 'desc' },
        take: 1,
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  return quizzes.map((q) => {
    const lastAttempt = q.attempts[0]
    return {
      id: q.id,
      artifact_id: q.artifactId,
      title: q.title,
      course: q.course,
      questions_count: q._count.questions,
      last_attempt: lastAttempt
        ? {
            id: lastAttempt.id,
            status: lastAttempt.status,
            answered_count: lastAttempt.answeredCount,
            score_pct: lastAttempt.scorePct !== null ? Number(lastAttempt.scorePct) : null,
          }
        : null,
      created_at: q.createdAt.toISOString(),
    }
  })
}

export async function getQuizDetail(userId: string, quizId: string, includeAnswers = false) {
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, userId, artifact: { is: { deletedAt: null, status: 'ready' } } },
    include: {
      course: { select: { id: true, name: true, color: true } },
      questions: { orderBy: { position: 'asc' } },
    },
  })
  if (!quiz) throw AppError.notFound()

  return {
    id: quiz.id,
    title: quiz.title,
    course: quiz.course,
    questions: quiz.questions.map((q) => ({
      id: q.id,
      position: q.position,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      correct_answer: includeAnswers ? q.correctAnswer : undefined,
      explanation: includeAnswers ? q.explanation : undefined,
      difficulty: q.difficulty,
    })),
  }
}

export async function updateQuestion(
  userId: string,
  quizId: string,
  questionId: string,
  data: {
    prompt?: string
    options?: unknown
    correct_answer?: unknown
    explanation?: string
  }
) {
  const quiz = await prisma.quiz.findFirst({ where: { id: quizId, userId, artifact: { is: { deletedAt: null, status: 'ready' } } } })
  if (!quiz) throw AppError.notFound('Kuis tidak ditemukan')

  const question = await prisma.quizQuestion.findFirst({
    where: { id: questionId, quizId },
  })
  if (!question) throw AppError.notFound('Soal tidak ditemukan')

  const nextOptions = data.options !== undefined ? data.options : question.options
  const nextCorrectAnswer = data.correct_answer !== undefined ? data.correct_answer : question.correctAnswer
  const optionsAreValid = Array.isArray(nextOptions) && nextOptions.length === 4 &&
    new Set(nextOptions.map((option) => String(option).trim().toLowerCase())).size === 4 &&
    !nextOptions.some((option) => /semua\s+(benar|salah)/i.test(String(option)))
  if (!optionsAreValid || !evaluateQuizAnswer(nextOptions, nextCorrectAnswer, null).correctKey) {
    throw AppError.validation('Soal pilihan ganda harus memiliki empat opsi dan kunci jawaban yang cocok.')
  }

  return prisma.quizQuestion.update({
    where: { id: questionId },
    data: {
      prompt: data.prompt,
      options: data.options !== undefined ? (data.options as object) : undefined,
      correctAnswer: data.correct_answer !== undefined ? (data.correct_answer as object) : undefined,
      explanation: data.explanation,
    },
  })
}

export async function startOrResumeAttempt(userId: string, quizId: string, forceNew = false) {
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, userId, artifact: { is: { deletedAt: null, status: 'ready' } } },
    include: { _count: { select: { questions: true } } },
  })
  if (!quiz) throw AppError.notFound()
  if (quiz._count.questions === 0) throw AppError.runInvalidState('Kuis ini belum memiliki soal.')

  // Cek apakah ada attempt aktif (in_progress)
  let attempt = null

  if (!forceNew) {
    attempt = await prisma.quizAttempt.findFirst({
      where: { quizId, userId, status: 'in_progress' },
      include: { answers: true },
    })

    // Pulihkan attempt yang seluruh jawabannya sudah tersimpan sebagai hasil selesai.
    if (attempt && quiz._count.questions > 0 && attempt.answers.length >= quiz._count.questions) {
      await completeAttempt(userId, attempt.id)
      attempt = await prisma.quizAttempt.findUnique({
        where: { id: attempt.id },
        include: { answers: true },
      })
    }
  } else {
    // Jika pengguna memilih ulangi kuis, buang hanya attempt aktif yang belum selesai.
    const existingActive = await prisma.quizAttempt.findFirst({
      where: { quizId, userId, status: 'in_progress' },
      include: { answers: true },
    })
    if (existingActive) {
      if (existingActive.answers.length >= quiz._count.questions) {
        await completeAttempt(userId, existingActive.id)
      } else {
        await prisma.quizAttempt.update({
          where: { id: existingActive.id },
          data: { status: 'abandoned' },
        })
      }
    }
  }

  if (!attempt) {
    try {
      attempt = await prisma.quizAttempt.create({
        data: { quizId, userId, status: 'in_progress' },
        include: { answers: true },
      })
    } catch (error) {
      if (!(typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002')) throw error
      attempt = await prisma.quizAttempt.findFirst({
        where: { quizId, userId, status: 'in_progress' },
        include: { answers: true },
      })
      if (!attempt) throw error
    }
  }

  return {
    attempt: {
      id: attempt.id,
      status: attempt.status,
      answered_count: attempt.answeredCount,
      total: quiz._count.questions,
    },
    answers: attempt.answers.map((a) => ({
      question_id: a.questionId,
      answer: a.answer,
      is_correct: a.isCorrect,
    })),
  }
}

export function evaluateQuizAnswer(
  optionsRaw: unknown,
  correctAnswerRaw: unknown,
  submittedAnswerRaw: unknown
): { isCorrect: boolean; correctKey: string } {
  const options = Array.isArray(optionsRaw) ? optionsRaw : []

  const norm = (val: unknown): string =>
    typeof val === 'string' ? val.trim().toLowerCase() : ''

  // 1. Cari indeks opsi yang benar
  let correctIndex = -1

  for (let i = 0; i < options.length; i++) {
    const opt = options[i]
    const defaultLetter = String.fromCharCode(65 + i) // A, B, C, D
    const optObj = typeof opt === 'object' && opt !== null ? (opt as Record<string, unknown>) : null
    const optKey = (optObj?.key ? String(optObj.key) : defaultLetter).toUpperCase()
    const optId = optObj?.id ? String(optObj.id) : ''
    const optText = optObj ? String(optObj.text || optObj.label || '') : String(opt || '')

    if (typeof correctAnswerRaw === 'object' && correctAnswerRaw !== null) {
      const caObj = correctAnswerRaw as Record<string, unknown>
      if (caObj.id && optId && String(caObj.id) === optId) {
        correctIndex = i
        break
      }
      if (caObj.text && optText && norm(caObj.text) === norm(optText)) {
        correctIndex = i
        break
      }
      if (caObj.key && String(caObj.key).toUpperCase() === optKey) {
        correctIndex = i
        break
      }
    } else if (typeof correctAnswerRaw === 'string' || typeof correctAnswerRaw === 'number') {
      const caStr = String(correctAnswerRaw).trim()
      if (caStr.toUpperCase() === optKey) {
        correctIndex = i
        break
      }
      if (optId && caStr === optId) {
        correctIndex = i
        break
      }
      if (optText && norm(caStr) === norm(optText)) {
        correctIndex = i
        break
      }
      if (caStr === String(i)) {
        correctIndex = i
        break
      }
    }
  }

  if (correctIndex < 0 || correctIndex >= options.length) return { isCorrect: false, correctKey: '' }

  const safeCorrectIndex = Math.max(0, Math.min(correctIndex, Math.max(0, options.length - 1)))
  const correctOpt = options[safeCorrectIndex]
  const correctOptObj = typeof correctOpt === 'object' && correctOpt !== null ? (correctOpt as Record<string, unknown>) : null
  const correctLetterKey = (correctOptObj?.key ? String(correctOptObj.key) : String.fromCharCode(65 + safeCorrectIndex)).toUpperCase()
  const correctOptId = correctOptObj?.id ? String(correctOptObj.id) : ''
  const correctOptText = correctOptObj ? String(correctOptObj.text || correctOptObj.label || '') : String(correctOpt || '')

  // 2. Evaluasi apakah submittedAnswerRaw cocok dengan opsi yang benar
  let isCorrect = false

  if (JSON.stringify(submittedAnswerRaw) === JSON.stringify(correctAnswerRaw)) {
    isCorrect = true
  } else if (typeof submittedAnswerRaw === 'string' || typeof submittedAnswerRaw === 'number') {
    const ansStr = String(submittedAnswerRaw).trim()
    const ansUpper = ansStr.toUpperCase()
    if (ansUpper === correctLetterKey) {
      isCorrect = true
    } else if (correctOptId && ansStr === correctOptId) {
      isCorrect = true
    } else if (correctOptText && norm(ansStr) === norm(correctOptText)) {
      isCorrect = true
    } else if (ansStr === String(safeCorrectIndex)) {
      isCorrect = true
    }
  } else if (typeof submittedAnswerRaw === 'object' && submittedAnswerRaw !== null) {
    const ansObj = submittedAnswerRaw as Record<string, unknown>
    if (ansObj.key && String(ansObj.key).toUpperCase() === correctLetterKey) {
      isCorrect = true
    } else if (ansObj.id && correctOptId && String(ansObj.id) === correctOptId) {
      isCorrect = true
    } else if (ansObj.text && correctOptText && norm(ansObj.text) === norm(correctOptText)) {
      isCorrect = true
    }
  }

  return { isCorrect, correctKey: correctLetterKey }
}

function isValidQuizSelection(optionsRaw: unknown, submittedAnswer: unknown): boolean {
  if (!Array.isArray(optionsRaw) || optionsRaw.length === 0) return false
  const answer = typeof submittedAnswer === 'object' && submittedAnswer !== null
    ? submittedAnswer as Record<string, unknown>
    : null
  const value = typeof submittedAnswer === 'string' || typeof submittedAnswer === 'number'
    ? String(submittedAnswer).trim()
    : ''
  if (!answer && !value) return false

  return optionsRaw.some((option, index) => {
    const optionObject = typeof option === 'object' && option !== null
      ? option as Record<string, unknown>
      : null
    const key = String(optionObject?.key || String.fromCharCode(65 + index)).toUpperCase()
    const id = String(optionObject?.id || '')
    const text = String(optionObject?.text || optionObject?.label || option || '')
    if (answer) {
      return Boolean(
        (answer.key && String(answer.key).toUpperCase() === key) ||
        (answer.id && id && String(answer.id) === id) ||
        (answer.text && String(answer.text).trim().toLowerCase() === text.trim().toLowerCase())
      )
    }
    return value.toUpperCase() === key ||
      (id !== '' && value === id) ||
      value.toLowerCase() === text.trim().toLowerCase() ||
      value === String(index)
  })
}

export async function submitQuestionAnswer(
  userId: string,
  attemptId: string,
  questionId: string,
  answer: unknown
) {
  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: attemptId, userId, status: 'in_progress' },
  })
  if (!attempt) throw AppError.notFound('Sesi kuis tidak aktif.')

  const existingAnswer = await prisma.quizAttemptAnswer.findUnique({
    where: {
      attemptId_questionId: { attemptId, questionId },
    },
  })
  if (existingAnswer) {
    throw new AppError('ALREADY_ANSWERED', 409, 'Soal ini sudah dijawab.')
  }

  const question = await prisma.quizQuestion.findUnique({
    where: { id: questionId },
  })
  if (!question || question.quizId !== attempt.quizId) throw AppError.notFound('Soal tidak ditemukan.')
  if (!isValidQuizSelection(question.options, answer)) throw AppError.validation('Pilih salah satu opsi jawaban yang tersedia.')

  const evaluation = evaluateQuizAnswer(question.options, question.correctAnswer, answer)
  const isCorrect = evaluation.isCorrect

  try {
    return await prisma.$transaction(async (tx) => {
      const savedAnswer = await tx.quizAttemptAnswer.create({
        data: { attemptId, questionId, answer: answer as object, isCorrect },
      })

      await tx.quizAttempt.update({
        where: { id: attemptId },
        data: {
          answeredCount: { increment: 1 },
          correctCount: isCorrect ? { increment: 1 } : undefined,
        },
      })

      return {
        is_correct: isCorrect,
        correct_answer: question.correctAnswer,
        correct_option_key: evaluation.correctKey,
        explanation: question.explanation,
        source_refs: question.sourceRefs,
        answered_at: savedAnswer.answeredAt.toISOString(),
      }
    })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      throw new AppError('ALREADY_ANSWERED', 409, 'Soal ini sudah dijawab.')
    }
    throw error
  }
}

export async function completeAttempt(userId: string, attemptId: string) {
  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: attemptId, userId },
    include: {
      quiz: { include: { _count: { select: { questions: true } } } },
      answers: true,
    },
  })
  if (!attempt) throw AppError.notFound()

  if (attempt.status === 'completed') {
    return {
      id: attempt.id,
      status: attempt.status,
      score_pct: attempt.scorePct ? Number(attempt.scorePct) : 0,
      correct_count: attempt.answers.filter((answer) => answer.isCorrect).length,
      total_questions: attempt.quiz._count.questions,
    }
  }
  if (attempt.status !== 'in_progress') throw AppError.runInvalidState('Attempt kuis ini tidak dapat diselesaikan.')

  const total = attempt.quiz._count.questions
  if (total === 0 || attempt.answers.length !== total) {
    throw AppError.validation('Jawab semua soal sebelum menyelesaikan kuis.', {
      answered: attempt.answers.length,
      total,
    })
  }
  const correct = attempt.answers.filter((a) => a.isCorrect).length
  const scorePct = total > 0 ? (correct / total) * 100 : 0

  return prisma.$transaction(async (tx) => {
    const completion = await tx.quizAttempt.updateMany({
      where: { id: attemptId, userId, status: 'in_progress' },
      data: {
        status: 'completed',
        correctCount: correct,
        scorePct: scorePct,
        completedAt: new Date(),
      },
    })

    if (completion.count === 0) {
      const current = await tx.quizAttempt.findFirst({ where: { id: attemptId, userId } })
      if (!current || current.status !== 'completed') throw AppError.runInvalidState('Attempt kuis ini tidak dapat diselesaikan.')
      return {
        id: current.id,
        status: current.status,
        score_pct: current.scorePct ? Number(current.scorePct) : 0,
        correct_count: current.correctCount,
        total_questions: total,
      }
    }

    // Tulis study_logs
    await tx.studyLog.create({
      data: {
        userId,
        courseId: attempt.quiz.courseId,
        source: 'quiz',
        startedAt: attempt.startedAt,
        minutes: Math.max(1, Math.min(60, Math.ceil((Date.now() - attempt.startedAt.getTime()) / 60_000))),
      },
    })

    return {
      id: attempt.id,
      status: 'completed',
      score_pct: scorePct,
      correct_count: correct,
      total_questions: total,
    }
  })
}

export async function getAttemptSummary(userId: string, attemptId: string) {
  const attempt = await prisma.quizAttempt.findFirst({
    where: { id: attemptId, userId },
    include: {
      quiz: {
        include: {
          questions: { orderBy: { position: 'asc' } },
        },
      },
      answers: true,
    },
  })
  if (!attempt) throw AppError.notFound()
  if (attempt.status !== 'completed') throw AppError.runInvalidState('Hasil kuis tersedia setelah semua soal selesai dijawab.')

  const answersMap = new Map(attempt.answers.map((a) => [a.questionId, a]))

  return {
    id: attempt.id,
    quiz_id: attempt.quizId,
    quiz_title: attempt.quiz.title,
    status: attempt.status,
    score_pct: attempt.scorePct !== null ? Number(attempt.scorePct) : null,
    started_at: attempt.startedAt.toISOString(),
    completed_at: attempt.completedAt?.toISOString() || null,
    questions: attempt.quiz.questions.map((q) => {
      const userAns = answersMap.get(q.id)
      const evaluation = evaluateQuizAnswer(q.options, q.correctAnswer, userAns?.answer)
      return {
        id: q.id,
        position: q.position,
        prompt: q.prompt,
        options: q.options,
        user_answer: userAns ? userAns.answer : null,
        is_correct: userAns ? userAns.isCorrect : null,
        correct_answer: q.correctAnswer,
        correct_option_key: evaluation.correctKey,
        explanation: q.explanation,
      }
    }),
  }
}

