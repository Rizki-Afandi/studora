'use client'

import React, { useEffect, useState } from 'react'

export interface WorkflowPlanStep {
  id: string
  position: number
  agentId: string
  title: string
  description?: string | null
  isRemovable?: boolean
}

interface PlanCardProps {
  runId: string
  title?: string
  steps?: WorkflowPlanStep[]
  initialApproved?: boolean
  planning?: boolean
  onPlanApproved?: (runId: string) => void
}

export function PlanCard({
  runId,
  title = 'Rencana Alur Kerja AI',
  steps = [],
  initialApproved = false,
  planning = false,
  onPlanApproved,
}: PlanCardProps) {
  const [approved, setApproved] = useState(initialApproved)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentPlanning, setCurrentPlanning] = useState(planning)
  const [currentSteps, setCurrentSteps] = useState(steps)
  const [planError, setPlanError] = useState<string | null>(null)

  useEffect(() => {
    if (!currentPlanning) return
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/v1/workflow-runs/${runId}`)
        if (!response.ok) return
        const payload = await response.json()
        const run = payload.data
        if (Array.isArray(run?.steps)) setCurrentSteps(run.steps.map((step: Record<string, unknown>) => ({
          id: String(step.id),
          position: Number(step.position),
          agentId: String((step.agent as Record<string, unknown> | undefined)?.id || ''),
          title: String(step.title || ''),
          description: typeof step.description === 'string' ? step.description : null,
          isRemovable: Boolean(step.is_removable),
        })))
        if (run?.status === 'planning') return
        if (run?.status === 'failed' || run?.status === 'cancelled') {
          setPlanError(run.failure?.message || 'Rencana alur kerja gagal disusun.')
          setCurrentPlanning(false)
          return
        }
        if (run?.status === 'queued' || run?.status === 'running' || run?.status === 'completed' || run?.status === 'awaiting_review') {
          setApproved(true)
        }
        if (run?.status) setCurrentPlanning(false)
      } catch {
        // Poll berikutnya akan mencoba kembali.
      }
    }, 2000)
    return () => window.clearInterval(timer)
  }, [currentPlanning, runId])

  const handleApprove = async () => {
    if (approved || loading) return
    setLoading(true)
    setError(null)

    try {
      const res = await fetch(`/api/v1/workflow-runs/${runId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error?.message || 'Gagal menyetujui rencana alur kerja.')
      }

      setApproved(true)
      onPlanApproved?.(runId)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kegagalan.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="mt-3 p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-indigo-100 dark:border-indigo-900/60 shadow-sm text-slate-800 dark:text-slate-200"
      data-testid="plan-card"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
          <h4 className="text-xs font-semibold text-indigo-950 dark:text-indigo-200">
            {title}
          </h4>
        </div>
        {currentPlanning ? (
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            Menyusun Rencana
          </span>
        ) : approved ? (
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            Disetujui
          </span>
        ) : (
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            Menunggu Persetujuan
          </span>
        )}
      </div>

      {currentSteps.length > 0 && (
        <div className="space-y-1.5 my-2.5">
          {currentSteps.map((s, idx) => (
            <div
              key={s.id || idx}
              className="flex items-start gap-2 text-xs py-1 px-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
            >
              <span className="text-slate-400 font-mono text-xs mt-0.5">{idx + 1}.</span>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-slate-700 dark:text-slate-300 truncate">
                  {s.title}
                </div>
                {s.description && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {s.description}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {(error || planError) && (
        <div className="text-xs text-rose-600 dark:text-rose-400 mb-2">
          {error || planError}
        </div>
      )}

      {!approved && !currentPlanning && !planError && (
        <button
          onClick={handleApprove}
          disabled={loading}
          className="w-full mt-1 py-1.5 px-3 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white transition-colors flex items-center justify-center gap-1.5 shadow-sm"
        >
          {loading ? (
            <>
              <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Memproses...</span>
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              <span>Setujui & Jalankan Alur Kerja</span>
            </>
          )}
        </button>
      )}
    </div>
  )
}

