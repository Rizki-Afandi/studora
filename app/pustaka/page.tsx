'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Upload,
  Search,
  LayoutGrid,
  List,
  Sparkles,
  Trash2,
  RefreshCw,
  ExternalLink,
  FileText,
  AlertCircle,
  X,
  Clock,
  Layers,
  Database,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Highlight } from '@/src/ui/domain/Highlight'
import { ProgressLine, UploadStage } from '@/src/ui/domain/ProgressLine'
import { EmptyState } from '@/src/ui/domain/EmptyState'
import { Button } from '@/src/ui/primitives/Button'
import { Input } from '@/src/ui/primitives/Input'
import { getErrorMessage } from '@/lib/errors'
import { DeleteConfirmDialog } from '@/src/ui/domain/DeleteConfirmDialog'

interface Course {
  id: string
  name: string
  color: string
  count?: number
}

interface Material {
  id: string
  title: string
  original_filename: string
  mime_type: string
  size_bytes: number
  page_count: number | null
  status: string
  course?: { id: string; name: string; color: string } | null
  failure?: { code: string; message: string } | null
  created_at: string
}

interface MaterialsSummary {
  total: number
  courses_total: number
  storage_used_bytes: number
  by_course: Array<{ course_id: string; name: string; color: string; count: number }>
}

export default function PustakaPage() {
  const router = useRouter()
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: '/pustaka',
    title: 'Pustaka Materi Belajar',
    entityType: 'material',
  })

  const [materials, setMaterials] = useState<Material[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [summary, setSummary] = useState<MaterialsSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCourse, setSelectedCourse] = useState<string>('all')

  // Kontrol Pola P-11: Kepadatan & Tampilan
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')
  const [density, setDensity] = useState<'compact' | 'comfortable' | 'spacious'>('comfortable')

  // Modal Unggah Materi
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadCourseId, setUploadCourseId] = useState<string>('')
  const [newCourseName, setNewCourseName] = useState<string>('')
  const [isCreatingCourse, setIsCreatingCourse] = useState(false)
  const [uploadStage, setUploadStage] = useState<UploadStage | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Konfirmasi Hapus
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [courseToArchive, setCourseToArchive] = useState<Course | null>(null)
  const [isArchivingCourse, setIsArchivingCourse] = useState(false)
  const hasPendingMaterials = materials.some((material) => ['uploading', 'queued', 'processing'].includes(material.status))

  const loadData = useCallback(async () => {
    try {
      const queryParams = new URLSearchParams()
      if (selectedCourse !== 'all') queryParams.set('course_id', selectedCourse)
      if (searchTerm.trim()) queryParams.set('q', searchTerm.trim())

      const [matRes, coursesRes, sumRes] = await Promise.all([
        fetch(`/api/v1/materials?${queryParams.toString()}`),
        fetch('/api/v1/courses'),
        fetch('/api/v1/materials/summary'),
      ])

      const matJson = await matRes.json()
      const coursesJson = await coursesRes.json()
      const sumJson = await sumRes.json()

      if (matJson.data) setMaterials(matJson.data)
      if (coursesJson.data) setCourses(coursesJson.data)
      if (sumJson.data) setSummary(sumJson.data)
    } catch (err) {
      console.error(err)
      setActionError('Gagal memperbarui data pustaka.')
    } finally {
      setLoading(false)
    }
  }, [selectedCourse, searchTerm])

  useEffect(() => {
    let timer: number | undefined
    if (session?.user) {
      timer = window.setTimeout(() => void loadData(), 0)
    } else if (!sessionPending && !session?.user) {
      router.push('/masuk')
    }
    return () => { if (timer) window.clearTimeout(timer) }
  }, [session?.user, sessionPending, selectedCourse, loadData, router])

  useEffect(() => {
    if (!hasPendingMaterials) return
    const timer = window.setInterval(async () => {
      try {
        const query = new URLSearchParams()
        if (selectedCourse !== 'all') query.set('course_id', selectedCourse)
        if (searchTerm.trim()) query.set('q', searchTerm.trim())
        const response = await fetch(`/api/v1/materials?${query.toString()}`)
        if (!response.ok) return
        const result = await response.json()
        if (Array.isArray(result.data)) setMaterials(result.data)
      } catch {
        // Poll berikutnya akan mencoba kembali.
      }
    }, 2500)
    return () => window.clearInterval(timer)
  }, [hasPendingMaterials, selectedCourse, searchTerm])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSearchTerm(searchQuery)
  }

  // Alur Unggah Pola P-20
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!uploadFile) {
      setUploadError('Pilih berkas PDF, DOCX, PPTX, TXT, atau Markdown terlebih dahulu.')
      return
    }

    setUploadError(null)
    setUploadStage('uploading')

    try {
      // 1. Buat sesi upload
      const payload: {
        filename: string
        mime_type: string
        size_bytes: number
        course_id?: string | null
        new_course_name?: string
      } = {
        filename: uploadFile.name,
        mime_type: uploadFile.type || ({
          pdf: 'application/pdf',
          docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          txt: 'text/plain',
          md: 'text/markdown',
        }[uploadFile.name.split('.').pop()?.toLowerCase() || ''] || ''),
        size_bytes: uploadFile.size,
        course_id: uploadCourseId || null,
        new_course_name: isCreatingCourse && newCourseName.trim() ? newCourseName.trim() : undefined,
      }

      const res = await fetch('/api/v1/materials/uploads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: [payload] }),
      })

      if (!res.ok) {
        const errorJson = await res.json()
        throw new Error(errorJson.error?.message || 'Unggahan berkas gagal.')
      }

      const { data: uploadResults } = await res.json()
      const item = uploadResults[0]

      // Unggah berkas ke penyimpanan sebelum meminta server memprosesnya.
      setUploadStage('uploading')
      const putRes = await fetch(item.upload.url, {
        method: item.upload.method,
        headers: item.upload.headers,
        body: uploadFile,
      })
      if (!putRes.ok) throw new Error('Berkas gagal dikirim ke penyimpanan.')

      const completeRes = await fetch(`/api/v1/materials/${item.material.id}/complete`, {
        method: 'POST',
      })

      if (!completeRes.ok) {
        throw new Error('Gagal menyelesaikan pengindeksan materi.')
      }

      setUploadStage('queued')
      let processed = false
      for (let attempt = 0; attempt < 90; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1000))
        const statusRes = await fetch(`/api/v1/materials/${item.material.id}`)
        if (!statusRes.ok) continue
        const statusJson = await statusRes.json()
        const material = statusJson.data
        if (material?.status === 'ready') {
          setUploadStage('ready')
          processed = true
          break
        }
        if (material?.status === 'failed') {
          throw new Error(material.failure?.message || 'Materi gagal diproses.')
        }
        const stage = material?.processing_stage
        if (stage === 'extracting' || stage === 'chunking' || stage === 'indexing') setUploadStage(stage)
      }
      if (!processed) setUploadStage('queued')

      // Reset form & reload
      setUploadFile(null)
      setNewCourseName('')
      setIsCreatingCourse(false)
      setIsUploadModalOpen(false)
      setUploadStage(null)
      void loadData()
    } catch (err: unknown) {
      setUploadStage('failed')
      setUploadError(getErrorMessage(err, 'Terjadi kesalahan saat memproses materi.'))
      void loadData()
    }
  }

  // Hapus Materi (Konsekuensi Jelas)
  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/materials/${id}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const errJson = await res.json()
        throw new Error(errJson.error?.message || 'Gagal menghapus materi.')
      }
      setDeletingId(null)
      void loadData()
    } catch (err: unknown) {
      setActionError(getErrorMessage(err, 'Gagal menghapus materi.'))
    }
  }

  const handleArchiveCourse = async () => {
    if (!courseToArchive || isArchivingCourse) return
    setIsArchivingCourse(true)
    setActionError(null)
    try {
      const res = await fetch(`/api/v1/courses/${courseToArchive.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error?.message || 'Mata kuliah gagal dihapus.')
      setCourses((current) => current.filter((course) => course.id !== courseToArchive.id))
      if (selectedCourse === courseToArchive.id) setSelectedCourse('all')
      setCourseToArchive(null)
    } catch (err) {
      setActionError(getErrorMessage(err, 'Mata kuliah gagal dihapus.'))
      setCourseToArchive(null)
    } finally {
      setIsArchivingCourse(false)
    }
  }

  // Reproses materi gagal
  const handleReprocess = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/materials/${id}/reprocess`, {
        method: 'POST',
      })
      if (res.ok) {
        void loadData()
      }
    } catch (err) {
      console.error(err)
    }
  }

  // Format ukuran byte ke MB / KB
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const mb = bytes / (1024 * 1024)
    if (mb >= 1) return `${mb.toFixed(1)} MB`
    const kb = bytes / 1024
    return `${kb.toFixed(0)} KB`
  }

  return (
    <div data-ai-entity="materials-page" className="space-y-6">
      {/* 1. Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight">
            Pustaka Materi Belajar
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            Arsip dokumen referensi kuliah, modul, dan buku catatan Anda.
          </p>
        </div>

        {/* Aksi Utama: Unggah Berkas */}
        <Button
          variant="default"
          size="md"
          onClick={() => {
            setUploadError(null)
            setUploadStage(null)
            setIsUploadModalOpen(true)
          }}
          className="shadow-sm"
        >
          <Upload className="w-4 h-4 mr-2" />
          Unggah Materi Baru
        </Button>
      </div>

      {/* 2. Ringkasan Pustaka (Strip Data Kompak) */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-3.5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--kertas)] flex items-center justify-center text-[var(--biru-tinta)]">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs text-[var(--tinta-redup)] uppercase tracking-wider font-semibold">
                Total Dokumen
              </span>
              <div className="text-base font-bold text-[var(--tinta)] tabular-nums">
                {summary.total} berkas
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--kertas)] flex items-center justify-center text-[var(--tosca)]">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs text-[var(--tinta-redup)] uppercase tracking-wider font-semibold">
                Mata Kuliah
              </span>
              <div className="text-base font-bold text-[var(--tinta)] tabular-nums">
                {summary.courses_total} kategori
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--kertas)] flex items-center justify-center text-[var(--biru-tinta)]">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs text-[var(--tinta-redup)] uppercase tracking-wider font-semibold">
                Penyimpanan Digunakan
              </span>
              <div className="text-base font-bold text-[var(--tinta)] tabular-nums">
                {formatBytes(summary.storage_used_bytes)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pesan Kesalahan Aksi */}
      {actionError && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-[var(--r-kontrol)] flex items-center justify-between">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-600 hover:text-red-900 font-bold"
          >
            &times;
          </button>
        </div>
      )}

      {/* 3. Filter Chip Mata Kuliah & Bar Pencarian */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Chip Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
          <button
            type="button"
            onClick={() => setSelectedCourse('all')}
            className={`px-3 py-1 rounded-[var(--r-kontrol)] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              selectedCourse === 'all'
                ? 'bg-[var(--biru-tinta)] text-white'
                : 'bg-[var(--halaman)] border border-[var(--garis)] text-[var(--tinta-redup)] hover:text-[var(--tinta)]'
            }`}
          >
            Semua ({summary?.total || materials.length})
          </button>

          {courses.map((course) => (
            <div key={course.id} className="flex shrink-0 items-center rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)]">
              <button type="button" onClick={() => setSelectedCourse(course.id)} aria-pressed={selectedCourse === course.id}
                className={`min-h-11 rounded-l-[var(--r-kontrol)] px-3 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${selectedCourse === course.id ? 'bg-[var(--biru-tinta)] text-white' : 'text-[var(--tinta-redup)] hover:text-[var(--tinta)]'}`}>
                {course.name}
              </button>
              <button type="button" onClick={() => setCourseToArchive(course)} data-ai-risk="destructive"
                aria-label={`Arsipkan mata kuliah ${course.name}`} title="Arsipkan mata kuliah"
                className="flex h-11 w-11 items-center justify-center rounded-r-[var(--r-kontrol)] text-[var(--tinta-redup)] hover:bg-red-50 hover:text-[var(--bahaya)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        {/* Pencarian & Pengatur Tampilan Pola P-11 */}
        <div className="flex items-center gap-2 shrink-0">
          <form onSubmit={handleSearchSubmit} className="relative w-48 sm:w-60">
            <Input
              type="text"
              placeholder="Cari judul materi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 text-xs pl-8 pr-2"
            />
            <Search className="w-3.5 h-3.5 text-[var(--tinta-redup)] absolute left-2.5 top-2.5 pointer-events-none" />
          </form>

          {/* Pengatur Kepadatan Baris Tabel (P-11) */}
          {viewMode === 'table' && (
            <div className="hidden sm:flex items-center bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDensity('compact')}
                className={`px-2 py-0.5 rounded text-xs font-medium transition ${
                  density === 'compact' ? 'bg-[var(--kertas)] font-bold text-[var(--tinta)]' : 'text-[var(--tinta-redup)]'
                }`}
                title="Kepadatan Rapat"
              >
                Rapat
              </button>
              <button
                type="button"
                onClick={() => setDensity('comfortable')}
                className={`px-2 py-0.5 rounded text-xs font-medium transition ${
                  density === 'comfortable' ? 'bg-[var(--kertas)] font-bold text-[var(--tinta)]' : 'text-[var(--tinta-redup)]'
                }`}
                title="Kepadatan Normal"
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => setDensity('spacious')}
                className={`px-2 py-0.5 rounded text-xs font-medium transition ${
                  density === 'spacious' ? 'bg-[var(--kertas)] font-bold text-[var(--tinta)]' : 'text-[var(--tinta-redup)]'
                }`}
                title="Kepadatan Lapang"
              >
                Lapang
              </button>
            </div>
          )}

          {/* Toggle Tampilan: Tabel vs Grid */}
          <div className="flex items-center bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1 rounded transition ${
                viewMode === 'table' ? 'bg-[var(--kertas)] text-[var(--biru-tinta)]' : 'text-[var(--tinta-redup)]'
              }`}
              title="Tampilan Tabel"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1 rounded transition ${
                viewMode === 'grid' ? 'bg-[var(--kertas)] text-[var(--biru-tinta)]' : 'text-[var(--tinta-redup)]'
              }`}
              title="Tampilan Kartu"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Konten Materi: Tabel Padat (P-11) atau Kartu Grid */}
      {loading ? (
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Memuat daftar pustaka materi Anda...
        </div>
      ) : materials.length === 0 ? (
        <EmptyState
          title="Belum Ada Materi"
          description="Unggah PDF, DOCX, PPTX, TXT, atau Markdown pertama Anda — asisten AI akan mengindeks isi materi yang sebenarnya."
          actionLabel="Unggah Materi Pertama"
          onAction={() => {
            setUploadError(null)
            setUploadStage(null)
            setIsUploadModalOpen(true)
          }}
        />
      ) : viewMode === 'table' ? (
        /* Pola P-11: Tabel Padat */
        <div className="bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--garis)] bg-[var(--kertas)]/50 text-[var(--tinta-redup)] font-semibold select-none">
                  <th className="py-2.5 px-4">Judul Dokumen</th>
                  <th className="py-2.5 px-3">Mata Kuliah</th>
                  <th className="py-2.5 px-3">Ukuran & Halaman</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Tanggal Unggah</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--garis)]">
                {materials.map((m) => {
                  const dateStr = new Date(m.created_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })

                  const paddingClass =
                    density === 'compact' ? 'py-1.5' : density === 'spacious' ? 'py-4' : 'py-2.5'

                  return (
                    <tr
                      key={m.id}
                      data-ai-entity="material"
                      data-ai-id={m.id}
                      className="hover:bg-[var(--kertas)]/40 transition-colors group"
                    >
                      {/* Judul & Berkas */}
                      <td className={`${paddingClass} px-4 font-medium`}>
                        <Link
                          href={`/pustaka/${m.id}`}
                          className="text-[var(--tinta)] font-semibold hover:text-[var(--biru-tinta)] hover:underline flex items-center gap-2"
                        >
                          <FileText className="w-3.5 h-3.5 text-[var(--biru-tinta)] shrink-0" />
                          <span className="truncate max-w-xs">{m.title}</span>
                        </Link>
                        <div className="text-xs text-[var(--tinta-redup)] truncate max-w-xs mt-0.5">
                          {m.original_filename}
                        </div>
                      </td>

                      {/* Mata Kuliah */}
                      <td className={`${paddingClass} px-3`}>
                        {m.course ? (
                          <span className="inline-block text-xs px-2 py-0.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-[var(--tinta)] font-medium">
                            {m.course.name}
                          </span>
                        ) : (
                          <span className="text-[var(--tinta-redup)] italic text-xs">Umum</span>
                        )}
                      </td>

                      {/* Ukuran & Halaman */}
                      <td className={`${paddingClass} px-3 text-[var(--tinta-redup)] tabular-nums`}>
                        {formatBytes(m.size_bytes)}
                        {m.page_count ? ` · ${m.page_count} hal` : ''}
                      </td>

                      {/* Status Bertahap */}
                      <td className={`${paddingClass} px-3`}>
                        {m.status === 'ready' ? (
                          <Highlight tone="hijau" className="text-xs px-1.5 py-0.5 font-bold">
                            Siap
                          </Highlight>
                        ) : m.status === 'failed' ? (
                          <Highlight tone="jambu" className="text-xs px-1.5 py-0.5 font-bold">
                            Gagal
                          </Highlight>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-[var(--tosca)] font-semibold">
                            <Clock className="w-3 h-3 animate-spin" />
                            {m.status === 'processing' ? 'Diproses' : 'Menunggu'}
                          </span>
                        )}
                      </td>

                      {/* Tanggal */}
                      <td className={`${paddingClass} px-3 text-[var(--tinta-redup)]`}>
                        {dateStr}
                      </td>

                      {/* Aksi */}
                      <td className={`${paddingClass} px-4 text-right`}>
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {m.status === 'ready' ? <Link href={`/workflows?material_id=${m.id}`}>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-[var(--tosca)] hover:text-[var(--tosca)] font-semibold"
                              title="Gunakan di Ruang Kerja AI"
                            >
                              <Sparkles className="w-3 h-3 mr-1" />
                              Pakai AI
                            </Button>
                          </Link> : <Button variant="ghost" size="sm" disabled title="Materi harus selesai diproses sebelum digunakan oleh AI">Belum siap</Button>}

                          {m.status === 'failed' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => void handleReprocess(m.id)}
                              className="h-7 px-2 text-xs"
                              title="Proses Ulang"
                            >
                              <RefreshCw className="w-3 h-3" />
                            </Button>
                          )}

                          <Link href={`/pustaka/${m.id}`}>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              title="Buka Dokumen"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Button>
                          </Link>

                          <Button
                            variant="ghost"
                            size="sm"
                            data-ai-risk="destructive"
                            onClick={() => setDeletingId(m.id)}
                            className="h-7 px-1.5 text-[var(--tinta-redup)] hover:text-[var(--bahaya)]"
                            title="Hapus Materi"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Tampilan Kartu Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {materials.map((m) => (
            <div
              key={m.id}
              data-ai-entity="material"
              data-ai-id={m.id}
              className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] hover:border-[var(--biru-tinta)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  {m.course ? (
                    <span className="text-xs px-2 py-0.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-[var(--tinta)] font-semibold truncate max-w-[150px]">
                      {m.course.name}
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--tinta-redup)] italic">Umum</span>
                  )}
                  {m.status === 'ready' ? (
                    <Highlight tone="hijau" className="text-xs px-1.5 py-0 font-bold">
                      Siap
                    </Highlight>
                  ) : m.status === 'failed' ? (
                    <Highlight tone="jambu" className="text-xs px-1.5 py-0 font-bold">
                      Gagal
                    </Highlight>
                  ) : (
                    <span className="text-xs text-[var(--tosca)] font-semibold">
                      Diproses
                    </span>
                  )}
                </div>

                <Link
                  href={`/pustaka/${m.id}`}
                  className="block font-semibold text-sm text-[var(--tinta)] hover:text-[var(--biru-tinta)] hover:underline mb-1"
                >
                  {m.title}
                </Link>
                <p className="text-xs text-[var(--tinta-redup)] truncate mb-3">
                  {m.original_filename}
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--garis)] flex items-center justify-between text-xs text-[var(--tinta-redup)]">
                <span>{formatBytes(m.size_bytes)}</span>
                <div className="flex items-center gap-1">
                  {m.status === 'ready' ? <Link href={`/workflows?material_id=${m.id}`}>
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-[var(--tosca)]">
                      <Sparkles className="w-3 h-3 mr-1" /> Pakai
                    </Button>
                  </Link> : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    data-ai-risk="destructive"
                    onClick={() => setDeletingId(m.id)}
                    className="h-7 px-1.5 text-[var(--tinta-redup)] hover:text-[var(--bahaya)]"
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {courseToArchive && <DeleteConfirmDialog title="Arsipkan mata kuliah?" description={`“${courseToArchive.name}” tidak lagi muncul sebagai pilihan. Materi yang sudah terhubung tetap tersimpan.`} confirmLabel="Arsipkan mata kuliah" isDeleting={isArchivingCourse} onCancel={() => setCourseToArchive(null)} onConfirm={() => void handleArchiveCourse()} />}

      {/* 5. Modal Unggah Materi dengan Pola P-20 (Kemajuan Bertahap) */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div
            data-ai-entity="upload-dialog"
            className="w-full max-w-lg bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[var(--garis)]">
              <h2 className="text-base font-bold text-[var(--tinta)]">Unggah Materi Belajar</h2>
              <button
                type="button"
                onClick={() => {
                  if (!uploadStage || uploadStage === 'ready' || uploadStage === 'failed') {
                    setIsUploadModalOpen(false)
                  }
                }}
                className="text-[var(--tinta-redup)] hover:text-[var(--tinta)] p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              {/* Dropzone / Pemilih Berkas */}
              <div>
                <label className="block text-xs font-semibold text-[var(--tinta)] mb-1">
                  Berkas Sumber (PDF, DOCX, PPTX, TXT, atau Markdown · Maks 25 MB)
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[var(--garis)] hover:border-[var(--biru-tinta)] rounded-[var(--r-kontrol)] p-6 text-center cursor-pointer bg-[var(--kertas)]/50 transition-colors"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.pptx,.md,.txt"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setUploadFile(e.target.files[0])
                        setUploadError(null)
                      }
                    }}
                  />
                  <Upload className="w-8 h-8 text-[var(--biru-tinta)] mx-auto mb-2" />
                  {uploadFile ? (
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[var(--tinta)]">{uploadFile.name}</p>
                      <p className="text-xs text-[var(--tinta-redup)]">
                        {formatBytes(uploadFile.size)} · Siap diunggah
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-medium text-[var(--tinta)]">
                        Klik untuk memilih berkas dari komputer Anda
                      </p>
                      <p className="text-xs text-[var(--tinta-redup)] mt-1">
                  Format didukung: PDF, DOCX, PPTX, TXT, Markdown
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Pilihan Mata Kuliah */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--tinta)]">
                    Mata Kuliah
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCreatingCourse(!isCreatingCourse)}
                    className="text-xs text-[var(--biru-tinta)] hover:underline font-medium"
                  >
                    {isCreatingCourse ? 'Pilih dari daftar' : '+ Buat mata kuliah baru'}
                  </button>
                </div>

                {isCreatingCourse ? (
                  <Input
                    type="text"
                    placeholder="Contoh: Jaringan Komputer"
                    value={newCourseName}
                    onChange={(e) => setNewCourseName(e.target.value)}
                    className="text-xs"
                  />
                ) : (
                  <select
                    value={uploadCourseId}
                    onChange={(e) => setUploadCourseId(e.target.value)}
                    className="w-full text-xs rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] text-[var(--tinta)] px-3 py-2 outline-none focus:border-[var(--biru-tinta)]"
                  >
                    <option value="">Pilih Mata Kuliah (Opsional)</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Pola P-20: Progres Kemajuan Bertahap */}
              {uploadStage && (
                <ProgressLine
                  currentStage={uploadStage}
                  errorMessage={uploadError}
                />
              )}

              {uploadError && !uploadStage && (
                <div className="text-xs text-[var(--bahaya)] font-medium">
                  {uploadError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--garis)]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsUploadModalOpen(false)}
                  disabled={uploadStage === 'uploading' || uploadStage === 'queued' || uploadStage === 'extracting' || uploadStage === 'chunking' || uploadStage === 'indexing'}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  size="sm"
                  disabled={!uploadFile || uploadStage === 'uploading' || uploadStage === 'queued' || uploadStage === 'extracting' || uploadStage === 'chunking' || uploadStage === 'indexing'}
                >
                  Mulai Unggah
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Modal Konfirmasi Hapus (Konsekuensi Jelas) */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div
            data-ai-entity="confirm-dialog"
            className="w-full max-w-sm bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-[var(--bahaya)]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-[var(--tinta)]">Hapus Materi Belajar?</h3>
            </div>
            <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
              Materi ini akan dihapus dari pustaka Anda. Dokumen yang sedang aktif di alur kerja berjalan tidak dapat dihapus.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--garis)]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeletingId(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                data-ai-risk="destructive"
                onClick={() => void handleDelete(deletingId)}
              >
                Ya, Hapus Materi
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
