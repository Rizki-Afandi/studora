'use client'

import React, { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import ReactMarkdown from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import {
  Sparkles,
  CheckCircle2,
  Calendar,
  Trash2,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { MarginNote } from '@/src/ui/domain/MarginNote'
import { EmptyState } from '@/src/ui/domain/EmptyState'
import { Button } from '@/src/ui/primitives/Button'
import { DeleteConfirmDialog } from '@/src/ui/domain/DeleteConfirmDialog'

interface ArtifactItem {
  id: string
  type: string
  title: string
  description: string | null
  status: string
  is_saved: boolean
  created_at: string
}

interface ArtifactDetail {
  id: string
  type: string
  title: string
  description: string | null
  status: string
  content?: {
    overview?: string
    sections?: Array<{
      heading?: string
      title?: string
      definition?: string
      body?: string
      body_md?: string
      examples?: string[]
      source_refs?: Array<{ material_id: string; material_title?: string; chunk_id?: string; page?: number; quote?: string }>
    }>
  } | null
  concepts?: Array<{
    id: string
    term: string
    definition: string
    example: string | null
  }>
  review_flags: Array<{
    id: string
    code: string
    message: string
  }>
  source_materials?: Array<{ id: string; title: string }>
}

function ArtifactsContent() {
  const { data: session, isPending: sessionPending } = useSession()
  const router = useRouter()

  usePageContext({
    route: '/artifacts',
    title: 'Hasil & Ringkasan Belajar',
    entityType: 'artifact',
  })

  const [artifacts, setArtifacts] = useState<ArtifactItem[]>([])
  const [selectedArtifact, setSelectedArtifact] = useState<ArtifactDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState('')
  const [query, setQuery] = useState('')
  const [artifactToDelete, setArtifactToDelete] = useState<ArtifactItem | null>(null)
  const [isDeletingArtifact, setIsDeletingArtifact] = useState(false)

  const loadDetail = async (id: string) => {
    setLoadingDetail(true)
    try {
      const res = await fetch(`/api/v1/artifacts/${id}`)
      if (!res.ok) throw new Error('Catatan tidak dapat dimuat.')
      const json = await res.json()
      if (json.data) setSelectedArtifact(json.data)
      else throw new Error('Catatan tidak ditemukan.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Catatan tidak dapat dimuat.')
    } finally {
      setLoadingDetail(false)
    }
  }

  useEffect(() => {
    if (sessionPending) return
    if (!session?.user) return
    let active = true
    const search = new URLSearchParams({ saved: 'true' })
    if (typeFilter) search.set('type', typeFilter)
    if (query.trim()) search.set('q', query.trim())
    const timer = window.setTimeout(() => {
      setLoading(true)
      setError(null)
      fetch(`/api/v1/artifacts?${search.toString()}`)
      .then(async (res) => {
        const json = await res.json()
        if (!res.ok) throw new Error(json?.error?.message || 'Gagal memuat daftar catatan.')
        return json
      })
      .then((json) => {
        if (active && json.data) {
          setArtifacts(json.data)
          if (json.data.length > 0) void loadDetail(json.data[0].id)
          else setSelectedArtifact(null)
        }
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Gagal memuat daftar catatan.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    }, 0)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [session?.user, sessionPending, typeFilter, query])

  useEffect(() => {
    if (!sessionPending && !session?.user) router.push('/masuk')
  }, [sessionPending, session?.user, router])

  const handleResolveFlag = async (flagId: string) => {
    try {
      const res = await fetch(`/api/v1/review-flags/${flagId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'accept', note: 'Sudah diperiksa' }),
      })
      if (res.ok) {
        setMessage('Tinjauan berhasil disetujui.')
        if (selectedArtifact) void loadDetail(selectedArtifact.id)
      } else {
        const body = await res.json().catch(() => null)
        throw new Error(body?.error?.message || 'Tinjauan tidak dapat disimpan.')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Tinjauan tidak dapat disimpan.')
    }
  }

  const handleDeleteArtifact = async () => {
    if (!artifactToDelete || isDeletingArtifact) return
    setIsDeletingArtifact(true)
    setError(null)
    try {
      const res = await fetch(`/api/v1/artifacts/${artifactToDelete.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error?.message || 'Catatan gagal dihapus.')
      const remaining = artifacts.filter((artifact) => artifact.id !== artifactToDelete.id)
      setArtifacts(remaining)
      setSelectedArtifact(null)
      setArtifactToDelete(null)
      if (remaining[0]) void loadDetail(remaining[0].id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Catatan gagal dihapus. Coba lagi.')
      setArtifactToDelete(null)
    } finally {
      setIsDeletingArtifact(false)
    }
  }

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'summary':
      case 'document_summary':
        return 'Ringkasan Materi'
      case 'key_concepts':
        return 'Konsep Kunci'
      case 'study_notes':
        return 'Catatan Belajar'
      case 'practice_quiz':
      case 'quiz':
        return 'Kuis Latihan'
      case 'study_plan':
        return 'Rencana Belajar'
      default:
        return 'Artefak Belajar'
    }
  }

  return (
    <div data-ai-entity="artifacts-page" className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight">
            Hasil & Catatan Belajar
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            Arsip ringkasan dan catatan belajar yang sudah Anda simpan.
          </p>
        </div>

        <Link href="/ruang-kerja">
          <Button variant="default" size="md" className="shadow-sm">
            <Sparkles className="w-4 h-4 mr-2 text-white" />
            Mulai Ruang Kerja AI
          </Button>
        </Link>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-[var(--r-kontrol)] flex items-center justify-between">
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold"
          >
            &times;
          </button>
        </div>
      )}

      {error && <div role="alert" className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-[var(--r-kontrol)]">{error}</div>}

      <div className="flex flex-col sm:flex-row gap-2">
        <label className="sr-only" htmlFor="artifact-search">Cari catatan</label>
        <input
          id="artifact-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari judul catatan..."
          className="flex-1 rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 text-sm text-[var(--tinta)]"
        />
        <label className="sr-only" htmlFor="artifact-type">Jenis catatan</label>
        <select id="artifact-type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 text-sm text-[var(--tinta)]">
          <option value="">Semua jenis catatan</option>
          <option value="document_summary">Ringkasan materi</option>
          <option value="study_notes">Catatan belajar</option>
          <option value="key_concepts">Konsep kunci</option>
        </select>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Memuat daftar dokumen hasil belajar Anda...
        </div>
      ) : artifacts.length === 0 ? (
        <EmptyState
          title={query || typeFilter ? 'Catatan Tidak Ditemukan' : 'Belum Ada Catatan Tersimpan'}
          description={query || typeFilter ? 'Ubah kata kunci atau jenis catatan untuk mencoba pencarian lain.' : 'Simpan hasil dari Ruang Kerja AI agar catatan belajar muncul di sini.'}
          actionLabel={query || typeFilter ? undefined : 'Buka Ruang Kerja AI'}
          actionHref={query || typeFilter ? undefined : '/ruang-kerja'}
        />
      ) : (
        /* Pola P-10: Tampilan Terbelah (Split View) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sisi Kiri: Daftar Artefak Tersimpan (5 Kolom) */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-xs font-bold text-[var(--tinta-redup)] uppercase tracking-wider">
              Daftar Dokumen ({artifacts.length})
            </h2>

            <div className="space-y-2">
              {artifacts.map((item) => {
                const isSelected = selectedArtifact?.id === item.id
                const dateStr = new Date(item.created_at).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })

                return (
                  <div
                    key={item.id}
                    data-ai-entity="artifact-item"
                    data-ai-id={item.id}
                    onClick={() => void loadDetail(item.id)}
                    className={`p-3.5 rounded-[var(--r-panel)] border text-left cursor-pointer transition-all ${
                      isSelected
                        ? 'border-[var(--biru-tinta)] bg-[var(--kertas)] shadow-xs'
                        : 'border-[var(--garis)] bg-[var(--halaman)] hover:border-[var(--garis)]/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-bold text-[var(--biru-tinta)] uppercase tracking-wider px-2 py-0.2 rounded bg-[var(--kertas)]">
                        {getTypeLabel(item.type)}
                      </span>
                      {item.is_saved && (
                        <span className="text-xs text-[var(--tosca)] font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Tersimpan
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-[var(--tinta)] line-clamp-1 mb-1">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="text-xs text-[var(--tinta-redup)] line-clamp-2 leading-relaxed mb-2">
                        {item.description}
                      </p>
                    )}

                    <div className="text-xs text-[var(--tinta-redup)] flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {dateStr}
                    </div>
                    <div className="mt-2 flex justify-end border-t border-[var(--garis)] pt-2">
                      <button type="button" onClick={(event) => { event.stopPropagation(); setArtifactToDelete(item) }}
                        data-ai-risk="destructive" aria-label={`Hapus ${getTypeLabel(item.type)}: ${item.title}`}
                        className="inline-flex min-h-11 items-center gap-2 rounded-[var(--r-kontrol)] px-3 text-xs font-medium text-[var(--tinta-redup)] hover:bg-red-50 hover:text-[var(--bahaya)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
                        <Trash2 className="h-4 w-4" /> Hapus
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Sisi Kanan: Pola P-14 (Mode Baca Serif Literata ≤ 68ch) */}
          <div className="lg:col-span-7 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] p-6 min-h-[520px]">
            {loadingDetail ? (
              <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
                Menyiapkan lembar bacaan dokumen...
              </div>
            ) : selectedArtifact ? (
              <article className="space-y-4 max-w-[68ch]">
                {/* Header Mode Baca */}
                <div className="pb-3 border-b border-[var(--garis)]">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-[var(--tosca)] uppercase tracking-wider">
                      Mode Baca Dokumen
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-[var(--tinta)] font-serif leading-tight">
                    {selectedArtifact.title}
                  </h2>
                  {selectedArtifact.description && (
                    <p className="text-xs text-[var(--tinta-redup)] mt-1">
                      {selectedArtifact.description}
                    </p>
                  )}
                </div>

                {/* Bendera Tinjauan jika ada */}
                {selectedArtifact.review_flags && selectedArtifact.review_flags.length > 0 && (
                  <div className="space-y-2">
                    {selectedArtifact.review_flags.map((f) => (
                      <MarginNote key={f.id}>
                        <div className="flex items-start justify-between gap-2 text-xs">
                          <div>
                            <strong className="text-[var(--tosca)] block mb-0.5">
                              Tinjauan Kualitas: {f.code}
                            </strong>
                            <p className="text-[var(--tinta)] leading-relaxed">{f.message}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleResolveFlag(f.id)}
                            className="h-6 px-2 text-xs text-[var(--tosca)] font-bold shrink-0"
                          >
                            Setujui
                          </Button>
                        </div>
                      </MarginNote>
                    ))}
                  </div>
                )}

                {/* Isi Teks Literata */}
                <div className="font-serif text-[var(--tinta)] text-sm leading-relaxed space-y-4 pt-2">
                  {selectedArtifact.content?.overview && (
                    <p className="text-base font-medium leading-relaxed italic bg-[var(--kertas)] p-3 rounded-[var(--r-kontrol)] border-l-2 border-[var(--biru-tinta)]">
                      {selectedArtifact.content.overview}
                    </p>
                  )}

                  {selectedArtifact.content?.sections ? (
                    selectedArtifact.content.sections.map((sec, idx) => (
                      <div key={idx} className="space-y-1.5 pt-2">
                        <h3 className="font-bold text-sm text-[var(--tinta)]">
                          {sec.heading || sec.title || `Bagian ${idx + 1}`}
                        </h3>
                        {sec.definition && <p className="text-xs font-semibold">{sec.definition}</p>}
                        <div className="prose prose-sm max-w-none text-xs text-[var(--tinta-redup)] leading-relaxed">
                          <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{sec.body_md || sec.body || ''}</ReactMarkdown>
                        </div>
                        {sec.examples?.map((example, exampleIndex) => <p key={exampleIndex} className="text-xs"><strong>Contoh:</strong> {example}</p>)}
                        {sec.source_refs?.map((ref, refIndex) => (
                          <MarginNote key={`${ref.material_id}-${ref.chunk_id || refIndex}`}>
                            <span className="text-xs">Sumber: {ref.material_title || selectedArtifact.source_materials?.find((material) => material.id === ref.material_id)?.title || 'Materi tersimpan'}{ref.page ? ` · halaman ${ref.page}` : ''}{ref.quote ? ` — “${ref.quote}”` : ''}</span>
                          </MarginNote>
                        ))}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[var(--tinta-redup)]">
                      Isi dokumen telah tersimpan dan siap dijadikan referensi belajar mandiri.
                    </p>
                  )}

                  {/* Konsep Kunci */}
                  {selectedArtifact.concepts && selectedArtifact.concepts.length > 0 && (
                    <div className="pt-4 border-t border-[var(--garis)] space-y-3">
                      <h3 className="font-sans font-bold text-xs uppercase tracking-wider text-[var(--tinta)]">
                        Konsep Kunci Teridentifikasi
                      </h3>
                      <div className="space-y-2">
                        {selectedArtifact.concepts.map((c) => (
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
                </div>
              </article>
            ) : (
              <div className="p-12 text-center text-xs text-[var(--tinta-redup)]">
                Pilih salah satu dokumen di sisi kiri untuk membaca isi lengkapnya.
              </div>
            )}
          </div>
        </div>
      )}
      {artifactToDelete && <DeleteConfirmDialog title="Hapus catatan ini?" description={`“${artifactToDelete.title}” akan dihapus dari daftar catatan tersimpan Anda.`} confirmLabel="Hapus catatan" isDeleting={isDeletingArtifact} onCancel={() => setArtifactToDelete(null)} onConfirm={() => void handleDeleteArtifact()} />}
    </div>
  )
}

export default function ArtifactsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan daftar dokumen hasil belajar...
        </div>
      }
    >
      <ArtifactsContent />
    </Suspense>
  )
}
