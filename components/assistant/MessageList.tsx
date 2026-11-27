'use client'

import React, { useEffect, useRef } from 'react'
import { TextPart } from './TextPart'
import { AttachmentChip, AttachmentItem } from './AttachmentChip'
import { CitationItem } from './CitationChip'
import { ActionCard } from './ActionCard'
import { ConfirmCard } from './ConfirmCard'
import { PlanCard, WorkflowPlanStep } from './PlanCard'
import { ProgressCard } from './ProgressCard'
import { ResultsCard, WorkflowArtifactItem } from './ResultsCard'
import { FlagCard, ReviewFlagItem } from './FlagCard'
import { SuggestionChips } from './SuggestionChips'
import { ScopeRefusal } from './ScopeRefusal'
import { MessageFeedback } from './MessageFeedback'

export interface ChatMessageItem {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  parts?: Array<{
    type: string
    text?: string
    citations?: CitationItem[]
    action_id?: string
    tool_name?: string
    status?: string
    risk?: string
    preview?: {
      summary?: string
      targetCount?: number
      items?: Array<{ id: string; label: string; details?: string }>
      expiresAt?: string
    }
    // Workflow Card Parts
    run_id?: string
    title?: string
    steps?: WorkflowPlanStep[]
    planning?: boolean
    artifacts?: WorkflowArtifactItem[]
    flags?: ReviewFlagItem[]
    open_review_count?: number
    chips?: string[]
    suggestion_chips?: string[]
    rating?: 'thumbs_up' | 'thumbs_down'
    comment?: string | null
  }>
  attachments?: AttachmentItem[]
  created_at?: string
}

interface MessageListProps {
  messages: ChatMessageItem[]
  isStreaming?: boolean
  routeSuggestions?: string[]
  onSelectSuggestion?: (text: string) => void
}

export function MessageList({
  messages,
  isStreaming = false,
  routeSuggestions = [],
  onSelectSuggestion,
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  if (messages.length === 0) {
    return (
      <div role="log" aria-live="polite" aria-label="Riwayat percakapan asisten" className="flex-1 flex flex-col items-center justify-center p-6 text-center text-[var(--tinta-redup)]">
        <div className="w-12 h-12 rounded-full bg-[var(--tosca)]/10 text-[var(--tosca)] flex items-center justify-center mb-3">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
            />
          </svg>
        </div>
        <h4 className="font-semibold text-[var(--tinta)] mb-1">
          Asisten AI Belajar
        </h4>
        <p className="text-xs max-w-xs leading-relaxed mb-4">
          Tanyakan penjelasan materi kuliah, bantuan pengerjaan tugas, atau pembuatan kuis latihan dari dokumen Anda.
        </p>

        {routeSuggestions.length > 0 && (
          <div className="w-full max-w-sm pt-2 text-left">
            <span className="text-xs font-semibold text-[var(--tinta-redup)] block mb-2 text-center">
              Saran untuk halaman ini:
            </span>
            <div className="flex flex-col gap-1.5">
              {routeSuggestions.map((sug, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onSelectSuggestion?.(sug)}
                  className="px-3 py-2 rounded-[var(--r-kontrol)] text-sm font-medium bg-[var(--halaman)] hover:bg-[var(--kertas)] text-[var(--tinta)] border border-[var(--garis)] text-left transition flex items-center justify-between cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--tosca)] min-h-11"
                >
                  <span className="truncate">{sug}</span>
                  <span aria-hidden="true" className="text-[var(--tosca)] font-bold ml-1">→</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      role="log"
      aria-live="polite"
      aria-label="Riwayat percakapan asisten"
      className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 scroll-smooth"
    >
      {messages.map((msg) => {
        const isUser = msg.role === 'user'
        const citations = msg.parts?.flatMap((p) => p.citations || []).filter(Boolean) || []

        const feedbackPart = msg.parts?.find((p) => p.type === 'feedback') as
          | { rating?: 'thumbs_up' | 'thumbs_down'; comment?: string | null }
          | undefined

        return (
          <div
            key={msg.id}
            data-ai-entity="chat-message"
            data-ai-id={msg.id}
            className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
          >
            <div className={`mb-1 px-1 text-xs font-medium ${isUser ? 'text-[var(--tinta-redup)]' : 'text-[var(--tosca)]'}`}>
              {isUser ? 'Anda' : 'Asisten Belajar'}
            </div>

            {/* Render lampiran yang terikat pada pesan pengguna */}
            {isUser && msg.attachments && msg.attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-1.5 justify-end">
                {msg.attachments.map((att) => (
                  <AttachmentChip key={att.id} attachment={att} readOnly />
                ))}
              </div>
            )}

            <div
              className={`max-w-[96%] break-words rounded-[var(--r-panel)] px-4 py-3 leading-7 [overflow-wrap:anywhere] ${
                isUser
                  ? 'bg-[var(--biru-tinta)] text-white rounded-tr-sm text-sm'
                  : 'w-full border-l-2 border-[var(--tosca)] bg-[var(--kertas)] text-[var(--tinta)] text-base'
              }`}
            >
              {isUser ? (
                <div className="whitespace-pre-wrap">{msg.content}</div>
              ) : (
                <>
                  <TextPart content={msg.content} citations={citations} />

                  {/* Render Bagian Kartu Khusus */}
                  {msg.parts &&
                    msg.parts.map((p, idx) => {
                      if (p.type === 'scope_refusal') {
                        return (
                          <ScopeRefusal
                            key={`refusal-${idx}`}
                            text={p.text}
                            suggestionChips={p.suggestion_chips || p.chips}
                            onSelectChip={onSelectSuggestion}
                          />
                        )
                      }
                      if (p.type === 'action_card' && p.action_id) {
                        return (
                          <ActionCard
                            key={`${p.action_id}-${idx}`}
                            actionId={p.action_id}
                            toolName={p.tool_name || 'Aksi'}
                            title={p.preview?.summary || (p.preview as Record<string, unknown> | undefined)?.title as string || undefined}
                            initialStatus={p.status}
                          />
                        )
                      }
                      if (p.type === 'confirm_card' && p.action_id) {
                        return (
                          <ConfirmCard
                            key={`${p.action_id}-${idx}`}
                            actionId={p.action_id}
                            toolName={p.tool_name || 'Aksi'}
                            risk={p.risk || 'destructive'}
                            preview={p.preview}
                            initialStatus={p.status}
                          />
                        )
                      }
                      if (p.type === 'plan_card' && p.run_id) {
                        return (
                          <PlanCard
                            key={`plan-${p.run_id}-${idx}`}
                            runId={p.run_id}
                            title={p.title}
                            steps={p.steps}
                            planning={p.planning}
                          />
                        )
                      }
                      if (p.type === 'progress_card' && p.run_id) {
                        return (
                          <ProgressCard
                            key={`prog-${p.run_id}-${idx}`}
                            runId={p.run_id}
                          />
                        )
                      }
                      if (p.type === 'results_card' && p.run_id) {
                        return (
                          <ResultsCard
                            key={`res-${p.run_id}-${idx}`}
                            runId={p.run_id}
                            title={p.title}
                            status={p.status}
                            openReviewCount={p.open_review_count}
                            artifacts={p.artifacts}
                          />
                        )
                      }
                      if (p.type === 'flag_card' && p.flags) {
                        return (
                          <FlagCard
                            key={`flags-${idx}`}
                            runId={p.run_id}
                            flags={p.flags}
                          />
                        )
                      }
                      if (p.type === 'suggestion_chips' || p.suggestion_chips || p.chips) {
                        const chipsList = p.chips || p.suggestion_chips || []
                        return (
                          <SuggestionChips
                            key={`chips-${idx}`}
                            chips={chipsList}
                            onSelectChip={onSelectSuggestion}
                          />
                        )
                      }
                      return null
                    })}

                  {/* Evaluasi feedback untuk pesan asisten yang sudah selesai */}
                  {!isStreaming && !msg.id.startsWith('asst_') && (
                    <MessageFeedback
                      messageId={msg.id}
                      initialRating={feedbackPart?.rating}
                      initialComment={feedbackPart?.comment}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        )
      })}
      {isStreaming && (
        <div className="flex items-center gap-2 text-xs text-[var(--tosca)] p-2" role="status">
          <span className="w-2 h-2 rounded-full bg-[var(--tosca)] animate-pulse" />
          <span>Asisten sedang mengetik...</span>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  )
}
