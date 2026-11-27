'use client'

import React, { useState } from 'react'

export interface CitationItem {
  citeKey: string
  materialId: string
  title: string
  pageNumber?: number | null
  chunkIndex?: number | null
  snippet: string
}

interface CitationChipProps {
  citation: CitationItem
  index?: number
}

export function CitationChip({ citation, index }: CitationChipProps) {
  const [showTooltip, setShowTooltip] = useState(false)
  const displayLabel = index !== undefined ? `[${index + 1}]` : `[${citation.citeKey}]`

  return (
    <span
      className="relative inline-block my-0.5 mx-1"
      data-citations="true"
      data-cite-key={citation.citeKey}
    >
      <button
        type="button"
        onClick={() => setShowTooltip((prev) => !prev)}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        className="inline-flex min-h-8 items-center gap-1 px-2 py-0.5 rounded-[var(--r-kontrol)] text-xs font-medium bg-[var(--tosca)]/10 text-[var(--tosca)] border border-[var(--tosca)]/30 hover:bg-[var(--tosca)]/15 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]"
        aria-label={`Sitasi sumber dokumen: ${citation.title}`}
      >
        <span>{displayLabel}</span>
        <span className="max-w-[120px] truncate">{citation.title}</span>
        {citation.pageNumber && (
          <span className="text-xs text-[var(--tinta-redup)]">h.{citation.pageNumber}</span>
        )}
      </button>

      {showTooltip && (
        <div
          role="tooltip"
          className="absolute z-50 bottom-full mb-1 left-0 w-64 p-3 text-xs leading-5 rounded-[var(--r-panel)] shadow-lg bg-[var(--tinta)] text-[var(--halaman)] border border-[var(--garis)] pointer-events-none"
        >
          <div className="font-semibold text-[var(--stabilo-kuning)] mb-1 flex items-center justify-between">
            <span className="truncate">{citation.title}</span>
            {citation.pageNumber && <span>Hal. {citation.pageNumber}</span>}
          </div>
          <div className="text-xs text-[var(--halaman)] leading-relaxed italic line-clamp-3">
            &quot;{citation.snippet}&quot;
          </div>
        </div>
      )}
    </span>
  )
}

