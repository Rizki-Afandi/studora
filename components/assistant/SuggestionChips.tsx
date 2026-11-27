'use client'

import React from 'react'

interface SuggestionChipsProps {
  chips: string[]
  onSelectChip?: (text: string) => void
}

export function SuggestionChips({ chips, onSelectChip }: SuggestionChipsProps) {
  if (!chips || chips.length === 0) return null

  return (
    <div className="flex flex-wrap gap-1.5 mt-2" data-testid="suggestion-chips">
      {chips.map((chip, idx) => (
        <button
          key={idx}
          onClick={() => onSelectChip?.(chip)}
          className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-400 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer text-left"
        >
          {chip}
        </button>
      ))}
    </div>
  )
}

