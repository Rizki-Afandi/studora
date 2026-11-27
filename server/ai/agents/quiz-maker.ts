import 'server-only'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { AgentRunner, AgentContext } from './types'
import * as prompt from '../prompts/quiz-maker'
import { validateRefs } from '../rag/cite'
import { isLiveAiConfigured, callStructuredLlm } from '../models'

const SourceRefSchema = z.object({
  material_id: z.string(),
  chunk_id: z.string().optional(),
  page: z.number().optional(),
  quote: z.string().optional(),
})

const QuestionSchema = z.object({
  prompt: z.string().min(8),
  options: z.array(z.string().min(1)).length(4).refine((options) =>
    new Set(options.map((option) => option.trim().toLowerCase())).size === 4 &&
    !options.some((option) => /semua\s+(benar|salah)/i.test(option)),
  'Setiap opsi harus berbeda dan tidak boleh memakai pilihan semua benar atau semua salah.'),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  source_refs: z.array(SourceRefSchema).default([]),
})

export const QuizOutputSchema = z.object({
  title: z.string(),
  questions: z.array(QuestionSchema),
})

export type QuizOutput = z.infer<typeof QuizOutputSchema>

function buildSourceBackedFallback(
  chunks: Awaited<ReturnType<AgentContext['retrieve']>>,
  count: number,
  materialTitle: string
): QuizOutput {
  const facts = chunks.flatMap((chunk) =>
    chunk.content
      .split(/(?<=[.!?])\s+|\n+/)
      .map((text) => text.trim())
      .filter((text) => text.length >= 24)
      .map((sourceText) => {
        const text = sourceText.replace(/^[-*#\d.\s]+/, '').trim()
        const patterns = [
          {
            kind: 'definition',
            regex: /^(.{2,90}?)\s+(?:adalah|merupakan|ialah|yaitu)\s+(.{10,})$/i,
            question: (term: string) => `Apa pengertian ${term} menurut materi?`,
          },
          {
            kind: 'purpose',
            regex: /^(.{2,90}?)\s+(?:berfungsi|digunakan|bertujuan|berperan)\s+(?:sebagai\s+|untuk\s+)?(.{10,})$/i,
            question: (term: string) => `Apa fungsi atau tujuan utama ${term} dalam materi?`,
          },
          {
            kind: 'components',
            regex: /^(.{2,90}?)\s+(?:terdiri dari|terdiri atas|meliputi|mencakup|terbagi menjadi)\s+(.{10,})$/i,
            question: (term: string) => `Unsur atau tahapan apa yang membentuk ${term}?`,
          },
          {
            kind: 'cause',
            regex: /^(.{2,90}?)\s+(?:menyebabkan|mengakibatkan|berdampak pada|berkontribusi terhadap)\s+(.{10,})$/i,
            question: (term: string) => `Apa dampak dari ${term} menurut materi?`,
          },
        ]

        for (const pattern of patterns) {
          const match = text.match(pattern.regex)
          if (match) {
            return {
              chunk,
              sourceText,
              term: match[1].trim(),
              answer: match[2].trim().slice(0, 180),
              kind: pattern.kind,
              question: pattern.question(match[1].trim()),
            }
          }
        }

        const term = text.split(/\s+(?:dapat|akan|mampu|memiliki|mempunyai|menjadi)\s+/i)[0].slice(0, 80).trim()
        return {
          chunk,
          sourceText,
          term: term || 'konsep tersebut',
          answer: text.slice(0, 180),
          kind: 'concept',
          question: `Bagaimana konsep ${term || 'tersebut'} berperan menurut materi?`,
        }
      })
  )

  if (facts.length === 0) {
    throw new Error('Teks materi terlalu singkat untuk dijadikan soal. Unggah materi yang berisi penjelasan lengkap, lalu coba lagi.')
  }

  return {
    title: `Latihan Pemahaman ${materialTitle}`,
    questions: Array.from({ length: count }, (_, index) => {
      const fact = facts[index % facts.length]
      const distractors = facts
        .filter((candidate) => candidate.kind === fact.kind && candidate.answer.toLowerCase() !== fact.answer.toLowerCase())
        .concat(facts.filter((candidate) => candidate.kind !== fact.kind))
        .map((candidate) => candidate.answer)
        .filter((answer) => answer.toLowerCase() !== fact.answer.toLowerCase())
      const options = [fact.answer]
      for (const candidate of distractors) {
        if (!options.some((option) => option.toLowerCase() === candidate.toLowerCase())) options.push(candidate)
        if (options.length === 4) break
      }
      const fallbackOptions = [
        `Bukan ${fact.answer}`,
        `Hal yang tidak berkaitan dengan ${fact.term}`,
        `Kebalikan dari konsep ${fact.term}`,
      ]
      for (const candidate of fallbackOptions) {
        if (!options.some((option) => option.toLowerCase() === candidate.toLowerCase())) options.push(candidate)
        if (options.length === 4) break
      }

      return {
        prompt: fact.question,
        options,
        correct_index: 0,
        explanation: `${fact.answer}. Dasar jawaban ini terdapat pada materi: “${fact.sourceText.slice(0, 200)}”`,
        difficulty: 'medium' as const,
        source_refs: [{
          material_id: fact.chunk.material_id,
          chunk_id: fact.chunk.chunk_id,
          page: fact.chunk.page_start,
          quote: fact.sourceText.slice(0, 200),
        }],
      }
    }),
  }
}

export const quizMakerAgent: AgentRunner<QuizOutput> = {
  id: 'quiz_maker',
  promptVersion: prompt.version,
  outputSchema: QuizOutputSchema,

  async run(ctx: AgentContext): Promise<QuizOutput> {
    await ctx.emit('Agen Pembuat Kuis: menyusun soal pilihan ganda...')

    const chunks = await ctx.retrieve('evaluasi kuis uji pemahaman', {
      materialIds: ctx.materials.map((m) => m.id),
      k: 6,
    })

    const count = Number(ctx.settings.options.quiz_count) || 5
    if (chunks.length === 0) {
      throw new Error('Tidak ditemukan kutipan sumber untuk membuat kuis yang dapat diverifikasi.')
    }

    // 1. Eksekusi Model AI Nyata (jika API key terhubung)
    if (isLiveAiConfigured() && chunks.length > 0) {
      try {
        await ctx.emit('Agen Pembuat Kuis: memanggil model AI untuk menyusun soal evaluasi...')
        const liveOutput = await callStructuredLlm<QuizOutput>({
          modelRole: 'reasoning',
          schema: QuizOutputSchema,
          systemPrompt: prompt.system,
          maxOutputTokens: 2500,
          userId: ctx.userId,
          priorityLane: 'P2',
          userPrompt: prompt.buildUser({
            quizCount: count,
            concepts: null,
            goal: ctx.goalText,
            sources: chunks.map((c) => ({
              chunk_id: c.chunk_id,
              material_id: c.material_id,
              content: c.content,
            })),
          }),
        })

        if (liveOutput?.questions && liveOutput.questions.length > 0) {
          if (liveOutput.questions.length !== count) {
            throw new Error(`Model menghasilkan ${liveOutput.questions.length} soal, sedangkan ${count} diminta.`)
          }
        const allowedChunks = new Map(chunks.map((chunk) => [chunk.chunk_id, chunk]))
          const validatedQuestions = liveOutput.questions.map((q) => ({
            ...q,
          source_refs: validateRefs(q.source_refs, chunks).filter((ref) => {
            const source = ref.chunk_id ? allowedChunks.get(ref.chunk_id) : undefined
            return Boolean(source && source.material_id === ref.material_id && ref.quote)
          }),
          }))
        if (validatedQuestions.some((question) => new Set(question.options.map((option) => option.trim().toLowerCase())).size !== 4)) {
          throw new Error('Soal kuis harus memiliki empat opsi yang berbeda.')
        }
          if (validatedQuestions.some((question) => question.source_refs.length === 0)) {
            throw new Error('Sebagian soal tidak memiliki kutipan sumber yang valid.')
          }
          await ctx.emit(`Agen Pembuat Kuis: berhasil menyusun ${validatedQuestions.length} soal latihan dari model AI.`)
          return {
            title: liveOutput.title || `Latihan Pemahaman ${ctx.materials[0]?.title || 'Kuliah'}`,
            questions: validatedQuestions,
          }
        }
      } catch (err) {
        console.warn('[QuizMakerAgent] Gagal memanggil LLM nyata, fallback ke mode deterministik:', err instanceof Error ? err.message : err)
      }
    }

    const fallback = buildSourceBackedFallback(
      chunks,
      count,
      ctx.materials[0]?.title || 'Kuliah'
    )
    await ctx.emit(`Agen Pembuat Kuis: model AI tidak tersedia, ${fallback.questions.length} soal dibuat langsung dari kutipan materi.`)
    return fallback
  },

  async persist(ctx: AgentContext, out: QuizOutput, tx): Promise<void> {
    // 1. Save step output
    await tx.workflowStepOutput.upsert({
      where: {
        stepId: ctx.stepId,
      },
      update: { data: out as unknown as Prisma.InputJsonValue },
      create: {
        stepId: ctx.stepId,
        data: out as unknown as Prisma.InputJsonValue,
      },
    })

    // 2. Delete old draft quiz artifact
    const existing = await tx.artifact.findFirst({
      where: { runId: ctx.runId, type: 'practice_quiz', isSaved: false },
    })
    if (existing) {
      const quiz = await tx.quiz.findFirst({ where: { artifactId: existing.id } })
      if (quiz) {
        await tx.quizQuestion.deleteMany({ where: { quizId: quiz.id } })
        await tx.quiz.delete({ where: { id: quiz.id } })
      }
      await tx.artifact.delete({ where: { id: existing.id } })
    }

    // 3. Create artifact
    const artifact = await tx.artifact.create({
      data: {
        userId: ctx.userId,
        runId: ctx.runId,
        courseId: ctx.courseId,
        title: out.title,
        type: 'practice_quiz',
        status: 'ready',
        isSaved: false,
      },
    })

    // 4. Create Quiz
    const quiz = await tx.quiz.create({
      data: {
        artifactId: artifact.id,
        userId: ctx.userId,
        courseId: ctx.courseId,
        title: out.title,
      },
    })

    // Sebarkan posisi jawaban benar secara merata di seluruh soal.
    const correctPositions: number[] = []
    while (correctPositions.length < out.questions.length) {
      const cycle = [0, 1, 2, 3]
      for (let i = cycle.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[cycle[i], cycle[j]] = [cycle[j], cycle[i]]
      }
      correctPositions.push(...cycle)
    }

    // 5. Create questions with shuffled options
    for (let i = 0; i < out.questions.length; i++) {
      const q = out.questions[i]
      const correctOption = {
        id: `opt_${q.correct_index + 1}`,
        text: q.options[q.correct_index],
      }
      const distractors = q.options.flatMap((opt, optIdx) => optIdx === q.correct_index ? [] : [{
        id: `opt_${optIdx + 1}`,
        text: opt,
      }])
      for (let index = distractors.length - 1; index > 0; index--) {
        const swapIndex = Math.floor(Math.random() * (index + 1))
        ;[distractors[index], distractors[swapIndex]] = [distractors[swapIndex], distractors[index]]
      }
      const shuffled = [...distractors]
      shuffled.splice(correctPositions[i], 0, correctOption)

      await tx.quizQuestion.create({
        data: {
          quizId: quiz.id,
          position: i + 1,
          prompt: q.prompt,
          options: shuffled.map((o) => ({ id: o.id, text: o.text })),
          correctAnswer: { id: correctOption.id, text: correctOption.text },
          explanation: q.explanation,
          difficulty: q.difficulty,
          grounded: true,
          sourceRefs: q.source_refs as unknown as Prisma.InputJsonValue,
        },
      })
    }
  },
}
