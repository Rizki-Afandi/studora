'use client'

/**
 * Komponen Visual UI Bridge (§11)
 * - Menampilkan cincin sorot (highlight ring) pada elemen yang sedang disentuh asisten
 * - Menampilkan bilah kendali aksi (UiActionBar) dengan status dan tombol "Hentikan (Esc)"
 * - Menyediakan modal izin aksi destruktif yang HANYA dapat dijawab oleh klik manual pengguna
 * - Seluruh elemen overlay diberi atribut data-ai-hide="true" agar tidak masuk ke snapshot
 */

import React, { useState, useEffect, useCallback } from 'react'
import { bridgeExecutor, DestructiveConfirmationRequest } from './executor'

export function BridgeOverlay() {
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null)
  const [actionSummary, setActionSummary] = useState<string | null>(null)
  const [actionCount, setActionCount] = useState(0)
  const [isBusy, setIsBusy] = useState(false)
  const [confirmationRequest, setConfirmationRequest] = useState<DestructiveConfirmationRequest | null>(null)

  // Tangani callback highlight dari executor
  useEffect(() => {
    bridgeExecutor.setHighlightCallback((target, summary) => {
      if (!target) {
        setHighlightRect(null)
        setActionSummary(null)
        setIsBusy(false)
        return
      }

      try {
        const rect = target.getBoundingClientRect()
        setHighlightRect(rect)
        setActionSummary(summary || null)
        setActionCount(bridgeExecutor.getActionCount())
        setIsBusy(true)
      } catch {
        setHighlightRect(null)
      }
    })

    bridgeExecutor.setConfirmCallback((req) => {
      return new Promise<boolean>((resolve) => {
        setConfirmationRequest({
          ...req,
          resolve: (approved: boolean) => {
            setConfirmationRequest(null)
            resolve(approved)
          },
        })
      })
    })

    return () => {
      bridgeExecutor.setHighlightCallback(null)
      bridgeExecutor.setConfirmCallback(null)
    }
  }, [])

  // Tombol pintasan darurat keyboard Esc untuk menghentikan aksi AI
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      bridgeExecutor.abort('Interupsi pengguna via tombol Escape.')
      setIsBusy(false)
      setHighlightRect(null)
      if (confirmationRequest) {
        confirmationRequest.resolve(false)
      }
    }
  }, [confirmationRequest])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [handleKeyDown])

  if (!isBusy && !confirmationRequest) {
    return null
  }

  return (
    <div
      data-ai-hide="true"
      className="pointer-events-none fixed inset-0 z-[99999] overflow-hidden"
      aria-live="polite"
    >
      {/* Cincin Sorot Elemen */}
      {highlightRect && (
        <div
          className="absolute border-2 border-indigo-500 bg-indigo-500/10 rounded-md transition-all duration-150 ease-out shadow-[0_0_15px_rgba(99,102,241,0.5)] ring-4 ring-indigo-400/20"
          style={{
            top: `${highlightRect.top + window.scrollY}px`,
            left: `${highlightRect.left + window.scrollX}px`,
            width: `${highlightRect.width}px`,
            height: `${highlightRect.height}px`,
          }}
        />
      )}

      {/* Bilah Aksi UI (UiActionBar) */}
      {isBusy && (
        <div className="pointer-events-auto fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-slate-900/95 text-white px-5 py-3 rounded-full shadow-2xl border border-slate-700/80 backdrop-blur animate-in fade-in slide-in-from-bottom-4">
          <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
              Aksi {actionCount} / 25
            </span>
          </div>

          <div className="h-4 w-px bg-slate-700" />

          <span className="text-sm text-slate-200 max-w-xs truncate font-medium">
            {actionSummary || 'Asisten sedang memanipulasi antarmuka...'}
          </span>

          <button
            type="button"
            data-ai-risk="protected"
            onClick={() => bridgeExecutor.abort()}
            className="ml-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-600/90 hover:bg-rose-600 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-rose-400 focus:ring-offset-2 focus:ring-offset-slate-900"
            aria-label="Hentikan interaksi asisten AI"
          >
            <span>Hentikan</span>
            <kbd className="px-1.5 py-0.5 text-[10px] bg-rose-800/80 rounded font-mono">Esc</kbd>
          </button>
        </div>
      )}

      {/* Modal Izin Aksi Destruktif (Hanya Dapat Diklik Manual oleh Pengguna) */}
      {confirmationRequest && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="destructive-title"
          aria-describedby="destructive-desc"
          className="pointer-events-auto fixed inset-0 z-[100000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-rose-200 dark:border-rose-900/50 p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2 rounded-full bg-rose-100 dark:bg-rose-950/60">
                <svg
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2}
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                  />
                </svg>
              </div>
              <h2 id="destructive-title" className="text-lg font-bold text-slate-900 dark:text-white">
                Konfirmasi Aksi Destruktif
              </h2>
            </div>

            <p id="destructive-desc" className="text-sm text-slate-600 dark:text-slate-300">
              Asisten AI ingin melakukan aksi <strong className="text-rose-600 dark:text-rose-400">{confirmationRequest.actionName}</strong> pada elemen{' '}
              <strong className="text-slate-900 dark:text-white font-semibold">&ldquo;{confirmationRequest.targetName}&rdquo;</strong>.
              Apakah Anda mengizinkan aksi ini dilakukan?
            </p>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                data-ai-risk="protected"
                onClick={() => confirmationRequest.resolve(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                Batalkan (Tolak)
              </button>
              <button
                type="button"
                data-ai-risk="protected"
                onClick={() => confirmationRequest.resolve(true)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2"
              >
                Izinkan Aksi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

