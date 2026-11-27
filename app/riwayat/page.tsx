'use client'

import React, { useState, useEffect, useCallback, Suspense } from 'react'
import Link from 'next/link'
import {
  History,
  AlertCircle,
  Trash2,
  ArrowRight,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Highlight } from '@/src/ui/domain/Highlight'
import { EmptyState } from '@/src/ui/domain/EmptyState'
import { Button } from '@/src/ui/primitives/Button'
import { getErrorMessage } from '@/lib/errors'
import { Input } from '@/src/ui/primitives/Input'
import { DeleteConfirmDialog } from '@/src/ui/domain/DeleteConfirmDialog'

interface WorkflowRunHistoryItem {
  id: string
  title: string
  status: string
  created_at: string
  finished_at: string | null
  duration_seconds: number | null
  steps_total: number
  open_review_count: number
  materials_count: number
  course?: { name: string } | null
}

interface RunStats {
  total: number
  completed: number
  needs_review: number
  cancelled: number
  failed: number
}

function RiwayatContent() {
  const { data: session } = useSession()

  usePageContext({
    route: '/riwayat',
    title: 'Riwayat Alur Kerja AI',
    entityType: 'workflow',
  })

  const [runs, setRuns] = useState<WorkflowRunHistoryItem[]>([])
  const [stats, setStats] = useState<RunStats | null>(null)
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'completed' | 'needs_review' | 'cancelled' | 'failed'>('all')
  const [loading, setLoading] = useState(true)

  // Modal Bersihkan Riwayat
  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState(false)
  const [confirmInput, setConfirmInput] = useState('')
  const [isPurging, setIsPurging] = useState(false)
  const [purgeError, setPurgeError] = useState<string | null>(null)
  const [runToDelete, setRunToDelete] = useState<WorkflowRunHistoryItem | null>(null)
  const [isDeletingRun, setIsDeletingRun] = useState(false)
  const [deleteRunError, setDeleteRunError] = useState<string | null>(null)

  const loadHistoryData = useCallback(async () => {
    try {
      const query = filter !== 'all' ? `?filter=${filter}` : ''
      const [runsRes, statsRes] = await Promise.all([
        fetch(`/api/v1/workflow-runs${query}`),
        fetch('/api/v1/workflow-runs/stats'),
      ])

      const runsJson = await runsRes.json()
      const statsJson = await statsRes.json()

      if (runsJson.data) {
        setRuns(runsJson.data)
        if (runsJson.data.length > 0 && !selectedRunId) {
          setSelectedRunId(runsJson.data[0].id)
        }
      }
      if (statsJson.data) setStats(statsJson.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [filter, selectedRunId])

  useEffect(() => {
    if (!session?.user) return
    const timer = window.setTimeout(() => void loadHistoryData(), 0)
    return () => window.clearTimeout(timer)
  }, [session?.user, loadHistoryData])

  // Pembersihan Riwayat (DELETE /api/v1/workflow-runs dengan confirm: 'HAPUS')
  const handlePurgeHistory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (confirmInput !== 'HAPUS') {
      setPurgeError('Ketik kata HAPUS dengan huruf kapital untuk mengonfirmasi.')
      return
    }

    setIsPurging(true)
    setPurgeError(null)
    try {
      const res = await fetch('/api/v1/workflow-runs', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'HAPUS' }),
      })

      if (!res.ok) {
        const errJson = await res.json()
        throw new Error(errJson.error?.message || 'Gagal membersihkan riwayat.')
      }

      setIsPurgeModalOpen(false)
      setConfirmInput('')
      void loadHistoryData()
    } catch (err: unknown) {
      setPurgeError(getErrorMessage(err, 'Gagal membersihkan riwayat.'))
    } finally {
      setIsPurging(false)
    }
  }

  const selectedRun = runs.find((r) => r.id === selectedRunId) || runs[0]

  const handleDeleteRun = async () => {
    if (!runToDelete || isDeletingRun) return
    setIsDeletingRun(true)
    setDeleteRunError(null)
    try {
      const res = await fetch(`/api/v1/workflow-runs/${runToDelete.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error?.message || 'Riwayat alur kerja gagal dihapus.')
      const remaining = runs.filter((run) => run.id !== runToDelete.id)
      setRuns(remaining)
      if (selectedRunId === runToDelete.id) setSelectedRunId(remaining[0]?.id || null)
      setRunToDelete(null)
      void loadHistoryData()
    } catch (err) {
      setDeleteRunError(getErrorMessage(err, 'Riwayat alur kerja gagal dihapus.'))
      setRunToDelete(null)
    } finally {
      setIsDeletingRun(false)
    }
  }

  return (
    <div data-ai-entity="history-page" className="max-w-6xl mx-auto space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight flex items-center gap-2">
            <History className="w-5 h-5 text-[var(--biru-tinta)]" />
            Riwayat Alur Kerja AI
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            Arsip lengkap sesi eksekusi orkestrasi agen cerdas Anda.
          </p>
        </div>

        {runs.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-ai-risk="destructive"
            onClick={() => {
              setConfirmInput('')
              setPurgeError(null)
              setIsPurgeModalOpen(true)
            }}
            className="text-[var(--bahaya)] hover:text-[var(--bahaya)]"
          >
            <Trash2 className="w-3.5 h-3.5 mr-1.5" />
            Bersihkan Riwayat
          </Button>
        )}
      </div>

      {deleteRunError && <div role="alert" className="rounded-[var(--r-kontrol)] border border-[var(--bahaya)]/30 bg-red-50 px-3 py-2 text-sm text-[var(--bahaya)]">{deleteRunError}</div>}

      {/* Ringkasan Statistik Cepat */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)]">
            <span className="text-xs text-[var(--tinta-redup)] font-semibold uppercase tracking-wider block">
              Total Eksekusi
            </span>
            <span className="text-base font-bold text-[var(--tinta)] tabular-nums">
              {stats.total} sesi
            </span>
          </div>
          <div className="p-3 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)]">
            <span className="text-xs text-[var(--tosca)] font-semibold uppercase tracking-wider block">
              Selesai
            </span>
            <span className="text-base font-bold text-[var(--tosca)] tabular-nums">
              {stats.completed} sesi
            </span>
          </div>
          <div className="p-3 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)]">
            <span className="text-xs text-[var(--tinta-redup)] font-semibold uppercase tracking-wider block">
              Perlu Tinjauan
            </span>
            <span className="text-base font-bold text-[var(--tinta)] tabular-nums">
              {stats.needs_review} sesi
            </span>
          </div>
          <div className="p-3 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)]">
            <span className="text-xs text-[var(--tinta-redup)] font-semibold uppercase tracking-wider block">
              Dibatalkan / Gagal
            </span>
            <span className="text-base font-bold text-[var(--tinta-redup)] tabular-nums">
              {stats.cancelled + stats.failed} sesi
            </span>
          </div>
        </div>
      )}

      {/* Filter Tab Status */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[var(--garis)]">
        {[
          { key: 'all', label: 'Semua Status' },
          { key: 'completed', label: 'Selesai' },
          { key: 'needs_review', label: 'Perlu Tinjauan' },
          { key: 'cancelled', label: 'Dibatalkan' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key as 'all' | 'completed' | 'needs_review' | 'cancelled' | 'failed')}
            className={`px-3 py-1.5 rounded-t-[var(--r-kontrol)] text-xs font-semibold whitespace-nowrap transition cursor-pointer border-b-2 ${
              filter === tab.key
                ? 'border-[var(--biru-tinta)] text-[var(--biru-tinta)] bg-[var(--halaman)] font-bold'
                : 'border-transparent text-[var(--tinta-redup)] hover:text-[var(--tinta)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Pola P-10: Tampilan Terbelah (Split View) */}
      {loading ? (
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Memuat riwayat alur kerja...
        </div>
      ) : runs.length === 0 ? (
        <EmptyState
          title="Belum Ada Riwayat"
          description="Alur kerja AI yang telah selesai atau dibatalkan akan tercatat secara teratur di sini."
          actionLabel="Mulai Ruang Kerja AI"
          actionHref="/ruang-kerja"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Kolom Kiri: Daftar Sesi Alur Kerja (5 Kolom) */}
          <div className="lg:col-span-5 space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
            {runs.map((item) => {
              const isSelected = selectedRun?.id === item.id
              const dateStr = new Date(item.created_at).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })

              return (
                <div
                  key={item.id}
                  data-ai-entity="workflow_run"
                  data-ai-id={item.id}
                  onClick={() => setSelectedRunId(item.id)}
                  className={`p-3.5 rounded-[var(--r-panel)] border text-left cursor-pointer transition-all ${
                    isSelected
                      ? 'border-[var(--biru-tinta)] bg-[var(--kertas)] shadow-xs'
                      : 'border-[var(--garis)] bg-[var(--halaman)] hover:border-[var(--garis)]/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    {item.status === 'completed' ? (
                      <Highlight tone="hijau" className="text-xs px-1.5 py-0 font-bold">
                        Selesai
                      </Highlight>
                    ) : item.status === 'awaiting_review' ? (
                      <Highlight tone="kuning" className="text-xs px-1.5 py-0 font-bold">
                        Perlu Tinjauan
                      </Highlight>
                    ) : item.status === 'cancelled' ? (
                      <span className="text-xs text-[var(--tinta-redup)] font-medium">
                        Dibatalkan
                      </span>
                    ) : (
                      <Highlight tone="jambu" className="text-xs px-1.5 py-0 font-bold">
                        Gagal
                      </Highlight>
                    )}

                    <span className="text-xs text-[var(--tinta-redup)] tabular-nums">
                      {dateStr}
                    </span>
                  </div>

                  <h3 className="text-xs sm:text-sm font-bold text-[var(--tinta)] line-clamp-1 mb-1">
                    {item.title}
                  </h3>

                  <div className="text-xs text-[var(--tinta-redup)] flex flex-wrap items-center justify-between gap-2">
                    <span>{item.steps_total} langkah agen</span>
                    <span className="ml-auto">Durasi: {item.duration_seconds || 0} detik</span>
                  </div>
                  <div className="mt-2 flex justify-end border-t border-[var(--garis)] pt-2">
                    <button type="button" onClick={(event) => { event.stopPropagation(); setRunToDelete(item) }}
                      disabled={!['completed', 'failed', 'cancelled'].includes(item.status)}
                      data-ai-risk="destructive" aria-label={`Hapus riwayat ${item.title}`}
                      title={['completed', 'failed', 'cancelled'].includes(item.status) ? 'Hapus riwayat alur kerja' : 'Alur kerja yang masih berjalan belum dapat dihapus'}
                      className="inline-flex min-h-11 items-center gap-2 rounded-[var(--r-kontrol)] px-3 text-xs font-medium text-[var(--tinta-redup)] hover:bg-red-50 hover:text-[var(--bahaya)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)] disabled:cursor-not-allowed disabled:opacity-40">
                      <Trash2 className="h-4 w-4" /> Hapus
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Kolom Kanan: Rincian Eksekusi Terpilih (7 Kolom) */}
          <div className="lg:col-span-7 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] p-6 space-y-5 min-h-[420px]">
            {selectedRun ? (
              <>
                <div className="pb-4 border-b border-[var(--garis)] space-y-1.5">
                  <span className="text-xs font-bold text-[var(--tosca)] uppercase tracking-wider">
                    Rincian Alur Kerja
                  </span>
                  <h2 className="text-lg font-bold text-[var(--tinta)]">
                    {selectedRun.title}
                  </h2>
                  <div className="flex items-center gap-3 text-xs text-[var(--tinta-redup)]">
                    <span>
                      Dibuat:{' '}
                      {new Date(selectedRun.created_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span>·</span>
                    <span>Durasi: {selectedRun.duration_seconds || 0} detik</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div className="p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
                    <span className="text-[var(--tinta-redup)] block text-xs mb-0.5">
                      Total Langkah Agen
                    </span>
                    <strong className="text-base text-[var(--tinta)] tabular-nums">
                      {selectedRun.steps_total} tahapan
                    </strong>
                  </div>

                  <div className="p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
                    <span className="text-[var(--tinta-redup)] block text-xs mb-0.5">
                      Materi Terlibat
                    </span>
                    <strong className="text-base text-[var(--tinta)] tabular-nums">
                      {selectedRun.materials_count} dokumen
                    </strong>
                  </div>
                </div>

                <div className="pt-4 border-t border-[var(--garis)] flex items-center justify-between">
                  <span className="text-xs text-[var(--tinta-redup)]">
                    Akses kembali hasil dan catatan yang dihasilkan
                  </span>

                  <Link href={`/ruang-kerja/hasil/${selectedRun.id}`}>
                    <Button variant="default" size="sm">
                      Buka Hasil Lengkap <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                  </Link>
                </div>
              </>
            ) : (
              <div className="p-12 text-center text-xs text-[var(--tinta-redup)]">
                Pilih salah satu sesi di sebelah kiri untuk melihat rincian eksekusinya.
              </div>
            )}
          </div>
        </div>
      )}
      {runToDelete && <DeleteConfirmDialog title="Hapus riwayat ini?" description={`Riwayat alur kerja “${runToDelete.title}” akan dihapus. Hasil belajar yang sudah disimpan di Catatan tetap tersedia.`} confirmLabel="Hapus riwayat" isDeleting={isDeletingRun} onCancel={() => setRunToDelete(null)} onConfirm={() => void handleDeleteRun()} />}

      {/* Modal Konfirmasi Pembersihan Riwayat */}
      {isPurgeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div
            data-ai-entity="purge-dialog"
            className="w-full max-w-sm bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 text-[var(--bahaya)]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-bold text-[var(--tinta)]">Bersihkan Riwayat Alur Kerja?</h3>
            </div>
            <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
              Seluruh riwayat sesi yang selesai, dibatalkan, atau gagal akan dihapus permanen. Dokumen hasil yang telah Anda simpan akan tetap aman di Catatan.
            </p>
            <form onSubmit={handlePurgeHistory} className="space-y-3">
              <div>
                <label className="block text-xs text-[var(--tinta-redup)] mb-1">
                  Ketik <strong>HAPUS</strong> untuk mengonfirmasi:
                </label>
                <Input
                  type="text"
                  placeholder="HAPUS"
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  className="text-xs"
                  required
                />
              </div>

              {purgeError && (
                <div className="text-xs text-[var(--bahaya)] font-medium">
                  {purgeError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--garis)]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsPurgeModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  data-ai-risk="destructive"
                  disabled={confirmInput !== 'HAPUS' || isPurging}
                >
                  {isPurging ? 'Membersihkan...' : 'Bersihkan Riwayat'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function RiwayatPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan arsip riwayat alur kerja...
        </div>
      }
    >
      <RiwayatContent />
    </Suspense>
  )
}
