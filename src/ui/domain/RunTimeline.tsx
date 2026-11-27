'use client'

import React from 'react'
import { CheckCircle2, Clock, Sparkles } from 'lucide-react'

export interface WorkflowEventItem {
  id: string
  type: string
  message: string
  timestamp: string
  agent_id?: string | null
}

interface RunTimelineProps {
  events: WorkflowEventItem[]
  currentAgentName?: string | null
  isRunning?: boolean
}

export function RunTimeline({
  events,
  currentAgentName,
  isRunning = true,
}: RunTimelineProps) {
  return (
    <div
      data-ai-entity="run-timeline"
      className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] space-y-4"
    >
      <div className="flex items-center justify-between pb-2 border-b border-[var(--garis)]">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--tosca)]" />
          <h2 className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
            Aktivitas Alur Kerja Berjalan
          </h2>
        </div>
        {isRunning && (
          <div className="flex items-center gap-2 text-xs text-[var(--tosca)] font-medium">
            <span className="w-2 h-2 rounded-full bg-[var(--tosca)] animate-pulse" />
            <span>{currentAgentName ? `${currentAgentName} sedang aktif...` : 'Eksekusi berjalan...'}</span>
          </div>
        )}
      </div>

      <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-[var(--garis)]">
        {events.map((evt, idx) => {
          const isLatest = idx === events.length - 1
          const timeStr = new Date(evt.timestamp).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })

          return (
            <div key={evt.id || idx} className="relative group">
              {/* Titik Indikator Garis Waktu */}
              <div
                className={`absolute -left-6 top-1 w-4 h-4 rounded-full flex items-center justify-center transition-all ${
                  isLatest && isRunning
                    ? 'bg-[var(--tosca)] ring-4 ring-[var(--tosca)]/20'
                    : 'bg-[var(--halaman)] border-2 border-[var(--biru-tinta)]'
                }`}
              >
                {isLatest && isRunning ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                ) : (
                  <CheckCircle2 className="w-3 h-3 text-[var(--biru-tinta)]" />
                )}
              </div>

              {/* Konten Log */}
              <div className="flex items-start justify-between gap-3 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <p
                    className={`leading-relaxed ${
                      isLatest && isRunning
                        ? 'font-bold text-[var(--tinta)]'
                        : 'text-[var(--tinta-redup)]'
                    }`}
                  >
                    {evt.message}
                  </p>
                </div>
                <span className="text-xs text-[var(--tinta-redup)] tabular-nums shrink-0 pt-0.5">
                  {timeStr}
                </span>
              </div>
            </div>
          )
        })}

        {events.length === 0 && (
          <div className="text-xs text-[var(--tinta-redup)] py-4 text-center">
            Menunggu sinyal eksekusi agen pertama...
          </div>
        )}
      </div>
    </div>
  )
}
