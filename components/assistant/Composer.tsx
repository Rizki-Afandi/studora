'use client'

import React, { useState, useRef, useEffect } from 'react'
import { AttachmentChip, AttachmentItem } from './AttachmentChip'

interface ComposerProps {
  onSendMessage: (message: string, attachmentIds?: string[]) => void
  threadId?: string | null
  disabled?: boolean
  placeholder?: string
}

export function Composer({
  onSendMessage,
  threadId,
  disabled = false,
  placeholder = 'Tanyakan materi kuliah atau lampirkan dokumen...',
}: ComposerProps) {
  const [input, setInput] = useState('')
  const [attachments, setAttachments] = useState<AttachmentItem[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!disabled && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [disabled])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleSend = () => {
    const trimmed = input.trim()
    if ((!trimmed && attachments.length === 0) || disabled || isUploading) return
    const messageToSend = trimmed || 'Mohon jelaskan isi dokumen yang saya lampirkan ini.'
    onSendMessage(messageToSend, attachments.map((a) => a.id))
    setInput('')
    setAttachments([])
    setUploadError(null)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadError(null)
    const fileName = file.name.toLowerCase()
    const isAllowedExt = fileName.endsWith('.pdf') || fileName.endsWith('.docx') || fileName.endsWith('.md')

    // Penolakan format di sisi klien (§10.1)
    if (!isAllowedExt) {
      setUploadError('Format berkas tidak didukung. Asisten chat hanya menerima dokumen PDF, DOCX, atau Markdown (.md).')
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    setIsUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      if (threadId) {
        formData.append('thread_id', threadId)
      }

      const res = await fetch('/api/v1/assistant/attachments/uploads', {
        method: 'POST',
        body: formData,
      })

      const json = await res.json()
      if (!res.ok) {
        setUploadError(json?.error?.message || 'Gagal mengunggah dokumen.')
      } else if (json.attachment) {
        setAttachments((prev) => [...prev, json.attachment])
      }
    } catch {
      setUploadError('Terjadi kesalahan jaringan saat mengunggah dokumen.')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id))
  }

  return (
    <div className="border-t border-[var(--garis)] p-3 bg-[var(--halaman)]">
      {/* Daftar Lampiran yang sudah diunggah */}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2 p-1">
          {attachments.map((att) => (
            <AttachmentChip
              key={att.id}
              attachment={att}
              onRemove={handleRemoveAttachment}
            />
          ))}
        </div>
      )}

      {/* Error Notifikasi Upload */}
      {uploadError && (
        <div role="alert" className="text-xs text-[var(--bahaya)] mb-2 px-1 flex items-center justify-between">
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-xs underline ml-2 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      <div className="flex items-end gap-2 bg-[var(--kertas)] rounded-[var(--r-panel)] p-2 border border-[var(--garis)] focus-within:border-[var(--tosca)] focus-within:ring-1 focus-within:ring-[var(--tosca)]">
        {/* Input File Tersembunyi */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.md"
          onChange={handleFileChange}
          className="hidden"
          disabled={disabled || isUploading}
        />

        {/* Tombol Lampiran Berkas */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || isUploading}
          aria-label="Lampirkan dokumen perkuliahan (PDF, DOCX, MD)"
          className="p-2.5 text-[var(--tinta-redup)] hover:text-[var(--tosca)] rounded-[var(--r-kontrol)] hover:bg-[var(--halaman)] transition flex-shrink-0 disabled:opacity-40 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--tosca)]"
        >
          {isUploading ? (
            <span aria-label="Sedang mengunggah" className="w-4 h-4 border-2 border-[var(--tosca)] border-t-transparent rounded-full animate-spin inline-block" />
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
              />
            </svg>
          )}
        </button>

        <textarea
          ref={textareaRef}
          value={input}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          rows={1}
          aria-label="Ketik pesan pertanyaan untuk asisten"
          placeholder={isUploading ? 'Sedang mengekstrak berkas...' : placeholder}
          className="w-full resize-none bg-transparent text-sm text-[var(--tinta)] placeholder:text-[var(--tinta-redup)] focus:outline-none max-h-32 leading-relaxed py-2.5"
        />

        <button
          onClick={handleSend}
          disabled={disabled || isUploading || (!input.trim() && attachments.length === 0)}
          type="button"
          aria-label="Kirim pesan ke asisten"
          className="p-2.5 rounded-[var(--r-kontrol)] bg-[var(--tosca)] text-white hover:bg-[var(--tosca-terang)] disabled:opacity-40 disabled:cursor-not-allowed transition flex-shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)] focus-visible:outline-offset-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
            />
          </svg>
        </button>
      </div>

      <div className="text-xs text-[var(--tinta-redup)] mt-1.5 flex flex-wrap justify-between gap-x-3 gap-y-1 px-1">
        <span>Tekan Enter untuk kirim, Shift+Enter untuk baris baru</span>
        <span>PDF, DOCX, MD maks 50 MB</span>
      </div>
    </div>
  )
}

