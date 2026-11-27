'use client'

import React, { useState, useEffect, useRef, Suspense, useCallback } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  Pause,
  Play,
  XCircle,
  ArrowRight,
  Sparkles,
  AlertCircle,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { RunTimeline, WorkflowEventItem } from '@/src/ui/domain/RunTimeline'
import { Button } from '@/src/ui/primitives/Button'
import { getErrorMessage } from '@/lib/errors'

interface RunStatusData {
  id: string
  title: string
  status: string
  progress_pct: number
  steps: Array<{
    id: string
    position: number
    title: string
    agent: { name: string }
    status: string
  }>
}

function AlurBerjalanContent() {
  const params = useParams()
  const router = useRouter()
  const runId = params?.runId as string
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: `/ruang-kerja/berjalan/${runId}`,
    title: 'Alur Kerja AI Berjalan',
    entityType: 'workflow',
    entityId: runId,
  })

  const [runData, setRunData] = useState<RunStatusData | null>(null)
  const [events, setEvents] = useState<WorkflowEventItem[]>([])
  const [progressPct, setProgressPct] = useState(0)
  const [currentAgentName, setCurrentAgentName] = useState<string | null>(null)
  const [status, setStatus] = useState<string>('running')
  const [error, setError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const eventSourceRef = useRef<EventSource | null>(null)
  const pollTimerRef = useRef<number | null>(null)

  // 1. Muat data rincian run
  const fetchRunStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/workflow-runs/${runId}`)
      if (res.ok) {
        const json = await res.json()
        if (json.data) {
          setRunData(json.data)
          setStatus(json.data.status)
          setProgressPct(json.data.progress_pct || 0)
          if (json.data.status === 'failed') setError(json.data.failure?.message || 'Alur kerja gagal.')
          if (['completed', 'awaiting_review', 'failed', 'cancelled'].includes(json.data.status) && pollTimerRef.current) {
            window.clearInterval(pollTimerRef.current)
            pollTimerRef.current = null
          }

          // Jika selesai, arahkan ke halaman hasil
          if (json.data.status === 'completed' || json.data.status === 'awaiting_review') {
            router.push(`/ruang-kerja/hasil/${runId}`)
          }
        }
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Gagal memuat status alur kerja.'))
    }
  }, [runId, router])

  // 2. Hubungkan ke SSE stream
  useEffect(() => {
    if (!runId || sessionPending || !session?.user) return

    const initialFetch = window.setTimeout(() => void fetchRunStatus(), 0)

    // Buka koneksi EventSource
    const es = new EventSource(`/api/v1/workflow-runs/${runId}/events`)
    eventSourceRef.current = es

    es.onmessage = (e) => {
      try {
        const payload = JSON.parse(e.data)
        if (payload.type === 'ping') return

        const newEvent: WorkflowEventItem = {
          id: String(payload.id || Date.now()),
          type: payload.type,
          message: payload.message || 'Agen memproses tugas...',
          timestamp: payload.created_at || payload.createdAt || new Date().toISOString(),
          agent_id: payload.agent_id || payload.agentId,
        }

        setEvents((prev) => {
          if (prev.some((it) => it.id === newEvent.id)) return prev
          return [...prev, newEvent]
        })

        if (payload.data?.progress_pct !== undefined) {
          setProgressPct(payload.data.progress_pct)
        }

        const agentId = payload.agent_id || payload.agentId
        if (payload.agent_name || agentId) {
          setCurrentAgentName(payload.agent_name || agentId)
        }

        if (payload.type === 'run.completed' || payload.type === 'run.awaiting_review') {
          setStatus('completed')
          setProgressPct(100)
          es.close()
          setTimeout(() => {
            router.push(`/ruang-kerja/hasil/${runId}`)
          }, 1000)
        } else if (payload.type === 'run.failed') {
          setStatus('failed')
          setError(payload.message || 'Alur kerja mengalami kendala.')
          es.close()
        } else if (payload.type === 'run.cancelled') {
          setStatus('cancelled')
          es.close()
        }
      } catch (err) {
        console.error('SSE JSON parse error:', err)
      }
    }

    es.onerror = () => {
      // Fallback polling jika SSE tertutup atau terputus
      if (pollTimerRef.current !== null) return
      pollTimerRef.current = window.setInterval(() => {
        void fetchRunStatus()
      }, 3000)
    }

    es.onopen = () => {
      if (pollTimerRef.current !== null) {
        window.clearInterval(pollTimerRef.current)
        pollTimerRef.current = null
      }
    }

    return () => {
      window.clearTimeout(initialFetch)
      es.close()
      if (pollTimerRef.current !== null) window.clearInterval(pollTimerRef.current)
      pollTimerRef.current = null
    }
  }, [runId, session?.user, sessionPending, fetchRunStatus, router])

  // Aksi Kontrol
  const handlePause = async () => {
    setActionLoading(true)
    try {
      const response = await fetch(`/api/v1/workflow-runs/${runId}/pause`, { method: 'POST' })
      if (!response.ok) throw new Error('Alur kerja tidak dapat dijeda.')
      setStatus('paused')
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Alur kerja tidak dapat dijeda.'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleResume = async () => {
    setActionLoading(true)
    try {
      const response = await fetch(`/api/v1/workflow-runs/${runId}/resume`, { method: 'POST' })
      if (!response.ok) throw new Error('Alur kerja tidak dapat dilanjutkan.')
      setStatus('running')
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Alur kerja tidak dapat dilanjutkan.'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleCancel = async () => {
    setActionLoading(true)
    try {
      const response = await fetch(`/api/v1/workflow-runs/${runId}/cancel`, { method: 'POST' })
      if (!response.ok) throw new Error('Alur kerja tidak dapat dihentikan.')
      setStatus('cancelled')
      router.push('/ruang-kerja')
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Alur kerja tidak dapat dihentikan.'))
    } finally {
      setActionLoading(false)
    }
  }

  const handleRetry = async () => {
    setActionLoading(true)
    setError(null)
    try {
      const response = await fetch(`/api/v1/workflow-runs/${runId}/retry`, { method: 'POST' })
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        throw new Error(result?.error?.message || 'Alur kerja tidak dapat dicoba ulang.')
      }
      window.location.reload()
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Alur kerja tidak dapat dicoba ulang.'))
    } finally {
      setActionLoading(false)
    }
  }

  const isCompleted = status === 'completed' || status === 'awaiting_review'
  const isPaused = status === 'paused'
  const isFailed = status === 'failed'

  return (
    <div data-ai-entity="running-workflow-page" className="max-w-3xl mx-auto space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--tosca)]" />
            Alur Kerja Sedang Berjalan
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            {runData?.title || 'Memproses materi belajar...'}
          </p>
        </div>

        {/* Tombol Kontrol Eksekusi */}
        <div className="flex items-center gap-2">
          {isPaused ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={actionLoading}
              onClick={handleResume}
            >
              <Play className="w-3.5 h-3.5 mr-1 text-[var(--tosca)]" />
              Lanjutkan
            </Button>
          ) : isFailed ? (
            <Button type="button" variant="default" size="sm" disabled={actionLoading} onClick={handleRetry}>
              <Play className="w-3.5 h-3.5 mr-1" /> Coba Lagi
            </Button>
          ) : !isCompleted && status !== 'cancelled' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={actionLoading}
              onClick={handlePause}
            >
              <Pause className="w-3.5 h-3.5 mr-1" />
              Jeda
            </Button>
          ) : null}

          {!isCompleted && !isFailed && status !== 'cancelled' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-ai-risk="destructive"
              disabled={actionLoading}
              onClick={handleCancel}
              className="text-[var(--bahaya)] hover:text-[var(--bahaya)]"
            >
              <XCircle className="w-3.5 h-3.5 mr-1" />
              Hentikan
            </Button>
          )}

          {isCompleted && (
            <Link href={`/ruang-kerja/hasil/${runId}`}>
              <Button variant="default" size="sm">
                Lihat Hasil Lengkap <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-[var(--r-kontrol)] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Kartu Bilah Kemajuan Nyata */}
      <div className="p-5 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--tinta)]">
            {isCompleted
              ? 'Seluruh agen telah menyelesaikan tugas!'
              : isPaused
              ? 'Alur kerja sedang dijeda sementara.'
              : currentAgentName
              ? `Sedang aktif: ${currentAgentName}`
              : 'Menjalankan orkestrator agen...'}
          </span>
          <span className="font-bold text-[var(--biru-tinta)] tabular-nums">
            {progressPct}%
          </span>
        </div>

        {/* Progress bar */}
        <div className="w-full h-2.5 bg-[var(--kertas)] rounded-full overflow-hidden border border-[var(--garis)]">
          <div
            className="h-full bg-[var(--tosca)] transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Garis Waktu Eksekusi Agen Berjalan (RunTimeline) */}
      <RunTimeline
        events={events}
        currentAgentName={currentAgentName}
        isRunning={!isCompleted && !isPaused && !isFailed}
      />
    </div>
  )
}

export default function AlurBerjalanPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menghubungkan ke pemantau aktivitas alur kerja...
        </div>
      }
    >
      <AlurBerjalanContent />
    </Suspense>
  )
}
