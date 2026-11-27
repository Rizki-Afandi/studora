'use client'

import React, { useEffect, useState } from 'react'

interface ProgressCardProps {
  runId: string
  initialProgress?: number
  initialStatus?: string
  initialMessage?: string
}

export function ProgressCard({
  runId,
  initialProgress = 0,
  initialStatus = 'running',
  initialMessage = 'Memulai proses agen AI...',
}: ProgressCardProps) {
  const [progress, setProgress] = useState(initialProgress)
  const [status, setStatus] = useState(initialStatus)
  const [currentMessage, setCurrentMessage] = useState(initialMessage)

  useEffect(() => {
    if (status === 'completed' || status === 'failed' || status === 'cancelled') {
      return
    }

    const eventSource = new EventSource(`/api/v1/workflow-runs/${runId}/events`)

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'step.completed' || data.type === 'progress') {
          if (typeof data.progress_pct === 'number') {
            setProgress(data.progress_pct)
          }
          if (data.message) {
            setCurrentMessage(data.message)
          }
        } else if (data.type === 'run.completed') {
          setProgress(100)
          setStatus('completed')
          setCurrentMessage('Alur kerja telah selesai dijalankan.')
          eventSource.close()
        } else if (data.type === 'run.failed') {
          setStatus('failed')
          setCurrentMessage(data.message || 'Alur kerja terhenti karena kendala.')
          eventSource.close()
        }
      } catch {
        // Abaikan parse error SSE
      }
    }

    eventSource.onerror = () => {
      // Menghindari reconnect tak hingga jika run sudah selesai
      eventSource.close()
    }

    return () => {
      eventSource.close()
    }
  }, [runId, status])

  const isCompleted = status === 'completed'
  const isFailed = status === 'failed'

  return (
    <div
      className="mt-3 p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm text-slate-800 dark:text-slate-200"
      data-testid="progress-card"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {!isCompleted && !isFailed && (
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-ping" />
          )}
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {isCompleted ? 'Selesai' : isFailed ? 'Gagal' : 'Sedang Diproses'}
          </span>
        </div>
        <span className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400">
          {progress}%
        </span>
      </div>

      <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-2">
        <div
          className={`h-full transition-all duration-300 rounded-full ${
            isCompleted
              ? 'bg-emerald-500'
              : isFailed
              ? 'bg-rose-500'
              : 'bg-indigo-600'
          }`}
          style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
        />
      </div>

      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
        {currentMessage}
      </div>
    </div>
  )
}

