'use client'

import React, { useState, useEffect } from 'react'
import { AlertCircle, Clock, Check, X, ShieldAlert } from 'lucide-react'
import { Button } from '@/src/ui/primitives/Button'

interface ConfirmCardProps {
  actionId: string
  toolName: string
  risk: string
  preview?: {
    summary?: string
    targetCount?: number
    items?: Array<{ id: string; label: string; details?: string }>
    expiresAt?: string
  }
  initialStatus?: string
  onResolved?: (status: 'executed' | 'rejected') => void
}

export function ConfirmCard({
  actionId,
  toolName,
  risk,
  preview,
  initialStatus = 'awaiting_confirmation',
  onResolved,
}: ConfirmCardProps) {
  const [status, setStatus] = useState(initialStatus)
  const [excludedIds, setExcludedIds] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState<string>('')

  const items = preview?.items || []

  // Hitung mundur waktu kedaluwarsa (10 menit)
  useEffect(() => {
    if (status !== 'awaiting_confirmation' || !preview?.expiresAt) return

    const updateTimer = () => {
      const expires = new Date(preview.expiresAt!).getTime()
      const now = Date.now()
      const diff = Math.max(0, Math.floor((expires - now) / 1000))

      if (diff <= 0) {
        setStatus('expired')
        setTimeLeft('00:00')
      } else {
        const mins = Math.floor(diff / 60)
        const secs = diff % 60
        setTimeLeft(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`)
      }
    }

    updateTimer()
    const timer = setInterval(updateTimer, 1000)
    return () => clearInterval(timer)
  }, [status, preview?.expiresAt])

  const toggleItemExclusion = (itemId: string) => {
    setExcludedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    )
  }

  const handleResolve = async (resolution: 'confirm' | 'reject') => {
    setIsLoading(true)
    setErrorMsg(null)
    try {
      const res = await fetch(`/api/v1/assistant/actions/${actionId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resolution,
          excluded_ids: excludedIds,
        }),
      })

      const json = await res.json()
      if (res.ok) {
        const nextStatus = json.action?.status || (resolution === 'confirm' ? 'executed' : 'rejected')
        setStatus(nextStatus)
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('data-entity-changed', { detail: { actionId, toolName, resolution } })
          )
        }
        onResolved?.(nextStatus)
      } else {
        setErrorMsg(json.error?.message || 'Gagal memproses persetujuan.')
      }
    } catch {
      setErrorMsg('Terjadi kesalahan koneksi.')
    } finally {
      setIsLoading(false)
    }
  }

  if (status === 'executed') {
    return (
      <div className="my-2 p-3 rounded-[var(--r-kontrol)] border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
        <span className="font-semibold">Tindakan telah disetujui dan berhasil dijalankan.</span>
      </div>
    )
  }

  if (status === 'rejected') {
    return (
      <div className="my-2 p-3 rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--kertas)] text-xs text-[var(--tinta-redup)] flex items-center gap-2">
        <X className="w-4 h-4 text-[var(--tinta-redup)] shrink-0" />
        <span>Permintaan tindakan telah dibatalkan.</span>
      </div>
    )
  }

  if (status === 'expired') {
    return (
      <div className="my-2 p-3 rounded-[var(--r-kontrol)] border border-amber-200 bg-amber-50 text-xs text-amber-800 flex items-center gap-2">
        <Clock className="w-4 h-4 text-amber-600 shrink-0" />
        <span>Batas waktu konfirmasi 10 menit telah terlampaui. Silakan ajukan ulang permintaan Anda.</span>
      </div>
    )
  }

  const activeItemCount = items.length - excludedIds.length

  return (
    <div
      data-ai-action-id={actionId}
      className="my-3 p-3.5 rounded-[var(--r-panel)] border-[1.5px] border-dashed border-[var(--garis)] bg-[var(--halaman)] text-xs shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-bold text-[var(--tinta)]">
          <ShieldAlert className="w-4 h-4 text-[var(--tosca)]" />
          <span>Persetujuan Diperlukan ({risk.toUpperCase()})</span>
        </div>
        {timeLeft && (
          <span className="text-xs text-[var(--tinta-redup)] font-mono bg-[var(--kertas)] px-2 py-0.5 rounded border border-[var(--garis)] flex items-center gap-1">
            <Clock className="w-3 h-3 text-[var(--tinta-redup)]" />
            <span className="tabular-nums">{timeLeft}</span>
          </span>
        )}
      </div>

      <p className="text-[var(--tinta)] font-medium text-xs leading-relaxed">
        {preview?.summary || `Asisten meminta izin Anda untuk mengeksekusi tindakan ${toolName}.`}
      </p>

      {/* Daftar Item dengan Checkbox */}
      {items.length > 0 && (
        <div className="bg-[var(--kertas)] rounded-[var(--r-kontrol)] p-2.5 border border-[var(--garis)] space-y-1.5 max-h-40 overflow-y-auto">
          <div className="text-xs font-semibold text-[var(--tinta-redup)] uppercase tracking-wider mb-1">
            Daftar perubahan (hilangkan centang untuk mengecualikan):
          </div>
          {items.map((it) => {
            const isExcluded = excludedIds.includes(it.id)
            return (
              <label
                key={it.id}
                className="flex items-start gap-2 p-1.5 rounded hover:bg-[var(--halaman)] cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={!isExcluded}
                  onChange={() => toggleItemExclusion(it.id)}
                  disabled={isLoading}
                  className="mt-0.5 rounded accent-[var(--biru-tinta)]"
                />
                <div className="flex-1 text-xs">
                  <span className={isExcluded ? 'line-through text-[var(--tinta-redup)]' : 'text-[var(--tinta)] font-medium'}>
                    {it.label}
                  </span>
                  {it.details && (
                    <span className="block text-xs text-[var(--tinta-redup)] mt-0.5">{it.details}</span>
                  )}
                </div>
              </label>
            )
          })}
        </div>
      )}

      {errorMsg && (
        <div className="text-red-600 text-xs flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tombol Aksi Persetujuan */}
      <div className="flex items-center justify-end gap-2 pt-1 border-t border-[var(--garis)]">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={isLoading}
          onClick={() => handleResolve('reject')}
        >
          Batal
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={isLoading || (items.length > 0 && activeItemCount === 0)}
          onClick={() => handleResolve('confirm')}
        >
          {isLoading
            ? 'Menjalankan...'
            : items.length > 0
            ? `Ya, Jalankan (${activeItemCount} item)`
            : 'Ya, Jalankan Tindakan Ini'}
        </Button>
      </div>
    </div>
  )
}
