'use client'

import React, { useState } from 'react'
import { Check } from 'lucide-react'

interface MessageFeedbackProps {
  messageId: string
  initialRating?: 'thumbs_up' | 'thumbs_down' | null
  initialComment?: string | null
}

export function MessageFeedback({
  messageId,
  initialRating = null,
  initialComment = null,
}: MessageFeedbackProps) {
  const [rating, setRating] = useState<'thumbs_up' | 'thumbs_down' | null>(initialRating)
  const [comment, setComment] = useState(initialComment || '')
  const [showCommentBox, setShowCommentBox] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(
    initialRating ? 'Terima kasih atas tanggapan Anda' : null
  )

  const sendFeedback = async (newRating: 'thumbs_up' | 'thumbs_down', customComment?: string) => {
    setIsSubmitting(true)
    try {
      const res = await fetch(`/api/v1/assistant/messages/${messageId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: newRating,
          comment: customComment !== undefined ? customComment : comment,
        }),
      })

      if (res.ok) {
        setRating(newRating)
        setSubmittedMessage('Terima kasih atas tanggapan Anda.')
        setShowCommentBox(false)
      }
    } catch (err) {
      console.warn('[Feedback] Gagal mengirim tanggapan:', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleThumbsClick = (clickedRating: 'thumbs_up' | 'thumbs_down') => {
    if (rating === clickedRating && !showCommentBox) {
      return
    }
    setRating(clickedRating)
    if (clickedRating === 'thumbs_down') {
      setShowCommentBox(true)
    }
    void sendFeedback(clickedRating)
  }

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!rating) return
    void sendFeedback(rating, comment.trim())
  }

  return (
    <div className="mt-2 pt-1 flex flex-col gap-1.5 text-xs text-slate-400">
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-400 dark:text-slate-500">Bermanfaat?</span>

        <button
          type="button"
          aria-label="Tanggapan positif (Membantu)"
          aria-pressed={rating === 'thumbs_up'}
          disabled={isSubmitting}
          onClick={() => handleThumbsClick('thumbs_up')}
          className={`p-1.5 rounded-md transition cursor-pointer min-w-[32px] min-h-[32px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
            rating === 'thumbs_up'
              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
              : 'hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400'
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5"
            />
          </svg>
        </button>

        <button
          type="button"
          aria-label="Tanggapan negatif (Kurang membantu)"
          aria-pressed={rating === 'thumbs_down'}
          disabled={isSubmitting}
          onClick={() => handleThumbsClick('thumbs_down')}
          className={`p-1.5 rounded-md transition cursor-pointer min-w-[32px] min-h-[32px] flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
            rating === 'thumbs_down'
              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
              : 'hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400'
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 14H5.236a2 2 0 01-1.789-2.894l3.5-7A2 2 0 018.736 3h4.018a2 2 0 01.485.06l3.76.94m-7 10v5a2 2 0 002 2h.096c.5 0 .905-.405.905-.904 0-.715.211-1.413.608-2.008L17 13V4m-7 10h2m5-10h2a2 2 0 012 2v6a2 2 0 01-2 2h-2.5"
            />
          </svg>
        </button>

        {submittedMessage && (
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium ml-1 inline-flex items-center gap-1">
            <Check className="w-3 h-3 text-emerald-600" />
            <span>{submittedMessage}</span>
          </span>
        )}
      </div>

      {showCommentBox && (
        <form onSubmit={handleCommentSubmit} className="mt-1 space-y-1.5">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Apa yang bisa diperbaiki? (opsional)"
            className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowCommentBox(false)}
              className="px-2 py-1 text-xs rounded text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-2.5 py-1 text-xs rounded bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
            >
              Kirim
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

