'use client'

import React, { useState, useEffect, Suspense, useCallback } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  Check,
  AlertCircle,
  Loader2,
  Clock,
  ArrowLeft,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { PlanStepper, PlanStepItem } from '@/src/ui/domain/PlanStepper'
import { Button } from '@/src/ui/primitives/Button'
import { getErrorMessage } from '@/lib/errors'

interface RunDetail {
  id: string
  title: string
  status: string
  goal_text: string
  summary: {
    steps_total: number
    agents_total: number
    estimated_seconds: number
    requires_approval: boolean
  }
  steps: PlanStepItem[]
  materials: Array<{ id: string; title: string }>
}

function TinjauRencanaContent() {
  const params = useParams()
  const router = useRouter()
  const runId = params?.runId as string
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: `/ruang-kerja/rencana/${runId}`,
    title: 'Tinjau Rencana Alur Kerja',
    entityType: 'workflow',
    entityId: runId,
  })

  const [run, setRun] = useState<RunDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isApproving, setIsApproving] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)

  const fetchRunDetail = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/workflow-runs/${runId}`)
      if (!res.ok) {
        throw new Error('Alur kerja tidak ditemukan.')
      }
      const json = await res.json()
      if (json.data) {
        setRun(json.data)
        if (json.data.status === 'failed') {
          setError(json.data.failure?.message || 'Alur kerja gagal saat menyusun rencana.')
          return
        }
        // Jika sudah disetujui sebelumnya, langsung arahkan ke alur berjalan / hasil
        if (json.data.status === 'running' || json.data.status === 'queued') {
          router.push(`/ruang-kerja/berjalan/${runId}`)
        } else if (json.data.status === 'completed' || json.data.status === 'awaiting_review') {
          router.push(`/ruang-kerja/hasil/${runId}`)
        }
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal memuat rencana alur kerja.'))
    } finally {
      setLoading(false)
    }
  }, [runId, router])

  useEffect(() => {
    if (!runId || sessionPending) return
    if (!session?.user) {
      router.push('/masuk')
      return
    }

    const initialFetch = window.setTimeout(() => void fetchRunDetail(), 0)
    return () => window.clearTimeout(initialFetch)
  }, [runId, session?.user, sessionPending, router, fetchRunDetail])

  useEffect(() => {
    if (run?.status !== 'planning') return
    const timer = window.setInterval(() => void fetchRunDetail(), 1200)
    return () => window.clearInterval(timer)
  }, [run?.status, fetchRunDetail])

  // Menghapus satu langkah yang opsional
  const handleRemoveStep = async (stepId: string) => {
    if (!run) return
    try {
      const remainingSteps = run.steps
        .filter((s) => s.id !== stepId)
        .map((s) => s.id)

      const res = await fetch(`/api/v1/workflow-runs/${runId}/plan`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ remove_step_ids: [stepId], step_order: remainingSteps }),
      })

      if (res.ok) {
        void fetchRunDetail()
      } else {
        const result = await res.json().catch(() => null)
        setError(result?.error?.message || 'Langkah tersebut masih dibutuhkan oleh langkah lain.')
      }
    } catch (err) {
      console.error(err)
    }
  }

  // Setujui dan jalankan alur kerja
  const handleApprove = async () => {
    if (run?.status !== 'awaiting_plan_approval') return
    setIsApproving(true)
    setError(null)
    try {
      const res = await fetch(`/api/v1/workflow-runs/${runId}/approve`, {
        method: 'POST',
      })
      if (!res.ok) {
        const errJson = await res.json()
        throw new Error(errJson.error?.message || 'Gagal menyetujui rencana.')
      }
      // Alihkan ke layar pemantauan SSE
      router.push(`/ruang-kerja/berjalan/${runId}`)
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal menyetujui rencana alur kerja.'))
      setIsApproving(false)
    }
  }

  // Batalkan alur kerja
  const handleCancel = async () => {
    setIsCancelling(true)
    try {
      const response = await fetch(`/api/v1/workflow-runs/${runId}/cancel`, {
        method: 'POST',
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.error?.message || 'Gagal membatalkan alur kerja.')
      }
      router.push('/ruang-kerja')
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal membatalkan alur kerja.'))
      setIsCancelling(false)
    }
  }

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
        Menyiapkan rencana langkah alur kerja...
      </div>
    )
  }

  if (error || !run) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] text-center space-y-4">
        <AlertCircle className="w-8 h-8 text-[var(--bahaya)] mx-auto" />
        <h2 className="text-base font-semibold text-[var(--tinta)]">Kendala Memuat Rencana</h2>
        <p className="text-xs text-[var(--tinta-redup)]">{error || 'Rencana alur kerja tidak ditemukan.'}</p>
        <Link href="/ruang-kerja">
          <Button variant="default" size="sm">
            Kembali ke Ruang Kerja
          </Button>
        </Link>
      </div>
    )
  }

  const estimatedMinutes = Math.max(1, Math.round(run.summary.estimated_seconds / 60))

  return (
    <div data-ai-entity="review-plan-page" className="max-w-3xl mx-auto space-y-6">
      {/* Header Halaman */}
      <div className="flex items-center justify-between pb-3 border-b border-[var(--garis)]">
        <Link
          href="/ruang-kerja"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--tinta-redup)] hover:text-[var(--biru-tinta)] font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Konfigurasi
        </Link>
      </div>

      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight">
          Tinjau Rencana Alur Kerja Anda
        </h1>
        <p className="text-xs sm:text-sm text-[var(--tinta-redup)]">
          Periksa dan sesuaikan langkah agen sebelum menyetujui eksekusi.
        </p>
      </div>

      {/* Ringkasan Sasaran & Materi */}
      <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-2">
        <span className="text-xs text-[var(--tinta-redup)] font-bold uppercase tracking-wider block">
          Tujuan Belajar
        </span>
        <p className="text-xs font-medium text-[var(--tinta)] leading-relaxed">
          {run.goal_text}
        </p>
        {run.materials.length > 0 && (
          <div className="pt-2 text-xs text-[var(--tinta-redup)]">
            Berkas sumber:{' '}
            <strong className="text-[var(--tinta)] font-semibold">
              {run.materials.map((m) => m.title).join(', ')}
            </strong>
          </div>
        )}
      </div>

      {/* Pola P-13: Stepper Rencana Bergaris Putus-putus (DraftFrame) */}
      {run.status === 'planning' ? (
        <div role="status" className="p-6 text-center bg-[var(--halaman)] border border-dashed border-[var(--garis)] rounded-[var(--r-panel)] text-sm text-[var(--tinta-redup)]">
          <Loader2 className="w-5 h-5 mx-auto mb-2 animate-spin text-[var(--tosca)]" />
          Agen sedang menyusun langkah rencana. Halaman ini akan diperbarui otomatis.
        </div>
      ) : (
        <PlanStepper
          steps={run.steps}
          isDraft={run.status === 'awaiting_plan_approval'}
          onRemoveStep={handleRemoveStep}
          disabled={isApproving || run.status !== 'awaiting_plan_approval'}
        />
      )}

      {/* Ringkasan Estimasi Langkah & Tombol Gerbang */}
      <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-xs text-[var(--tinta-redup)] flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--tosca)]" />
          <span>
            Ringkasan: <strong className="text-[var(--tinta)]">{run.summary.steps_total} langkah</strong> ·{' '}
            <strong className="text-[var(--tinta)]">{run.summary.agents_total} agen</strong> · ±
            <strong className="text-[var(--tinta)]">{estimatedMinutes} menit</strong>
          </span>
        </div>

        {/* Tombol Gerbang Keputusan Sesuai Wireframe §6.2 */}
        <div className="flex items-center gap-2 justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-ai-risk="destructive"
            onClick={handleCancel}
            disabled={isApproving || isCancelling}
            className="text-[var(--bahaya)] hover:text-[var(--bahaya)]"
          >
            {isCancelling ? 'Membatalkan...' : 'Batalkan'}
          </Button>

          <Button type="button" variant="outline" size="sm" onClick={() => router.back()} disabled={isApproving}>
            Kembali
          </Button>

          {run.status === 'awaiting_plan_approval' && <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleApprove}
            disabled={isApproving}
            className="shadow-sm"
          >
            {isApproving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                Menjalankan...
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 mr-1.5" />
                Setujui & Jalankan
              </>
            )}
          </Button>}
        </div>
      </div>
    </div>
  )
}

export default function TinjauRencanaPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan tinjauan rencana...
        </div>
      }
    >
      <TinjauRencanaContent />
    </Suspense>
  )
}
