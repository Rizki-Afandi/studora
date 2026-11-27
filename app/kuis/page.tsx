'use client'

import React, { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  HelpCircle,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Highlight } from '@/src/ui/domain/Highlight'
import { EmptyState } from '@/src/ui/domain/EmptyState'
import { Button } from '@/src/ui/primitives/Button'
import { DeleteConfirmDialog } from '@/src/ui/domain/DeleteConfirmDialog'

interface QuizListItem {
  id: string
  artifact_id: string
  title: string
  course?: { name: string; color: string } | null
  questions_count: number
  last_attempt?: {
    id: string
    status: string
    answered_count: number
    score_pct: number | null
  } | null
  created_at: string
}

function KuisListContent() {
  const { data: session, isPending: sessionPending } = useSession()
  const router = useRouter()

  usePageContext({
    route: '/kuis',
    title: 'Kuis & Latihan Mandiri',
    entityType: 'quiz',
  })

  const [quizzes, setQuizzes] = useState<QuizListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [quizToDelete, setQuizToDelete] = useState<QuizListItem | null>(null)
  const [isDeletingQuiz, setIsDeletingQuiz] = useState(false)

  useEffect(() => {
    if (sessionPending) return
    if (!session?.user) {
      router.push('/masuk')
      return
    }

    const fetchQuizzes = async () => {
      try {
        const res = await fetch('/api/v1/quizzes')
        const json = await res.json()
        if (!res.ok) throw new Error(json?.error?.message || 'Gagal memuat daftar kuis.')
        setQuizzes(json.data || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat daftar kuis.')
      } finally {
        setLoading(false)
      }
    }

    const timer = window.setTimeout(() => void fetchQuizzes(), 0)
    return () => window.clearTimeout(timer)
  }, [session?.user, sessionPending, router])

  const deleteQuiz = async () => {
    if (!quizToDelete || isDeletingQuiz) return
    setIsDeletingQuiz(true)
    setError(null)
    try {
      const res = await fetch(`/api/v1/artifacts/${quizToDelete.artifact_id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error?.message || 'Kuis gagal dihapus.')
      setQuizzes((current) => current.filter((quiz) => quiz.id !== quizToDelete.id))
      setQuizToDelete(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kuis gagal dihapus. Coba lagi.')
      setQuizToDelete(null)
    } finally {
      setIsDeletingQuiz(false)
    }
  }

  return (
    <div data-ai-entity="quizzes-page" className="max-w-5xl mx-auto space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight">
            Kuis & Latihan Mandiri
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            Uji pemahaman konsep materi kuliah Anda dengan latihan soal berbasis materi sumber.
          </p>
        </div>

        <Link href="/ruang-kerja">
          <Button variant="default" size="md" className="shadow-sm">
            <Sparkles className="w-4 h-4 mr-2 text-white" />
            Buat Kuis Baru di Ruang Kerja
          </Button>
        </Link>
      </div>

      {error && <div role="alert" className="p-3 rounded-[var(--r-kontrol)] border border-red-200 bg-red-50 text-xs text-red-800">{error}</div>}

      {loading ? (
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Memuat daftar kuis latihan Anda...
        </div>
      ) : quizzes.length === 0 ? (
        <EmptyState
          title="Belum Ada Kuis Latihan"
          description="Pilih dokumen materi di Ruang Kerja AI untuk membuat kuis pilihan ganda interaktif beserta kunci jawabannya."
          actionLabel="Buat Kuis di Ruang Kerja"
          actionHref="/ruang-kerja"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quizzes.map((quiz) => {
            const isFinished = quiz.last_attempt?.status === 'completed'
            const inProgress = quiz.last_attempt?.status === 'in_progress'

            return (
              <div
                key={quiz.id}
                data-ai-entity="quiz"
                data-ai-id={quiz.id}
                className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] hover:border-[var(--biru-tinta)] transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    {quiz.course ? (
                      <span className="text-xs px-2 py-0.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-[var(--tinta)] font-semibold truncate max-w-[150px]">
                        {quiz.course.name}
                      </span>
                    ) : (
                      <span className="text-xs text-[var(--tinta-redup)] italic">Umum</span>
                    )}

                    {isFinished ? (
                      <Highlight tone="hijau" className="text-xs px-1.5 py-0 font-bold">
                        Skor: {Math.round(quiz.last_attempt?.score_pct ?? 0)}%
                      </Highlight>
                    ) : inProgress ? (
                      <Highlight tone="kuning" className="text-xs px-1.5 py-0 font-bold">
                        Berjalan ({quiz.last_attempt?.answered_count}/{quiz.questions_count})
                      </Highlight>
                    ) : (
                      <span className="text-xs text-[var(--tinta-redup)]">
                        Belum Dikerjakan
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-bold text-[var(--tinta)] line-clamp-2 mb-1">
                    {quiz.title}
                  </h3>
                  <p className="text-xs text-[var(--tinta-redup)] flex items-center gap-1 mb-4">
                    <HelpCircle className="w-3.5 h-3.5 text-[var(--tosca)]" />
                    {quiz.questions_count} Pertanyaan Pilihan Ganda
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--garis)] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[var(--tinta-redup)]">
                    Latihan mandiri
                  </span>

                  <div className="flex items-center gap-2">
                    {quiz.questions_count > 0 ? (
                      <Link href={`/kuis/${quiz.id}`}>
                        <Button variant="default" size="sm" className="h-9 text-xs">
                          <Play className="w-3 h-3 mr-1" />
                          {inProgress ? 'Lanjutkan' : isFinished ? 'Ulangi Kuis' : 'Mulai Kuis'}
                        </Button>
                      </Link>
                    ) : (
                      <Button variant="outline" size="sm" className="h-9 text-xs" disabled>
                        Belum ada soal
                      </Button>
                    )}
                    <button type="button" onClick={() => setQuizToDelete(quiz)} data-ai-risk="destructive"
                      aria-label={`Hapus kuis ${quiz.title}`} title="Hapus kuis"
                      className="flex h-11 w-11 items-center justify-center rounded-[var(--r-kontrol)] text-[var(--tinta-redup)] hover:bg-red-50 hover:text-[var(--bahaya)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {quizToDelete && <DeleteConfirmDialog title="Hapus kuis ini?" description={`“${quizToDelete.title}” beserta seluruh soalnya dan hasil pengerjaan terkait akan dihapus dari daftar Anda.`} confirmLabel="Hapus kuis" isDeleting={isDeletingQuiz} onCancel={() => setQuizToDelete(null)} onConfirm={() => void deleteQuiz()} />}
    </div>
  )
}

export default function KuisPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan daftar kuis latihan...
        </div>
      }
    >
      <KuisListContent />
    </Suspense>
  )
}
