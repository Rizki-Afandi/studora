'use client'

import React from 'react'
import { Trash2, Lock, Bot } from 'lucide-react'
import { DraftFrame } from './DraftFrame'
import { Button } from '../primitives/Button'

export interface PlanStepItem {
  id: string
  position: number
  agent: { id: string; name: string }
  title: string
  description?: string | null
  is_removable: boolean
  status: string
  output_summary?: string | null
}

interface PlanStepperProps {
  steps: PlanStepItem[]
  isDraft?: boolean
  onRemoveStep?: (id: string) => void
  disabled?: boolean
}

export function PlanStepper({
  steps,
  isDraft = true,
  onRemoveStep,
  disabled = false,
}: PlanStepperProps) {
  const content = (
    <div
      data-ai-entity="plan-stepper"
      className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] space-y-3"
    >
      <div className="flex items-center justify-between pb-2 border-b border-[var(--garis)]">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[var(--tosca)]" />
          <h2 className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
            Rencana Alur Kerja AI
          </h2>
        </div>
        <span className="text-xs text-[var(--tinta-redup)] font-medium">
          {steps.length} Langkah Terencana
        </span>
      </div>

      <ol className="divide-y divide-[var(--garis)]">
        {steps.map((step) => (
          <li
            key={step.id}
            data-ai-entity="step"
            data-ai-id={step.id}
            className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3 group"
          >
            <div className="flex items-start gap-3 min-w-0">
              {/* Nomor Langkah Tabular */}
              <div className="w-6 h-6 rounded-full bg-[var(--kertas)] text-[var(--tinta)] border border-[var(--garis)] flex items-center justify-center shrink-0 text-xs font-bold tabular-nums mt-0.5">
                {step.position}
              </div>

              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-[var(--biru-tinta)] px-1.5 py-0.2 rounded bg-[var(--kertas)]">
                    {step.agent.name}
                  </span>
                  <h3 className="text-sm font-semibold text-[var(--tinta)] truncate">
                    {step.title}
                  </h3>
                </div>
                {step.description && (
                  <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
                    {step.description}
                  </p>
                )}
              </div>
            </div>

            {/* Aksi Hapus atau Kunci */}
            <div className="shrink-0 pt-0.5">
              {step.is_removable ? (
                onRemoveStep && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    data-ai-risk="destructive"
                    disabled={disabled}
                    onClick={() => onRemoveStep(step.id)}
                    className="h-7 px-2 text-xs text-[var(--tinta-redup)] hover:text-[var(--bahaya)]"
                    title="Hapus langkah ini dari rencana"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" />
                    Hapus
                  </Button>
                )
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-[var(--tinta-redup)] px-2 py-0.5 rounded bg-[var(--kertas)] font-medium">
                  <Lock className="w-3 h-3 text-[var(--tosca)]" />
                  Wajib
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  )

  if (isDraft) {
    return (
      <DraftFrame label="Usulan Rencana" className="w-full">
        {content}
      </DraftFrame>
    )
  }

  return content
}
