'use client'

import React, { useEffect } from 'react'
import { Trash2 } from 'lucide-react'

interface DeleteConfirmDialogProps {
  title: string
  description: string
  confirmLabel?: string
  isDeleting?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function DeleteConfirmDialog({
  title,
  description,
  confirmLabel = 'Hapus',
  isDeleting = false,
  onCancel,
  onConfirm,
}: DeleteConfirmDialogProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isDeleting, onCancel])

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4" role="presentation">
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-description"
        onKeyDown={(event) => {
          if (event.key !== 'Tab') return
          const focusable = event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled])')
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
        }}
        className="w-full max-w-md space-y-4 rounded-[var(--r-panel)] border border-[var(--garis)] bg-[var(--halaman)] p-5 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bahaya)]/10 text-[var(--bahaya)]">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="delete-dialog-title" className="text-base font-semibold text-[var(--tinta)]">{title}</h2>
            <p id="delete-dialog-description" className="mt-1.5 text-sm leading-6 text-[var(--tinta-redup)]">{description}</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-[var(--garis)] pt-3">
          <button autoFocus type="button" onClick={onCancel} disabled={isDeleting} className="min-h-11 rounded-[var(--r-kontrol)] border border-[var(--garis)] px-4 text-sm font-medium text-[var(--tinta)] hover:bg-[var(--kertas)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)] disabled:opacity-50">Batal</button>
          <button type="button" onClick={onConfirm} disabled={isDeleting} data-ai-risk="destructive" className="min-h-11 rounded-[var(--r-kontrol)] bg-[var(--bahaya)] px-4 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bahaya)] disabled:opacity-50">{isDeleting ? 'Menghapus…' : confirmLabel}</button>
        </div>
      </section>
    </div>
  )
}
