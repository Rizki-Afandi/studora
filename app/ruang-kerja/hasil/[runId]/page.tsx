'use client'

import React, { useState, useEffect, Suspense } from 'react'
import ReactMarkdown from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  CheckCircle2,
  BookmarkCheck,
  ArrowLeft,
  AlertCircle,
  Loader2,
  Trash2,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { ResultsCard, WorkflowArtifactItem } from '@/src/ui/domain/ResultsCard'
import { ReviewFlagItem, ReviewFlag } from '@/src/ui/domain/ReviewFlagItem'
import { Button } from '@/src/ui/primitives/Button'
import { getErrorMessage } from '@/lib/errors'
import { DeleteConfirmDialog } from '@/src/ui/domain/DeleteConfirmDialog'

interface ResultsData {
  run: {
    id: string
    title: string
    status: string
    finished_at: string | null
  }
  headline: string
  artifacts: WorkflowArtifactItem[]
  completion: {
    agents_done: number
    agents_total: number
    agent_names: string[]
  }
  source_materials: Array<{ id: string; title: string }>
  review: {
    open_count: number
    items: ReviewFlag[]
  }
  can_save: boolean
}

interface ArtifactDetailData {
  title: string
  description?: string | null
  content?: {
    overview?: string
    sections?: Array<{ heading?: string; title?: string; body?: string; body_md?: string; definition?: string; examples?: string[]; source_refs?: Array<{ material_id: string; page?: number }> }>
    key_takeaways?: string[]
  } | null
  quiz_id?: string | null
  plan_id?: string | null
  concepts?: Array<{
    id: string
    term: string
    definition: string
    example?: string | null
  }>
}

function HasilAlurKerjaContent() {
  const params = useParams()
  const router = useRouter()
  const runId = params?.runId as string
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: `/ruang-kerja/hasil/${runId}`,
    title: 'Hasil Alur Kerja AI',
    entityType: 'workflow',
    entityId: runId,
  })

  const [data, setData] = useState<ResultsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [artifactToDelete, setArtifactToDelete] = useState<WorkflowArtifactItem | null>(null)
  const [isDeletingArtifact, setIsDeletingArtifact] = useState(false)

  // Viewer reader state untuk Pola P-14 (Mode Baca)
  const [activeReadingArtifactId, setActiveReadingArtifactId] = useState<string | null>(null)
  const [artifactDetail, setArtifactDetail] = useState<ArtifactDetailData | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const loadArtifactContent = React.useCallback(async (artifactId: string) => {
    setActiveReadingArtifactId(artifactId)
    setLoadingDetail(true)
    try {
      const res = await fetch(`/api/v1/artifacts/${artifactId}`)
      if (res.ok) {
        const json = await res.json()
        setArtifactDetail(json.data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingDetail(false)
    }
  }, [])

  const fetchResults = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/workflow-runs/${runId}/results`)
      if (!res.ok) {
        throw new Error('Gagal memuat hasil alur kerja.')
      }
      const json = await res.json()
      if (json.data) {
        setData(json.data)
        if (json.data.artifacts.length > 0 && !activeReadingArtifactId) {
          void loadArtifactContent(json.data.artifacts[0].id)
        }
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal memuat hasil alur kerja.'))
    } finally {
      setLoading(false)
    }
  }, [runId, activeReadingArtifactId, loadArtifactContent])

  useEffect(() => {
    if (!runId || sessionPending) return
    if (!session?.user) {
      router.push('/masuk')
      return
    }

    const initialFetch = window.setTimeout(() => void fetchResults(), 0)
    return () => window.clearTimeout(initialFetch)
  }, [runId, session?.user, sessionPending, router, fetchResults])

  // Simpan Semua Hasil (POST /api/v1/workflow-runs/{id}/save)
  const handleSaveAll = async () => {
    setIsSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/v1/workflow-runs/${runId}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: data?.review.open_count ? true : false }),
      })
      if (!res.ok) {
        const errJson = await res.json()
        throw new Error(errJson.error?.message || 'Gagal menyimpan hasil.')
      }
      setSaveSuccess(true)
      void fetchResults()
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal menyimpan hasil.'))
    } finally {
      setIsSaving(false)
    }
  }

  // Tangani aksi dari ResultsCard
  const handleArtifactAction = async (action: string, artifactId: string) => {
    if (action === 'view') {
      void loadArtifactContent(artifactId)
    } else if (action === 'regenerate') {
      try {
      const response = await fetch(`/api/v1/artifacts/${artifactId}/regenerate`, { method: 'POST' })
      if (!response.ok) throw new Error('Gagal membuat ulang artefak.')
      const result = await response.json()
      const childRunId = result.data?.id
      if (!childRunId) throw new Error('Server tidak mengembalikan alur kerja baru.')
      router.push(`/ruang-kerja/berjalan/${childRunId}`)
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal membuat ulang artefak.'))
      }
    } else if (action === 'export') {
      setError('Ekspor belum tersedia untuk hasil ini.')
    }
  }

  const handleDeleteArtifact = async () => {
    if (!artifactToDelete || isDeletingArtifact || !data) return
    setIsDeletingArtifact(true)
    setError(null)
    try {
      const res = await fetch(`/api/v1/artifacts/${artifactToDelete.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error?.message || 'Hasil belajar gagal dihapus.')
      const remaining = data.artifacts.filter((artifact) => artifact.id !== artifactToDelete.id)
      setData({ ...data, artifacts: remaining })
      setArtifactToDelete(null)
      if (activeReadingArtifactId === artifactToDelete.id) {
        setArtifactDetail(null)
        const nextArtifact = remaining[0]
        setActiveReadingArtifactId(nextArtifact?.id || null)
        if (nextArtifact) void loadArtifactContent(nextArtifact.id)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Hasil belajar gagal dihapus.'))
      setArtifactToDelete(null)
    } finally {
      setIsDeletingArtifact(false)
    }
  }

  // Tangani bendera tinjauan kualitas (P-12)
  const handleResolveFlag = async (flagId: string) => {
    try {
      const response = await fetch(`/api/v1/review-flags/${flagId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'accept' }),
      })
      if (!response.ok) throw new Error('Gagal menyelesaikan catatan tinjauan.')
      void fetchResults()
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal menyelesaikan catatan tinjauan.'))
    }
  }

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
        Menyiapkan dokumen dan artefak hasil alur kerja...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-[var(--bahaya)] mx-auto" />
        <h2 className="text-base font-semibold text-[var(--tinta)]">Kendala Memuat Hasil</h2>
        <p className="text-xs text-[var(--tinta-redup)]">{error || 'Hasil alur kerja tidak ditemukan.'}</p>
        <Link href="/ruang-kerja">
          <Button variant="default" size="sm">
            Kembali ke Ruang Kerja
          </Button>
        </Link>
      </div>
    )
  }

  const allSaved = data.artifacts.length > 0 && data.artifacts.every((a) => a.is_saved)

  return (
    <div data-ai-entity="workflow-results-page" className="max-w-6xl mx-auto space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <Link
            href="/ruang-kerja"
            className="inline-flex items-center gap-1.5 text-xs text-[var(--tinta-redup)] hover:text-[var(--biru-tinta)] font-medium mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Ruang Kerja
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight">
            {data.headline}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-0.5">
            {data.run.title} · Diselesaikan oleh {data.completion.agents_done} agen AI.
          </p>
        </div>

        {/* Tombol Simpan Semua Hasil */}
        <div className="flex items-center gap-2">
          {allSaved || saveSuccess ? (
            <div className="flex items-center gap-1.5 text-xs text-[var(--tosca)] font-bold px-3 py-1.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)]">
              <CheckCircle2 className="w-4 h-4" />
              Semua Hasil Tersimpan
            </div>
          ) : (
            <Button
              type="button"
              variant="default"
              size="md"
              disabled={isSaving || !data.can_save}
              onClick={handleSaveAll}
              className="shadow-sm"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <BookmarkCheck className="w-4 h-4 mr-2" />
                  Simpan Semua Hasil
                </>
              )}
            </Button>
          )}
          {!allSaved && data.review.open_count > 0 && (
            <p className="text-xs text-[var(--tinta-redup)]">
              {data.review.open_count} catatan tinjauan masih terbuka. Hasil dapat disimpan; catatan tersebut tetap tersedia untuk ditinjau.
            </p>
          )}
        </div>
      </div>

      {/* Pola P-12: Antrean Tinjauan Kualitas (Review Flags) */}
      {data.review.open_count > 0 && (
        <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
              Antrean Tinjauan Kualitas ({data.review.open_count} Item)
            </h2>
            <span className="text-xs text-[var(--tinta-redup)]">
              Periksa catatan akurasi materi di bawah ini
            </span>
          </div>

          <div className="space-y-2">
            {data.review.items.map((flag) => (
              <ReviewFlagItem
                key={flag.id}
                flag={flag}
                onResolve={handleResolveFlag}
              />
            ))}
          </div>
        </div>
      )}

      {/* Grid Utama: Daftar Kartu Hasil (Kiri) + Mode Baca Pola P-14 (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Kartu Hasil (5 Kolom) */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-xs font-bold text-[var(--tinta-redup)] uppercase tracking-wider">
            Dokumen Hasil Pembelajaran
          </h2>

          <div className="space-y-3">
            {data.artifacts.map((artifact) => (
              <div
                key={artifact.id}
                className={`transition-all ${
                  activeReadingArtifactId === artifact.id
                    ? 'ring-2 ring-[var(--biru-tinta)] rounded-[var(--r-panel)]'
                    : ''
                }`}
              >
                <div className="space-y-1">
                  <ResultsCard artifact={artifact} onAction={handleArtifactAction} />
                  <div className="flex justify-end">
                    <button type="button" onClick={() => setArtifactToDelete(artifact)} data-ai-risk="destructive"
                      aria-label={`Hapus hasil ${artifact.title}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--r-kontrol)] px-3 text-xs font-medium text-[var(--tinta-redup)] hover:bg-red-50 hover:text-[var(--bahaya)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
                      <Trash2 className="h-4 w-4" /> Hapus hasil
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Kolom Kanan: Pola P-14 (Mode Baca Serif Literata ≤ 68ch) */}
        <div className="lg:col-span-7 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] p-6 min-h-[500px]">
          {loadingDetail ? (
            <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
              Memuat isi bacaan dokumen...
            </div>
          ) : artifactDetail ? (
            <article className="space-y-4 max-w-[68ch]">
              {/* Header Bacaan */}
              <div className="pb-3 border-b border-[var(--garis)]">
                <span className="text-xs font-bold text-[var(--tosca)] uppercase tracking-wider">
                  Mode Baca Dokumen
                </span>
                <h2 className="text-lg font-bold text-[var(--tinta)] font-serif mt-1">
                  {artifactDetail.title}
                </h2>
                {artifactDetail.description && (
                  <p className="text-xs text-[var(--tinta-redup)] mt-0.5">
                    {artifactDetail.description}
                  </p>
                )}
              </div>

              {/* Isi Teks Berformat Serif Literata */}
              <div className="font-serif text-[var(--tinta)] text-sm leading-relaxed space-y-4 pt-2">
                {artifactDetail.content?.overview && (
                  <p className="text-base font-medium leading-relaxed italic bg-[var(--kertas)] p-3 rounded-[var(--r-kontrol)] border-l-2 border-[var(--biru-tinta)]">
                    {artifactDetail.content.overview}
                  </p>
                )}

                {artifactDetail.content?.sections ? (
                  artifactDetail.content.sections.map((sec, idx) => (
                    <div key={idx} className="space-y-1.5 pt-2">
                      <h3 className="font-bold text-sm text-[var(--tinta)]">
                        {sec.heading || sec.title || `Bagian ${idx + 1}`}
                      </h3>
                      {sec.definition && <p className="text-xs font-semibold">{sec.definition}</p>}
                      <div className="prose prose-sm max-w-none text-xs text-[var(--tinta-redup)] leading-relaxed">
                        <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{sec.body_md || sec.body || ''}</ReactMarkdown>
                      </div>
                      {sec.examples?.map((example, exampleIndex) => <p key={exampleIndex} className="text-xs"><strong>Contoh:</strong> {example}</p>)}
                      {sec.source_refs && sec.source_refs.length > 0 && <span className="text-xs text-[var(--tosca)]">{sec.source_refs.length} rujukan sumber</span>}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--tinta-redup)]">
                    Dokumen ini telah selesai disusun dan siap dipelajari. Anda dapat menyimpannya ke koleksi hasil belajar.
                  </p>
                )}

                {artifactDetail.content?.key_takeaways && artifactDetail.content.key_takeaways.length > 0 && (
                  <div className="pt-3 border-t border-[var(--garis)]">
                    <h3 className="font-sans font-bold text-xs mb-2">Intisari</h3>
                    <ul className="list-disc pl-5 space-y-1 text-xs">{artifactDetail.content.key_takeaways.map((item, index) => <li key={index}>{item}</li>)}</ul>
                  </div>
                )}

                {/* Glosarium Konsep Kunci Jika Ada */}
                {artifactDetail.concepts && artifactDetail.concepts.length > 0 && (
                  <div className="pt-4 border-t border-[var(--garis)] space-y-3">
                    <h3 className="font-sans font-bold text-xs uppercase tracking-wider text-[var(--tinta)]">
                      Konsep Kunci Teridentifikasi
                    </h3>
                    <div className="space-y-2">
                      {artifactDetail.concepts.map((c) => (
                        <div key={c.id} className="p-2.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)] space-y-1">
                          <strong className="font-sans text-xs text-[var(--biru-tinta)] block">
                            {c.term}
                          </strong>
                          <p className="font-sans text-xs text-[var(--tinta)]">
                            {c.definition}
                          </p>
                          {c.example && (
                            <p className="font-sans text-xs text-[var(--tinta-redup)] italic">
                              Contoh: {c.example}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {artifactDetail.quiz_id && <Link className="inline-flex text-sm text-[var(--biru-tinta)] underline" href={`/kuis/${artifactDetail.quiz_id}`}>Buka kuis latihan</Link>}
                {artifactDetail.plan_id && <Link className="inline-flex text-sm text-[var(--biru-tinta)] underline" href={`/perencana/${artifactDetail.plan_id}`}>Buka rencana belajar</Link>}
              </div>
            </article>
          ) : (
            <div className="p-12 text-center text-xs text-[var(--tinta-redup)]">
              Pilih salah satu dokumen di sebelah kiri untuk membaca konten lengkapnya.
            </div>
          )}
        </div>
      </div>
      {artifactToDelete && <DeleteConfirmDialog title="Hapus hasil belajar?" description={`“${artifactToDelete.title}” akan dihapus dari hasil alur kerja dan Catatan tersimpan jika sudah disimpan.`} confirmLabel="Hapus hasil" isDeleting={isDeletingArtifact} onCancel={() => setArtifactToDelete(null)} onConfirm={() => void handleDeleteArtifact()} />}
    </div>
  )
}

export default function HasilAlurKerjaPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan lembar hasil pembelajaran...
        </div>
      }
    >
      <HasilAlurKerjaContent />
    </Suspense>
  )
}
