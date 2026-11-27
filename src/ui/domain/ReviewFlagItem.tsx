'use client'

import React from 'react'
import { Check, ShieldAlert } from 'lucide-react'
import { MarginNote } from './MarginNote'
import { Button } from '../primitives/Button'

export interface ReviewFlag {
  id: string
  code: string
  message: string
  artifact_id?: string | null
  target_type?: string | null
  target_id?: string | null
}

interface ReviewFlagItemProps {
  flag: ReviewFlag
  onResolve?: (flagId: string) => void
  disabled?: boolean
}

export function ReviewFlagItem({
  flag,
  onResolve,
  disabled = false,
}: ReviewFlagItemProps) {
  return (
    <MarginNote className="my-2">
      <div className="flex items-start justify-between gap-3 text-xs">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 font-bold text-[var(--tosca)]">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>Catatan Tinjauan Kualitas: {flag.code}</span>
          </div>
          <p className="text-[var(--tinta)] leading-relaxed">{flag.message}</p>
        </div>

        {onResolve && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onResolve(flag.id)}
            className="h-7 px-2 shrink-0 text-xs text-[var(--tosca)] hover:bg-[var(--tosca)]/10 font-bold"
          >
            <Check className="w-3.5 h-3.5 mr-1" />
            Terima & Selesaikan
          </Button>
        )}
      </div>
    </MarginNote>
  )
}
