'use client'

import React from 'react'
import { Check, Loader2, AlertCircle } from 'lucide-react'

export type UploadStage = 'uploading' | 'queued' | 'extracting' | 'chunking' | 'indexing' | 'ready' | 'failed'

interface ProgressLineProps {
  currentStage: UploadStage
  errorMessage?: string | null
  className?: string
}

export function ProgressLine({
  currentStage,
  errorMessage,
  className = '',
}: ProgressLineProps) {
  const stages: { key: UploadStage; label: string; desc: string }[] = [
    { key: 'uploading', label: 'Mengunggah', desc: 'Mengirim berkas ke penyimpanan' },
    { key: 'queued', label: 'Antrean', desc: 'Menunggu pemrosesan berkas' },
    { key: 'extracting', label: 'Mengekstrak', desc: 'Membaca teks berkas' },
    { key: 'chunking', label: 'Memecah', desc: 'Segmentasi konsep materi' },
    { key: 'indexing', label: 'Mengindeks', desc: 'Pengindeksan pencarian' },
  ]

  const getStageStatus = (stageKey: UploadStage) => {
    if (currentStage === 'failed') return 'failed'
    if (currentStage === 'ready') return 'completed'

    const order: UploadStage[] = ['uploading', 'queued', 'extracting', 'chunking', 'indexing', 'ready']
    const currentIndex = order.indexOf(currentStage)
    const stageIndex = order.indexOf(stageKey)

    if (stageIndex < currentIndex) return 'completed'
    if (stageIndex === currentIndex) return 'active'
    return 'pending'
  }

  return (
    <div
      data-ai-entity="progress-line"
      className={`p-3 bg-[var(--kertas)] border border-[var(--garis)] rounded-[var(--r-kontrol)] ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        {stages.map((stage, idx) => {
          const status = getStageStatus(stage.key)

          return (
            <React.Fragment key={stage.key}>
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold transition-all ${
                    status === 'completed'
                      ? 'bg-[var(--biru-tinta)] text-white'
                      : status === 'active'
                      ? 'bg-[var(--tosca)] text-white ring-2 ring-[var(--tosca)]/30'
                      : status === 'failed'
                      ? 'bg-[var(--bahaya)] text-white'
                      : 'bg-[var(--garis)] text-[var(--tinta-redup)]'
                  }`}
                >
                  {status === 'completed' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : status === 'active' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : status === 'failed' ? (
                    <AlertCircle className="w-3.5 h-3.5" />
                  ) : (
                    <span className="text-xs tabular-nums">{idx + 1}</span>
                  )}
                </div>

                <div className="flex flex-col min-w-0">
                  <span
                    className={`text-xs font-semibold truncate ${
                      status === 'active'
                        ? 'text-[var(--tosca)]'
                        : status === 'completed'
                        ? 'text-[var(--tinta)]'
                        : 'text-[var(--tinta-redup)]'
                    }`}
                  >
                    {stage.label}
                  </span>
                  <span className="text-xs text-[var(--tinta-redup)] truncate hidden sm:inline">
                    {stage.desc}
                  </span>
                </div>
              </div>

              {idx < stages.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-1 rounded transition-colors ${
                    status === 'completed' ? 'bg-[var(--biru-tinta)]' : 'bg-[var(--garis)]'
                  }`}
                />
              )}
            </React.Fragment>
          )
        })}
      </div>

      {currentStage === 'failed' && errorMessage && (
        <div className="mt-2 text-xs text-[var(--bahaya)] font-medium">
          {errorMessage}
        </div>
      )}
    </div>
  )
}
