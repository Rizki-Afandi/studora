'use client'

import React, { useState } from 'react'

export interface ReviewFlagItem {
  id: string
  severity: string
  target_type: string
  issue: string
  suggested_fix?: string | null
}

interface FlagCardProps {
  runId?: string
  flags?: ReviewFlagItem[]
  onResolved?: (flagId: string) => void
}

export function FlagCard({ flags = [], onResolved }: FlagCardProps) {
  const [resolvedIds, setResolvedIds] = useState<Set<string>>(new Set())
  const [loadingId, setLoadingId] = useState<string | null>(null)

  const handleResolve = async (flagId: string, action: 'accept' | 'dismiss') => {
    if (loadingId) return
    setLoadingId(flagId)

    try {
      const res = await fetch(`/api/v1/review-flags/${flagId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })

      if (res.ok) {
        setResolvedIds((prev) => new Set(prev).add(flagId))
        onResolved?.(flagId)
      }
    } catch {
      // Abaikan error jaringan lokal
    } finally {
      setLoadingId(null)
    }
  }

  const activeFlags = flags.filter((f) => !resolvedIds.has(f.id))

  if (activeFlags.length === 0) {
    return null
  }

  return (
    <div
      className="mt-3 p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-amber-200 dark:border-amber-900/60 shadow-sm text-slate-800 dark:text-slate-200"
      data-testid="flag-card"
    >
      <div className="flex items-center gap-2 mb-2">
        <svg className="w-4 h-4 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <h4 className="text-xs font-semibold text-amber-950 dark:text-amber-200">
          Tinjauan Kualitas Agen ({activeFlags.length})
        </h4>
      </div>

      <div className="space-y-2">
        {activeFlags.map((flag) => (
          <div
            key={flag.id}
            className="p-2.5 rounded-lg bg-amber-50/50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/50 text-xs"
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300">
                {flag.severity}
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {flag.issue}
              </span>
            </div>

            {flag.suggested_fix && (
              <p className="text-xs text-slate-600 dark:text-slate-400 mb-2 italic">
                Saran: {flag.suggested_fix}
              </p>
            )}

            <div className="flex items-center gap-2 justify-end">
              <button
                onClick={() => handleResolve(flag.id, 'dismiss')}
                disabled={loadingId === flag.id}
                className="px-2 py-1 rounded text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
              >
                Abaikan
              </button>
              <button
                onClick={() => handleResolve(flag.id, 'accept')}
                disabled={loadingId === flag.id}
                className="px-2.5 py-1 rounded text-xs font-medium bg-amber-600 hover:bg-amber-700 disabled:bg-amber-400 text-white transition-colors"
              >
                {loadingId === flag.id ? 'Memproses...' : 'Terima Saran'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

