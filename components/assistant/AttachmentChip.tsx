'use client'

import React from 'react'

export interface AttachmentItem {
  id: string
  file_name: string
  file_size: number
  mime_type: string
  status?: string
}

interface AttachmentChipProps {
  attachment: AttachmentItem
  onRemove?: (id: string) => void
  readOnly?: boolean
}

export function AttachmentChip({
  attachment,
  onRemove,
  readOnly = false,
}: AttachmentChipProps) {
  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const isPdf = attachment.file_name.endsWith('.pdf') || attachment.mime_type.includes('pdf')
  const isDocx = attachment.file_name.endsWith('.docx') || attachment.mime_type.includes('word')
  const isMd = attachment.file_name.endsWith('.md')

  return (
    <div
      data-material-status={attachment.status || 'ready'}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-sm"
    >
      <span className="text-slate-500 text-xs uppercase font-bold tracking-wider">
        {isPdf ? 'PDF' : isDocx ? 'DOCX' : isMd ? 'MD' : 'DOC'}
      </span>
      <span className="max-w-[140px] truncate" title={attachment.file_name}>
        {attachment.file_name}
      </span>
      <span className="text-xs text-slate-400">
        ({formatSize(attachment.file_size)})
      </span>

      {!readOnly && onRemove && (
        <button
          type="button"
          onClick={() => onRemove(attachment.id)}
          className="ml-1 text-slate-400 hover:text-rose-500 rounded p-0.5 transition-colors"
          aria-label={`Hapus lampiran ${attachment.file_name}`}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  )
}

