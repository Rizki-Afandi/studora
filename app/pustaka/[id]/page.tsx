'use client'

import React, { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  FileText,
  Download,
  Trash2,
  Sparkles,
  Calendar,
  AlertCircle,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Highlight } from '@/src/ui/domain/Highlight'
import { Button } from '@/src/ui/primitives/Button'
import { getErrorMessage } from '@/lib/errors'

interface MaterialDetailData {
  id: string
  title: string
  original_filename: string
  mime_type: string
  size_bytes: number
  page_count: number | null
  status: string
  failure?: { code: string; message: string } | null
  course?: { id: string; name: string; color: string } | null
  details: {
    course?: { id: string; name: string; color: string } | null
    file_type: string
    size_bytes: number
    uploaded_at: string
  }
  preview: {
    kind: 'pdf' | 'download_only'
  }
  usage: {
    runs_count: number
    last_used_at: string | null
  }
}

function DetailMateriContent() {
  const params = useParams()
  const router = useRouter()
  const id = params?.id as string
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: `/pustaka/${id}`,
    title: 'Detail Dokumen Materi',
    entityType: 'material',
    entityId: id,
  })

  const [data, setData] = useState<MaterialDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)

  useEffect(() => {
    if (!id || sessionPending) return
    if (!session?.user) {
      router.push('/login')
      return
    }

    const fetchDetail = async () => {
      try {
        const res = await fetch(`/api/v1/materials/${id}`)
        if (!res.ok) {
          throw new Error('Materi tidak ditemukan atau telah dihapus.')
        }
        const json = await res.json()
        if (json.data) {
          setData(json.data)
        }
      } catch (err: unknown) {
        setError(getErrorMessage(err, 'Gagal memuat detail materi.'))
      } finally {
        setLoading(false)
      }
    }

    void fetchDetail()
  }, [id, session?.user, sessionPending, router])

  const handleDelete = async () => {
    setIsDeleting(true)
    try {
      const res = await fetch(`/api/v1/materials/${id}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const errJson = await res.json()
        throw new Error(errJson.error?.message || 'Gagal menghapus materi.')
      }
      router.push('/pustaka')
    } catch (err: unknown) {
      alert(getErrorMessage(err, 'Gagal menghapus materi.'))
      setIsDeleting(false)
      setShowDeleteModal(false)
    }
  }

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const mb = bytes / (1024 * 1024)
    if (mb >= 1) return `${mb.toFixed(1)} MB`
    const kb = bytes / 1024
    return `${kb.toFixed(0)} KB`
  }

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
        Menyiapkan pratinjau dokumen...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-[var(--bahaya)] mx-auto" />
        <h2 className="text-base font-semibold text-[var(--tinta)]">Dokumen Tidak Ditemukan</h2>
        <p className="text-xs text-[var(--tinta-redup)]">{error || 'Materi tidak tersedia.'}</p>
        <Link href="/pustaka">
          <Button variant="default" size="sm">
            Kembali ke Pustaka
          </Button>
        </Link>
      </div>
    )
  }

  const uploadedDate = new Date(data.details.uploaded_at).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div data-ai-entity="material-detail-page" className="space-y-4">
      {/* Tombol Kembali & Judul Singkat */}
      <div className="flex items-center justify-between pb-3 border-b border-[var(--garis)]">
        <Link
          href="/pustaka"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--tinta-redup)] hover:text-[var(--biru-tinta)] font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Pustaka Materi
        </Link>

        <div className="flex items-center gap-2">
          <Link href={`/workflows?material_id=${data.id}`}>
            <Button variant="default" size="sm">
              <Sparkles className="w-3.5 h-3.5 mr-1.5 text-white" />
              Pakai di Ruang Kerja AI
            </Button>
          </Link>
        </div>
      </div>

      {/* Pola P-10: Tampilan Terbelah (Split View) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Pratinjau Dokumen (7 Kolom) */}
        <div className="lg:col-span-8 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] overflow-hidden flex flex-col min-h-[560px]">
          {/* Header Panel Pratinjau */}
          <div className="p-3 bg-[var(--kertas)]/50 border-b border-[var(--garis)] flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-[var(--biru-tinta)] shrink-0" />
              <span className="text-xs font-semibold text-[var(--tinta)] truncate">
                {data.original_filename}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {data.status === 'ready' ? (
                <Highlight tone="hijau" className="text-xs px-1.5 py-0.5 font-bold">
                  Siap Dibaca
                </Highlight>
              ) : data.status === 'failed' ? (
                <Highlight tone="jambu" className="text-xs px-1.5 py-0.5 font-bold">
                  Gagal Diproses
                </Highlight>
              ) : (
                <span className="text-xs text-[var(--tosca)] font-medium">
                  {data.status === 'processing' ? 'Sedang Diproses' : 'Menunggu Antrean'}
                </span>
              )}
            </div>
          </div>

          {/* Area Baca / Viewer */}
          <div className="flex-1 min-h-[560px] bg-[var(--kertas)]/20">
            {data.status !== 'ready' ? (
              <div className="h-full min-h-[560px] flex flex-col items-center justify-center p-8 text-center space-y-3">
                <FileText className="w-12 h-12 text-[var(--tinta-redup)]" />
                <h3 className="text-sm font-semibold text-[var(--tinta)]">{data.status === 'failed' ? 'Materi gagal diproses' : 'Materi sedang diproses'}</h3>
                <p className="text-xs text-[var(--tinta-redup)] max-w-sm">{data.failure?.message || 'Pratinjau tersedia setelah ekstraksi teks selesai.'}</p>
              </div>
            ) : data.preview.kind === 'pdf' ? (
              <iframe
                title={`Pratinjau ${data.title}`}
                src={`/api/v1/materials/${data.id}/content`}
                className="w-full h-[min(75vh,900px)] min-h-[560px] border-0 bg-white"
              />
            ) : (
              <div className="h-full min-h-[560px] flex flex-col items-center justify-center p-8 text-center space-y-4">
                <FileText className="w-12 h-12 text-[var(--tinta-redup)]" />
                <h3 className="text-sm font-semibold text-[var(--tinta)]">{data.title}</h3>
                <p className="text-xs text-[var(--tinta-redup)] max-w-sm">Pratinjau langsung belum tersedia untuk format ini. Unduh berkas untuk membukanya.</p>
                <a href={`/api/v1/materials/${data.id}/content?download=1`}>
                  <Button variant="outline" size="sm"><Download className="w-4 h-4 mr-1.5" />Unduh Materi</Button>
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Kolom Kanan: Panel Metadata Terbelah (4 Kolom) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Kartu Rincian Dokumen */}
          <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-4">
            <h2 className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
              Rincian Materi
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-[var(--tinta-redup)] block text-xs">Judul Dokumen</span>
                <span className="font-semibold text-[var(--tinta)]">{data.title}</span>
              </div>

              <div>
                <span className="text-[var(--tinta-redup)] block text-xs">Mata Kuliah</span>
                {data.course ? (
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-[var(--tinta)] font-semibold">
                    {data.course.name}
                  </span>
                ) : (
                  <span className="text-[var(--tinta-redup)] italic">Umum</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <span className="text-[var(--tinta-redup)] block text-xs">Format</span>
                  <span className="font-medium text-[var(--tinta)] uppercase">
                    {data.details.file_type}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--tinta-redup)] block text-xs">Ukuran Berkas</span>
                  <span className="font-medium text-[var(--tinta)] tabular-nums">
                    {formatBytes(data.size_bytes)}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[var(--tinta-redup)] block text-xs">Tanggal Diunggah</span>
                <span className="font-medium text-[var(--tinta)] flex items-center gap-1 mt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-[var(--tinta-redup)]" />
                  {uploadedDate}
                </span>
              </div>
            </div>
          </div>

          {/* Kartu Riwayat Penggunaan AI */}
          <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-2">
            <h2 className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
              Penggunaan Alur Kerja AI
            </h2>
            <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
              Materi ini telah dipakai dalam{' '}
              <strong className="text-[var(--tinta)] font-bold tabular-nums">
                {data.usage.runs_count} sesi
              </strong>{' '}
              alur kerja belajar cerdas.
            </p>
          </div>

          {/* Aksi Destruktif & Pemeliharaan */}
          <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-2">
            <span className="text-xs font-bold text-[var(--tinta)] block mb-1">
              Pengelolaan Berkas
            </span>

            <Button
              variant="outline"
              size="sm"
              data-ai-risk="destructive"
              onClick={() => setShowDeleteModal(true)}
              className="w-full text-[var(--bahaya)] border-[var(--bahaya)]/30 hover:bg-red-50 hover:text-[var(--bahaya)]"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1.5" />
              Hapus dari Pustaka
            </Button>
          </div>
        </div>
      </div>

      {/* Modal Konfirmasi Hapus */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div
            data-ai-entity="confirm-dialog"
            className="w-full max-w-sm bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-[var(--bahaya)]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-[var(--tinta)]">Hapus Materi Ini?</h3>
            </div>
            <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
              Materi <strong>&quot;{data.title}&quot;</strong> akan dihapus dari pustaka Anda. Materi yang sedang aktif pada alur kerja AI tidak dapat dihapus.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--garis)]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeleting}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                data-ai-risk="destructive"
                onClick={() => void handleDelete()}
                disabled={isDeleting}
              >
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Materi'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function DetailMateriPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan pratinjau dokumen...
        </div>
      }
    >
      <DetailMateriContent />
    </Suspense>
  )
}
