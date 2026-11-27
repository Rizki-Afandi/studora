'use client'

import React from 'react'
import { Check, X } from 'lucide-react'

export interface QuestionResultItem {
  questionNumber: number
  isCorrect: boolean
  label?: string
}

interface DotMatrixProps {
  results: QuestionResultItem[]
  onSelectQuestion?: (questionNumber: number) => void
  className?: string
}

export function DotMatrix({
  results,
  onSelectQuestion,
  className = '',
}: DotMatrixProps) {
  return (
    <div
      data-ai-entity="dot-matrix"
      className={`p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] space-y-3 ${className}`}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-[var(--tinta)] uppercase tracking-wider">
          Matriks Hasil per Soal
        </h3>
        <span className="text-xs text-[var(--tinta-redup)] font-medium tabular-nums">
          {results.filter((r) => r.isCorrect).length} dari {results.length} Benar
        </span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {results.map((res) => (
          <button
            key={res.questionNumber}
            type="button"
            onClick={() => onSelectQuestion?.(res.questionNumber)}
            className={`w-7 h-7 flex items-center justify-center text-xs font-bold transition-all cursor-pointer ${
              res.isCorrect
                ? 'rounded-full bg-[var(--tosca)] text-white ring-2 ring-[var(--tosca)]/20'
                : 'rounded-[2px] bg-[var(--kertas)] border-2 border-[var(--garis)] text-[var(--tinta-redup)]'
            }`}
            title={`Soal ${res.questionNumber}: ${res.isCorrect ? 'Benar' : 'Perlu Dipelajari Lagi'}`}
          >
            {res.isCorrect ? (
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            ) : (
              <X className="w-3.5 h-3.5 stroke-[2.5]" />
            )}
          </button>
        ))}
      </div>

      {/* Legenda Aksesibel (Bentuk Berbeda + Warna) */}
      <div className="pt-2 border-t border-[var(--garis)] flex items-center gap-4 text-xs text-[var(--tinta-redup)]">
        <div className="flex items-center gap-1.5">
          <span className="w-4 h-4 rounded-full bg-[var(--tosca)] text-white flex items-center justify-center">
            <Check className="w-2.5 h-2.5 stroke-[3]" />
          </span>
          <span>Benar (Lingkaran)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-4 h-4 rounded-[2px] bg-[var(--kertas)] border border-[var(--garis)] text-[var(--tinta-redup)] flex items-center justify-center">
            <X className="w-2.5 h-2.5 stroke-[3]" />
          </span>
          <span>Perlu Latihan (Kotak)</span>
        </div>
      </div>
    </div>
  )
}
