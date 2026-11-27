'use client'

import React, { useState, useEffect, Suspense, useCallback } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Download,
  AlertCircle,
  Trash2,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { MarginNote } from '@/src/ui/domain/MarginNote'
import { Button } from '@/src/ui/primitives/Button'
import { getErrorMessage } from '@/lib/errors'
import ReactMarkdown from 'react-markdown'
import rehypeSanitize from 'rehype-sanitize'
import { DeleteConfirmDialog } from '@/src/ui/domain/DeleteConfirmDialog'

interface ArtifactDetailResponse {
  id: string
  type: string
  title: string
  description: string | null
  status: string
  version: number
  created_at: string
  content?: {
    overview?: string
    sections?: Array<{
      heading?: string
      title?: string
      definition?: string
      body?: string
      body_md?: string
      examples?: string[]
      source_refs?: Array<{ material_id: string; chunk_id?: string; page?: number; quote?: string }>
    }>
  } | null
  concepts?: Array<{
    id: string
    term: string
    definition: string
    example: string | null
  }>
  source_materials?: Array<{ id: string; title: string }>
}

interface ArtifactVersionItem {
  version: number
  source: string
  createdAt: string
  content: ArtifactDetailResponse['content']
}

interface EditableSection {
  heading: string
  body: string
}

function CatatanDetailContent() {
  const params = useParams()
  const router = useRouter()
  const id = params?.id as string
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: `/catatan/${id}`,
    title: 'Catatan & Ringkasan Belajar',
    entityType: 'artifact',
    entityId: id,
  })

  const [data, setData] = useState<ArtifactDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeCitation, setActiveCitation] = useState<string | null>(null)
  const [versions, setVersions] = useState<ArtifactVersionItem[]>([])
  const [viewVersion, setViewVersion] = useState<number | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportMessage, setExportMessage] = useState<string | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editOverview, setEditOverview] = useState('')
  const [editSections, setEditSections] = useState<EditableSection[]>([])
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isDeletingArtifact, setIsDeletingArtifact] = useState(false)
  const exportFormats: Array<'markdown' | 'pdf' | 'docx' | 'csv'> = data?.type === 'key_concepts'
    ? ['csv', 'markdown']
    : data?.type === 'study_plan'
    ? ['markdown', 'pdf']
    : data?.type === 'practice_quiz'
    ? ['markdown', 'pdf', 'csv']
    : ['markdown', 'pdf', 'docx']

  const fetchDetail = useCallback(async () => {
    const res = await fetch(`/api/v1/artifacts/${id}`)
    if (!res.ok) throw new Error('Dokumen catatan tidak ditemukan.')
    const json = await res.json()
    if (!json.data) throw new Error('Dokumen catatan tidak ditemukan.')
    setData(json.data)
    setViewVersion(json.data.version || 1)
    const versionsResponse = await fetch(`/api/v1/artifacts/${id}/versions`)
    if (versionsResponse.ok) {
      const versionsJson = await versionsResponse.json()
      setVersions(versionsJson.data || [])
    }
  }, [id])

  useEffect(() => {
    if (!id || sessionPending) return
    if (!session?.user) {
      router.push('/masuk')
      return
    }

    const timer = window.setTimeout(() => {
      void fetchDetail().catch((err: unknown) => setError(getErrorMessage(err, 'Gagal memuat catatan.'))).finally(() => setLoading(false))
    }, 0)
    return () => window.clearTimeout(timer)
  }, [id, session?.user, sessionPending, router, fetchDetail])

  const handleExport = async (format: 'markdown' | 'pdf' | 'docx' | 'csv') => {
    setExporting(true)
    setExportMessage('Menyiapkan berkas ekspor...')
    try {
      const response = await fetch(`/api/v1/artifacts/${id}/exports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format }),
      })
      const result = await response.json()
      if (!response.ok || !result.data?.id) throw new Error(result.error?.message || 'Ekspor tidak dapat dimulai.')

      for (let attempt = 0; attempt < 60; attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 1000))
        const statusResponse = await fetch(`/api/v1/exports/${result.data.id}`)
        const statusResult = await statusResponse.json()
        if (statusResponse.ok && statusResult.data?.status === 'ready' && statusResult.data.url) {
          const link = document.createElement('a')
          link.href = statusResult.data.url
          link.download = ''
          document.body.appendChild(link)
          link.click()
          link.remove()
          setExportMessage('Berkas berhasil disiapkan dan diunduh.')
          return
        }
        if (!statusResponse.ok && statusResponse.status !== 409) {
          throw new Error(statusResult.error?.message || 'Ekspor gagal diproses.')
        }
      }
      throw new Error('Ekspor masih diproses. Silakan coba lagi sebentar.')
    } catch (err: unknown) {
      setExportMessage(getErrorMessage(err, 'Ekspor gagal diproses.'))
    } finally {
      setExporting(false)
    }
  }

  const handleRestore = async () => {
    if (!viewVersion || viewVersion === data?.version) return
    setLoading(true)
    try {
      const response = await fetch(`/api/v1/artifacts/${id}/versions/${viewVersion}/restore`, { method: 'POST' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error?.message || 'Versi tersebut tidak dapat dipulihkan.')
      await fetchDetail()
      setError(null)
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal memuat versi catatan.'))
    } finally {
      setLoading(false)
    }
  }

  const displayedContent = versions.find((version) => version.version === viewVersion)?.content || data?.content

  const startEditing = () => {
    if (!data || !displayedContent || !['document_summary', 'study_notes'].includes(data.type)) return
    setEditTitle(data.title)
    setEditOverview(displayedContent.overview || '')
    setEditSections((displayedContent.sections || []).map((section, index) => ({
      heading: section.heading || section.title || `Bagian ${index + 1}`,
      body: section.body_md || section.body || '',
    })))
    setIsEditing(true)
  }

  const saveEdit = async () => {
    if (!data || !displayedContent) return
    setSavingEdit(true)
    setError(null)
    try {
      const content = {
        ...displayedContent,
        ...(displayedContent.overview !== undefined ? { overview: editOverview } : {}),
        sections: (displayedContent.sections || []).map((section, index) => ({
          ...section,
          ...(section.heading !== undefined ? { heading: editSections[index]?.heading || '' } : {}),
          ...(section.title !== undefined ? { title: editSections[index]?.heading || '' } : {}),
          body_md: editSections[index]?.body || '',
        })),
      }
      const response = await fetch(`/api/v1/artifacts/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTitle, content }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error?.message || 'Perubahan catatan gagal disimpan.')
      await fetchDetail()
      setIsEditing(false)
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Perubahan catatan gagal disimpan.'))
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDeleteArtifact = async () => {
    if (isDeletingArtifact) return
    setIsDeletingArtifact(true)
    setError(null)
    try {
      const response = await fetch(`/api/v1/artifacts/${id}`, { method: 'DELETE' })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error?.message || 'Catatan gagal dihapus.')
      router.replace('/catatan')
    } catch (err) {
      setError(getErrorMessage(err, 'Catatan gagal dihapus.'))
      setIsDeleteDialogOpen(false)
    } finally {
      setIsDeletingArtifact(false)
    }
  }

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
        Menyiapkan mode baca dokumen catatan...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-[var(--bahaya)] mx-auto" />
        <h2 className="text-base font-semibold text-[var(--tinta)]">Catatan Tidak Tersedia</h2>
        <p className="text-xs text-[var(--tinta-redup)]">{error || 'Dokumen telah dihapus.'}</p>
        <Link href="/catatan">
          <Button variant="default" size="sm">
            Kembali ke Daftar Catatan
          </Button>
        </Link>
      </div>
    )
  }

  const dateStr = new Date(data.created_at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div data-ai-entity="artifact-detail-page" className="max-w-5xl mx-auto space-y-6">
      {/* Header Navigasi */}
      <div className="flex items-center justify-between pb-3 border-b border-[var(--garis)]">
        <Link
          href="/catatan"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--tinta-redup)] hover:text-[var(--biru-tinta)] font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Daftar Catatan
        </Link>

        <div className="flex items-center gap-2">
          <Button variant="danger" size="sm" data-ai-risk="destructive" onClick={() => setIsDeleteDialogOpen(true)}>
            <Trash2 className="mr-1 h-4 w-4" /> Hapus Catatan
          </Button>
          {versions.length > 1 && (
            <>
              <label htmlFor="artifact-version" className="sr-only">Pilih versi catatan</label>
              <select id="artifact-version" value={viewVersion || data.version} onChange={(event) => setViewVersion(Number(event.target.value))} className="rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-2 py-1.5 text-xs">
                {versions.map((version) => <option key={version.version} value={version.version}>Versi {version.version} · {version.source}</option>)}
              </select>
              {viewVersion !== data.version && <Button variant="outline" size="sm" onClick={() => void handleRestore()}>Pulihkan versi ini</Button>}
            </>
          )}
          {!isEditing && ['document_summary', 'study_notes'].includes(data.type) && viewVersion === data.version && (
            <Button variant="outline" size="sm" onClick={startEditing}>Ubah Catatan</Button>
          )}
          {isEditing && (
            <>
              <Button variant="ghost" size="sm" disabled={savingEdit} onClick={() => setIsEditing(false)}>Batal</Button>
              <Button variant="default" size="sm" disabled={savingEdit} onClick={() => void saveEdit()}>{savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}</Button>
            </>
          )}
          <div className="flex items-center gap-1">
            {exportFormats.map((format) => (
              <Button key={format} variant="outline" size="sm" disabled={exporting} onClick={() => void handleExport(format)}>
                {exporting ? <span className="animate-pulse">Menyiapkan...</span> : <><Download className="w-3.5 h-3.5 mr-1" />{format.toUpperCase()}</>}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {exportMessage && <p role="status" className="text-xs text-[var(--tinta-redup)]">{exportMessage}</p>}

      {/* Tata Letak Dua Kolom: Mode Baca Serif (Kiri 68ch) + Gutter Catatan Sitasi (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Kolom Mode Baca Serif Literata (Pola P-14) */}
        <div className="lg:col-span-8 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] p-6 sm:p-8 space-y-6">
          <div className="pb-4 border-b border-[var(--garis)] space-y-2">
            <span className="text-xs font-bold text-[var(--tosca)] uppercase tracking-wider">
              Mode Baca Literata
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold font-serif text-[var(--tinta)] leading-tight">
              {data.title}
            </h1>
            <div className="flex items-center gap-3 text-xs text-[var(--tinta-redup)] pt-1">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {dateStr}
              </span>
              <span>·</span>
              <span className="tabular-nums">Versi {data.version || 1}</span>
            </div>
          </div>

          {/* Isi Bacaan Utama */}
          <article className="font-serif text-[var(--tinta)] text-sm sm:text-base leading-relaxed space-y-6 max-w-[68ch]">
            {isEditing && (
              <div className="space-y-4 rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--kertas)] p-4">
                <label className="block space-y-1 font-sans text-xs font-semibold">
                  Judul catatan
                  <input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} className="w-full rounded border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 font-normal" />
                </label>
                {displayedContent?.overview !== undefined && (
                  <label className="block space-y-1 font-sans text-xs font-semibold">
                    Ikhtisar
                    <textarea value={editOverview} onChange={(event) => setEditOverview(event.target.value)} rows={3} className="w-full rounded border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 font-normal" />
                  </label>
                )}
                {editSections.map((section, index) => (
                  <fieldset key={index} className="space-y-2 border-t border-[var(--garis)] pt-3">
                    <legend className="font-sans text-xs font-bold">Bagian {index + 1}</legend>
                    <label className="block space-y-1 font-sans text-xs font-semibold">
                      Judul bagian
                      <input value={section.heading} onChange={(event) => setEditSections((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, heading: event.target.value } : item))} className="w-full rounded border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 font-normal" />
                    </label>
                    <label className="block space-y-1 font-sans text-xs font-semibold">
                      Isi (Markdown)
                      <textarea value={section.body} onChange={(event) => setEditSections((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, body: event.target.value } : item))} rows={6} className="w-full rounded border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 font-normal" />
                    </label>
                  </fieldset>
                ))}
              </div>
            )}
            {!isEditing && <>
            {displayedContent?.overview && (
              <div className="p-4 bg-[var(--kertas)] rounded-[var(--r-kontrol)] border-l-2 border-[var(--biru-tinta)] text-sm font-medium italic leading-relaxed">
                {displayedContent.overview}
              </div>
            )}

            {displayedContent?.sections && displayedContent.sections.length > 0 ? (
              displayedContent.sections.map((sec, idx) => (
                <section key={idx} className="space-y-2">
                  <h2 className="font-bold font-sans text-base sm:text-lg text-[var(--tinta)]">
                    {sec.heading || sec.title || `Bagian ${idx + 1}`}
                  </h2>
                  {sec.definition && <p className="font-sans text-sm font-semibold">{sec.definition}</p>}
                  <div className="prose prose-sm max-w-none text-xs sm:text-sm text-[var(--tinta-redup)] leading-relaxed">
                    <ReactMarkdown rehypePlugins={[rehypeSanitize]}>{sec.body_md || sec.body || ''}</ReactMarkdown>
                  </div>
                  {sec.examples?.map((example, exampleIndex) => <p key={exampleIndex} className="font-sans text-sm"><strong>Contoh:</strong> {example}</p>)}
                  {sec.source_refs && sec.source_refs.length > 0 && (
                    <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                      {sec.source_refs.map((ref, refIndex) => (
                        <button key={`${ref.chunk_id || ref.material_id}-${refIndex}`} type="button" onClick={() => setActiveCitation(JSON.stringify(ref))} className="inline-flex items-center text-xs px-1.5 py-0.5 rounded bg-[var(--kertas)] border border-[var(--garis)] text-[var(--tosca)] font-bold hover:border-[var(--tosca)] transition" title="Lihat kutipan sumber">
                          [{ref.page ? `hlm. ${ref.page}` : `sumber ${refIndex + 1}`}]
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              ))
            ) : (
              <p className="text-xs text-[var(--tinta-redup)]">
                  {data.description || 'Isi dokumen telah tersimpan dan siap dipelajari.'}
              </p>
            )}

            {/* Glosarium Konsep Kunci */}
            {data.concepts && data.concepts.length > 0 && (
              <div className="pt-6 border-t border-[var(--garis)] space-y-4">
                <h3 className="font-sans font-bold text-xs uppercase tracking-wider text-[var(--tinta)]">
                  Konsep Kunci Teridentifikasi
                </h3>
                <div className="space-y-2.5">
                  {data.concepts.map((concept) => (
                    <div
                      key={concept.id}
                      className="p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)] space-y-1 font-sans"
                    >
                      <strong className="text-xs text-[var(--biru-tinta)] font-bold block">
                        {concept.term}
                      </strong>
                      <p className="text-xs text-[var(--tinta)] leading-relaxed">
                        {concept.definition}
                      </p>
                      {concept.example && (
                        <p className="text-xs text-[var(--tinta-redup)] italic">
                          Contoh: {concept.example}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            </>}
          </article>
        </div>

        {/* Kolom Kanan: Catatan Pinggir Sitasi Sumber (Gutter) */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-3">
            <h2 className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
              Sumber Materi Terkait
            </h2>
            <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
              Catatan ini disarikan secara akurat oleh Agen AI dari berkas modul kuliah berikut:
            </p>
            <div className="space-y-1.5 pt-1">
              {data.source_materials && data.source_materials.length > 0 ? (
                data.source_materials.map((m) => (
                  <Link
                    key={m.id}
                    href={`/pustaka/${m.id}`}
                    className="flex items-center gap-2 p-2 rounded-[var(--r-kontrol)] bg-[var(--kertas)] hover:bg-[var(--garis)]/40 text-xs font-semibold text-[var(--biru-tinta)] transition truncate"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{m.title}</span>
                  </Link>
                ))
              ) : (
                <span className="text-xs text-[var(--tinta-redup)] italic">Materi Terindeks</span>
              )}
            </div>
          </div>

          {/* Catatan Pinggir Sitasi Aktif */}
          {activeCitation && (
            <MarginNote>
              <div className="space-y-1 text-xs">
                <strong className="text-[var(--tosca)] block font-bold">
                  Kutipan Sumber
                </strong>
                {(() => {
                  const citation = JSON.parse(activeCitation) as { material_id: string; chunk_id?: string; page?: number; quote?: string }
                  return <>
                    {citation.quote && <p className="text-[var(--tinta)] leading-relaxed">“{citation.quote}”</p>}
                    {citation.page && <p className="text-[var(--tinta-redup)]">Halaman {citation.page}</p>}
                    {data.source_materials?.some((material) => material.id === citation.material_id) && <Link className="text-[var(--biru-tinta)] underline" href={`/pustaka/${citation.material_id}`}>Buka materi sumber</Link>}
                  </>
                })()}
              </div>
            </MarginNote>
          )}
        </aside>
      </div>
      {isDeleteDialogOpen && <DeleteConfirmDialog title="Hapus catatan ini?" description={`“${data.title}” akan dihapus dari daftar catatan tersimpan Anda.`} confirmLabel="Hapus catatan" isDeleting={isDeletingArtifact} onCancel={() => setIsDeleteDialogOpen(false)} onConfirm={() => void handleDeleteArtifact()} />}
    </div>
  )
}

export default function CatatanDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan dokumen catatan...
        </div>
      }
    >
      <CatatanDetailContent />
    </Suspense>
  )
}
