'use client'

import React, { useState } from 'react'
import { Check, Undo2, AlertCircle } from 'lucide-react'
import { Button } from '@/src/ui/primitives/Button'

interface ActionCardProps {
  actionId: string
  toolName: string
  title?: string
  details?: string
  initialStatus?: string
  onUndone?: () => void
}

export function ActionCard({
  actionId,
  toolName,
  title,
  details,
  initialStatus = 'executed',
  onUndone,
}: ActionCardProps) {
  const [status, setStatus] = useState(initialStatus)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleUndo = async () => {
    setIsLoading(true)
    setErrorMsg(null)
    try {
      const res = await fetch(`/api/v1/assistant/actions/${actionId}/undo`, {
        method: 'POST',
      })
      const json = await res.json()
      if (res.ok) {
        setStatus('undone')
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('data-entity-changed', { detail: { actionId, toolName } })
          )
        }
        onUndone?.()
      } else {
        setErrorMsg(json.error?.message || 'Gagal membatalkan tindakan.')
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.')
    } finally {
      setIsLoading(false)
    }
  }

  const isUndone = status === 'undone'

  return (
    <div
      data-ai-action-id={actionId}
      className={`my-2 p-3 rounded-[var(--r-panel)] border text-xs shadow-sm transition-all ${
        isUndone
          ? 'bg-[var(--kertas)] border-[var(--garis)] opacity-60'
          : 'bg-[var(--halaman)] border-[var(--tosca)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isUndone ? (
            <Undo2 className="w-3.5 h-3.5 text-[var(--tinta-redup)] shrink-0" />
          ) : (
            <div className="w-4 h-4 rounded-full bg-[var(--tosca)]/15 text-[var(--tosca)] flex items-center justify-center shrink-0">
              <Check className="w-2.5 h-2.5 stroke-[3]" />
            </div>
          )}
          <span className="font-semibold text-[var(--tinta)]">
            {isUndone ? 'Tindakan Dibatalkan' : title || `Berhasil: ${toolName}`}
          </span>
        </div>

        {!isUndone && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleUndo}
            disabled={isLoading}
            className="h-7 text-xs text-[var(--tinta-redup)] hover:text-[var(--bahaya)] gap-1 px-2"
          >
            <Undo2 className="w-3 h-3" />
            <span>{isLoading ? 'Membatalkan...' : 'Batalkan'}</span>
          </Button>
        )}
      </div>

      {details && (
        <div className="mt-1.5 text-[var(--tinta-redup)] text-xs leading-relaxed">
          {details}
        </div>
      )}

      {errorMsg && (
        <div className="mt-1.5 text-red-600 text-xs flex items-center gap-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  )
}
