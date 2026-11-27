'use client'

import React from 'react'

interface ScopeRefusalProps {
  text?: string
  suggestionChips?: string[]
  onSelectChip?: (text: string) => void
}

export function ScopeRefusal({
  text = 'Maaf, saya adalah asisten belajar AI khusus untuk membantu Anda dalam kegiatan perkuliahan, pemahaman materi, persiapan kuis, dan jadwal belajar di AI Study Partner. Saya tidak dapat membantu pertanyaan atau permintaan di luar ruang lingkup perkuliahan Anda.',
  suggestionChips = [
    'Jelaskan materi pertemuan terbaru',
    'Buat kuis latihan dari materi saya',
    'Jadwalkan sesi belajar minggu ini',
  ],
  onSelectChip,
}: ScopeRefusalProps) {
  return (
    <div
      role="region"
      aria-label="Pemberitahuan Ruang Lingkup Asisten"
      className="my-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-xs shadow-sm space-y-3 animate-in fade-in"
    >
      <div className="flex items-start gap-2.5">
        <div className="p-1.5 rounded-lg bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <div className="flex-1 leading-relaxed">
          <p className="font-medium text-slate-700 dark:text-slate-200">{text}</p>
        </div>
      </div>

      {suggestionChips && suggestionChips.length > 0 && (
        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-1.5">
            Pertanyaan yang didukung:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {suggestionChips.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectChip?.(chip)}
                className="px-2.5 py-1 rounded-full text-xs font-medium bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 border border-slate-200 dark:border-slate-600 hover:bg-indigo-50 dark:hover:bg-slate-600 transition shadow-xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

