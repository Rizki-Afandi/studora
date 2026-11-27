'use client'

import React, { useState } from 'react'

export interface WorkflowArtifactItem {
  id: string
  title: string
  type: string
  is_saved?: boolean
}

interface ResultsCardProps {
  runId: string
  title?: string
  status?: string
  openReviewCount?: number
  artifacts?: WorkflowArtifactItem[]
  onResultsSaved?: (runId: string) => void
}

const TYPE_LABELS: Record<string, string> = {
  document_summary: 'Ringkasan Materi',
  key_concepts: 'Konsep Kunci',
  practice_quiz: 'Kuis Latihan',
  study_plan: 'Rencana Belajar',
}

export function ResultsCard({
  runId,
  title = 'Hasil Alur Kerja AI',
  openReviewCount = 0,
  artifacts = [],
  onResultsSaved,
}: ResultsCardProps) {
  const [saved, setSaved] = useState(artifacts.every((a) => a.is_saved))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async () => {
    if (saved || saving) return
    setSaving(true)
    setError(null)

    try {
      const res = await fetch(`/api/v1/workflow-runs/${runId}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: openReviewCount > 0 }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error?.message || 'Gagal menyimpan hasil alur kerja.')
      }

      setSaved(true)
      onResultsSaved?.(runId)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kegagalan.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="mt-3 p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-emerald-100 dark:border-emerald-950/60 shadow-sm text-slate-800 dark:text-slate-200"
      data-testid="results-card"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h4 className="text-xs font-semibold text-emerald-950 dark:text-emerald-200">
            {title}
          </h4>
        </div>
        {saved ? (
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            Tersimpan di Pustaka
          </span>
        ) : (
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            Draf Siap Disimpan
          </span>
        )}
      </div>

      {artifacts.length > 0 && (
        <div className="space-y-1.5 my-2.5">
          {artifacts.map((art) => (
            <div
              key={art.id}
              className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                  {TYPE_LABELS[art.type] || art.type}
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {art.title}
                </span>
              </div>
              <a
                href={`/artifacts?id=${art.id}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline shrink-0 ml-2 font-medium"
              >
                Lihat
              </a>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="text-xs text-rose-600 dark:text-rose-400 mb-2">
          {error}
        </div>
      )}

      {!saved && (
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full mt-1 py-1.5 px-3 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white transition-colors flex items-center justify-center gap-1.5 shadow-sm"
        >
          {saving ? (
            <>
              <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Menyimpan ke Pustaka...</span>
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
              </svg>
              <span>Simpan ke Pustaka Saya</span>
            </>
          )}
        </button>
      )}
    </div>
  )
}

