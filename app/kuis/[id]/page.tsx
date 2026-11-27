'use client'

import React, { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  RotateCw,
  AlertCircle,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { QuizCard, QuizQuestionData } from '@/src/ui/domain/QuizCard'
import { DotMatrix, QuestionResultItem } from '@/src/ui/domain/DotMatrix'
import { Button } from '@/src/ui/primitives/Button'
import { getErrorMessage } from '@/lib/errors'

interface QuizDetailResponse {
  id: string
  title: string
  course?: { name: string } | null
  questions: Array<{
    id: string
    position: number
    type: string
    prompt: string
    options: unknown
    difficulty?: string
  }>
}

function KuisPlayerContent() {
  const params = useParams()
  const router = useRouter()
  const quizId = params?.id as string
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: `/kuis/${quizId}`,
    title: 'Pengerjaan Kuis Latihan',
    entityType: 'quiz',
    entityId: quizId,
  })

  const [quizData, setQuizData] = useState<QuizDetailResponse | null>(null)
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [completionError, setCompletionError] = useState<string | null>(null)
  const [isRestarting, setIsRestarting] = useState(false)

  // Hasil Jawaban per Soal untuk Dot-Matrix
  const [results, setResults] = useState<QuestionResultItem[]>([])
  const [isCompleted, setIsCompleted] = useState(false)

  // Helper untuk membuat atau me-restart sesi kuis
  const startNewAttempt = async (forceRestart = false): Promise<string> => {
    const attemptRes = await fetch(`/api/v1/quizzes/${quizId}/attempts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restart: forceRestart }),
    })
    if (!attemptRes.ok) throw new Error('Gagal menyiapkan sesi pengerjaan kuis baru.')
    const attemptJson = await attemptRes.json()
    const newAttemptId: string = attemptJson.data.attempt.id
    setAttemptId(newAttemptId)

    if (forceRestart) {
      setResults([])
      setCurrentQuestionIndex(0)
      setIsCompleted(false)
      setCompletionError(null)
    }
    return newAttemptId
  }

  useEffect(() => {
    if (!quizId || sessionPending) return
    if (!session?.user) {
      router.push('/masuk')
      return
    }

    const initQuizAndAttempt = async () => {
      try {
        // 1. Ambil detail kuis
        const quizRes = await fetch(`/api/v1/quizzes/${quizId}`)
        if (!quizRes.ok) throw new Error('Kuis tidak ditemukan.')
        const quizJson = await quizRes.json()
        setQuizData(quizJson.data)

        // 2. Mulai atau lanjutkan attempt
        const attemptRes = await fetch(`/api/v1/quizzes/${quizId}/attempts`, {
          method: 'POST',
        })
        if (!attemptRes.ok) throw new Error('Gagal menyiapkan sesi pengerjaan kuis.')
        const attemptJson = await attemptRes.json()
        setAttemptId(attemptJson.data.attempt.id)

        // Petakan jawaban yang sudah ada jika melanjutkan
        if (attemptJson.data.answers && attemptJson.data.answers.length > 0) {
          const answersByQuestion = new Map<string, { is_correct?: unknown }>(
            attemptJson.data.answers.map((answer: { question_id: string; is_correct?: unknown }) => [answer.question_id, answer])
          )
          const mappedResults: QuestionResultItem[] = quizJson.data.questions.flatMap(
            (question: { id: string }, index: number) => {
              const answer = answersByQuestion.get(question.id)
              return answer ? [{ questionNumber: index + 1, isCorrect: Boolean(answer.is_correct) }] : []
            }
          )
          setResults(mappedResults)

          const totalQuestions = quizJson.data.questions.length
          if (attemptJson.data.attempt.status === 'completed' || (attemptJson.data.answers.length >= totalQuestions && totalQuestions > 0)) {
            setIsCompleted(true)
          } else {
            const nextQuestionIndex = quizJson.data.questions.findIndex(
              (question: { id: string }) => !answersByQuestion.has(question.id)
            )
            setCurrentQuestionIndex(Math.max(0, nextQuestionIndex))
          }
        }
      } catch (err: unknown) {
        setError(getErrorMessage(err, 'Kendala memuat kuis.'))
      } finally {
        setLoading(false)
      }
    }

    const timer = window.setTimeout(() => void initQuizAndAttempt(), 0)
    return () => window.clearTimeout(timer)
  }, [quizId, session?.user, sessionPending, router])

  // Kirim Jawaban Soal Aktif (Pola P-15)
  const handleAnswerSubmit = async (selectedKey: string) => {
    if (!quizData) {
      throw new Error('Data kuis belum tersedia.')
    }

    let activeAttemptId = attemptId
    if (!activeAttemptId) {
      activeAttemptId = await startNewAttempt(false)
    }

    const currentQ = quizData.questions[currentQuestionIndex]

    let res = await fetch(`/api/v1/quiz-attempts/${activeAttemptId}/answers/${currentQ.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: selectedKey }),
    })

    // Pemulihan otomatis jika sesi tidak aktif atau kedaluwarsa
    if (!res.ok && res.status === 404) {
      const errJson = await res.json().catch(() => ({}))
      if (errJson.error?.message === 'Sesi kuis tidak aktif.' || errJson.error?.code === 'NOT_FOUND') {
        const freshAttemptId = await startNewAttempt(true)
        activeAttemptId = freshAttemptId
        res = await fetch(`/api/v1/quiz-attempts/${freshAttemptId}/answers/${currentQ.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answer: selectedKey }),
        })
      } else {
        throw new Error(errJson.error?.message || 'Gagal mengirimkan jawaban.')
      }
    }

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}))
      if (errJson.error?.code === 'ALREADY_ANSWERED') {
        window.location.reload()
      }
      throw new Error(errJson.error?.message || 'Gagal mengirimkan jawaban.')
    }

    const { data: answerResult } = await res.json()

    // Catat ke daftar hasil dot-matrix
    const isCorrect = Boolean(answerResult.is_correct)
    setResults((prev) => [
      ...prev,
      {
        questionNumber: currentQuestionIndex + 1,
        isCorrect,
      },
    ])

    // Selesaikan key opsi yang benar secara pasti
    const optionsRaw = Array.isArray(currentQ.options) ? currentQ.options : []
    const currentQOptions = optionsRaw.map(normalizeQuizOption)

    let resolvedCorrectKey = answerResult.correct_option_key
    if (!resolvedCorrectKey && answerResult.correct_answer) {
      const ca = answerResult.correct_answer
      const found = currentQOptions.find((opt) => {
        if (typeof ca === 'string') {
          return (
            opt.key === ca.toUpperCase() ||
            opt.id === ca ||
            opt.text.trim().toLowerCase() === ca.trim().toLowerCase()
          )
        }
        if (typeof ca === 'object' && ca !== null) {
          if (ca.key && opt.key === String(ca.key).toUpperCase()) return true
          if (ca.id && opt.id === String(ca.id)) return true
          if (ca.text && opt.text.trim().toLowerCase() === String(ca.text).trim().toLowerCase()) return true
        }
        return false
      })
      resolvedCorrectKey = found ? found.key : (typeof ca === 'string' && /^[A-Z]$/i.test(ca) ? ca.toUpperCase() : '')
    }

    return {
      isCorrect: isCorrect && Boolean(resolvedCorrectKey),
      correctOptionKey: resolvedCorrectKey || '',
      explanation: answerResult.explanation || 'Penjelasan telah disesuaikan dengan modul sumber.',
      sourceRefs: Array.isArray(answerResult.source_refs) ? answerResult.source_refs : [],
    }
  }

  // Lanjut ke soal berikutnya atau selesaikan kuis
  const handleNext = async () => {
    if (!quizData) return

    if (currentQuestionIndex + 1 < quizData.questions.length) {
      setCurrentQuestionIndex((prev) => prev + 1)
    } else {
      // Soal terakhir -> Selesaikan kuis
      try {
        if (!attemptId) throw new Error('Sesi kuis tidak ditemukan. Muat ulang kuis untuk melanjutkan.')
        const completeRes = await fetch(`/api/v1/quiz-attempts/${attemptId}/complete`, {
          method: 'POST',
        })
        if (!completeRes.ok) {
          const result = await completeRes.json().catch(() => null)
          throw new Error(result?.error?.message || 'Kuis belum dapat diselesaikan.')
        }
        setIsCompleted(true)
        setCompletionError(null)
      } catch (err: unknown) {
        setCompletionError(getErrorMessage(err, 'Kuis belum dapat diselesaikan.'))
      }
    }
  }

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
        Menyiapkan lembar kartu soal kuis...
      </div>
    )
  }

  if (error || !quizData || quizData.questions.length === 0) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-[var(--bahaya)] mx-auto" />
        <h2 className="text-base font-semibold text-[var(--tinta)]">Soal Kuis Tidak Ditemukan</h2>
        <p className="text-xs text-[var(--tinta-redup)]">{error || 'Kuis ini belum memiliki daftar pertanyaan.'}</p>
        <Link href="/kuis">
          <Button variant="default" size="sm">
            Kembali ke Daftar Kuis
          </Button>
        </Link>
      </div>
    )
  }

  // Tampilan Hasil Akhir Setelah Kuis Selesai (Dot-Matrix Pola P-15 & §5.4)
  if (isCompleted) {
    const correctCount = results.filter((r) => r.isCorrect).length
    const totalCount = quizData.questions.length
    const scorePct = Math.round((correctCount / totalCount) * 100)

    return (
      <div data-ai-entity="quiz" data-ai-id={quizData.id} className="max-w-2xl mx-auto space-y-6">
        <div className="p-6 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] text-center space-y-3">
          <span className="text-xs text-[var(--tosca)] font-bold uppercase tracking-wider block">
            Latihan Mandiri Selesai
          </span>
          <h1 className="text-2xl font-bold text-[var(--tinta)]">
            {quizData.title}
          </h1>

          {/* Skor Persentase Tabular */}
          <div className="py-3">
            <span className="text-5xl font-bold text-[var(--biru-tinta)] tabular-nums">
              {scorePct}%
            </span>
            <p className="text-xs text-[var(--tinta-redup)] mt-1 font-medium">
              Berhasil menjawab <strong className="text-[var(--tinta)]">{correctCount}</strong> dari {totalCount} pertanyaan dengan benar.
            </p>
          </div>

          {/* Pola P-15: Dot-Matrix Hasil (Bentuk Berbeda Sesuai §5.4) */}
          <DotMatrix results={results} className="text-left my-4" />

          {/* Tombol Aksi */}
          <div className="pt-3 border-t border-[var(--garis)] flex items-center justify-center gap-3">
            <Link href="/kuis">
              <Button variant="outline" size="sm">
                Kembali ke Daftar Kuis
              </Button>
            </Link>
            <Button
              variant="default"
              size="sm"
              disabled={isRestarting}
              onClick={async () => {
                setIsRestarting(true)
                try {
                  await startNewAttempt(true)
                } catch (err: unknown) {
                  setError(getErrorMessage(err, 'Gagal memulai ulang sesi kuis.'))
                } finally {
                  setIsRestarting(false)
                }
              }}
            >
              <RotateCw className={`w-3.5 h-3.5 mr-1.5 ${isRestarting ? 'animate-spin' : ''}`} />
              {isRestarting ? 'Menyiapkan Kuis...' : 'Coba Ulangi Kuis'}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Siapkan Data Soal Aktif untuk QuizCard (Pola P-15)
  const currentQ = quizData.questions[currentQuestionIndex]
  let parsedOptions: ReturnType<typeof normalizeQuizOption>[] = []
  if (Array.isArray(currentQ.options)) {
    parsedOptions = currentQ.options.map(normalizeQuizOption)
  }

  const questionCardData: QuizQuestionData = {
    id: currentQ.id,
    questionIndex: currentQuestionIndex + 1,
    totalQuestions: quizData.questions.length,
    text: currentQ.prompt,
    options: parsedOptions,
  }

  return (
    <div data-ai-entity="quiz" data-ai-id={quizData.id} className="space-y-4">
      {/* Navigasi Keluar Kuis */}
      <div className="max-w-2xl mx-auto flex items-center justify-between pb-2 border-b border-[var(--garis)]">
        <Link
          href="/kuis"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--tinta-redup)] hover:text-[var(--biru-tinta)] font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Keluar dari Kuis
        </Link>
        <span className="text-xs font-semibold text-[var(--tinta-redup)]">
          {quizData.title}
        </span>
      </div>

      {/* Kartu Satu Soal (Pola P-15) */}
      <QuizCard
        key={currentQ.id}
        question={questionCardData}
        onAnswerSubmit={handleAnswerSubmit}
        onNext={handleNext}
        isLastQuestion={currentQuestionIndex + 1 === quizData.questions.length}
      />
      {completionError && <p role="alert" className="max-w-2xl mx-auto text-xs text-[var(--bahaya)]">{completionError}</p>}
    </div>
  )
}

function normalizeQuizOption(option: unknown, index: number): { id: string; key: string; text: string } {
  if (typeof option === 'string') {
    return { id: String(index), key: String.fromCharCode(65 + index), text: option }
  }

  if (typeof option !== 'object' || option === null) {
    return { id: String(index), key: String.fromCharCode(65 + index), text: '' }
  }

  const value = option as Record<string, unknown>
  return {
    id: String(value.id ?? index),
    key: String(value.key ?? String.fromCharCode(65 + index)),
    text: String(value.text ?? value.label ?? ''),
  }
}

export default function KuisPlayerPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan lembar soal kuis...
        </div>
      }
    >
      <KuisPlayerContent />
    </Suspense>
  )
}
