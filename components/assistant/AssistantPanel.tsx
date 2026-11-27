'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Bot, Plus, List, X, WifiOff, Trash2 } from 'lucide-react'
import { MessageList, ChatMessageItem } from './MessageList'
import { Composer } from './Composer'
import { BridgeOverlay, bridgeExecutor, getPageContext } from '@/bridge'

interface ThreadItem {
  id: string
  title: string
  messages_count: number
  updated_at: string
}

interface AssistantConfigData {
  is_enabled: boolean
  confirm_all: boolean
  ui_control_enabled: boolean
  suggestions?: string[]
  limits?: {
    daily_turn_limit: number
    daily_turns_used: number
    turns_remaining: number
  }
}

export function AssistantPanel() {
  const router = useRouter()
  const pathname = usePathname()
  const isAuthOrOnboarding =
    pathname?.startsWith('/onboarding') ||
    pathname?.startsWith('/masuk') ||
    pathname?.startsWith('/daftar') ||
    pathname?.startsWith('/login') ||
    pathname?.startsWith('/register') ||
    pathname?.startsWith('/lupa-sandi') ||
    pathname?.startsWith('/atur-ulang-sandi') ||
    pathname?.startsWith('/sso')
  const [isOpen, setIsOpen] = useState(false)
  const [threads, setThreads] = useState<ThreadItem[]>([])
  const [currentThreadId, setCurrentThreadId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [showThreadList, setShowThreadList] = useState(false)
  const [threadPendingDelete, setThreadPendingDelete] = useState<ThreadItem | null>(null)
  const [deletingThreadId, setDeletingThreadId] = useState<string | null>(null)

  // Status UI: Route Suggestions, Config, Online/Offline
  const [routeSuggestions, setRouteSuggestions] = useState<string[]>([])
  const [assistantConfig, setAssistantConfig] = useState<AssistantConfigData | null>(null)
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)

  // Pantau status online/offline browser
  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Daftarkan router push ke BridgeExecutor
  useEffect(() => {
    bridgeExecutor.setRouterPush((path) => {
      router.push(path)
    })
    return () => {
      bridgeExecutor.setRouterPush(null)
    }
  }, [router])

  // Pintasan Keyboard Global: Ctrl+/ atau Cmd+/ untuk buka/tutup, Esc untuk tutup
  useEffect(() => {
    if (isAuthOrOnboarding) return

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault()
        setIsOpen((prev) => !prev)
      }
      if (e.key === 'Escape' && isOpen) {
        const alertDialog = document.querySelector('[role="alertdialog"]')
        if (alertDialog) {
          setThreadPendingDelete(null)
        } else {
          setIsOpen(false)
        }
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [isOpen, isAuthOrOnboarding])

  // Muat konfigurasi asisten dan saran per rute (GET /assistant/config)
  const loadConfig = useCallback(async () => {
    try {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/'
      const res = await fetch(`/api/v1/assistant/config?route=${encodeURIComponent(currentPath)}`)
      if (res.ok) {
        const json = await res.json()
        if (json.data) {
          setAssistantConfig(json.data)
          if (json.data.suggestions) {
            setRouteSuggestions(json.data.suggestions)
          }
        }
      }
    } catch (err) {
      console.warn('[Assistant] Failed to load config:', err)
    }
  }, [])

  useEffect(() => {
    let active = true
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/'
    fetch(`/api/v1/assistant/config?route=${encodeURIComponent(currentPath)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data) {
          setAssistantConfig(json.data)
          if (json.data.suggestions) {
            setRouteSuggestions(json.data.suggestions)
          }
        }
      })
      .catch((err) => console.warn('[Assistant] Failed to load config:', err))

    return () => {
      active = false
    }
  }, [isOpen])

  // 1. Muat daftar thread
  const loadThreads = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/assistant/threads')
      if (res.ok) {
        const json = await res.json()
        if (json.data) {
          setThreads(json.data)
          if (!currentThreadId && json.data.length > 0) {
            setCurrentThreadId(json.data[0].id)
          }
        }
      }
    } catch (err) {
      console.error('[Assistant] Failed to load threads:', err)
    }
  }, [currentThreadId])

  useEffect(() => {
    if (!isOpen) return
    let active = true
    fetch('/api/v1/assistant/threads')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data) {
          setThreads(json.data)
          if (!currentThreadId && json.data.length > 0) {
            setCurrentThreadId(json.data[0].id)
          }
        }
      })
      .catch((err) => console.error('[Assistant] Failed to load threads:', err))

    return () => {
      active = false
    }
  }, [isOpen, currentThreadId])

  useEffect(() => {
    if (!currentThreadId) return
    let active = true
    fetch(`/api/v1/assistant/threads/${currentThreadId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data?.messages) {
          setMessages(json.data.messages)
        }
      })
      .catch((err) => console.error('[Assistant] Failed to load messages:', err))

    return () => {
      active = false
    }
  }, [currentThreadId])

  // 3. Buat percakapan baru
  const handleCreateNewThread = async () => {
    try {
      const res = await fetch('/api/v1/assistant/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Percakapan baru' }),
      })
      if (res.ok) {
        const json = await res.json()
        if (json.data) {
          setThreads((prev) => [json.data, ...prev])
          setCurrentThreadId(json.data.id)
          setMessages([])
          setShowThreadList(false)
        }
      }
    } catch (err) {
      console.error('[Assistant] Failed to create new thread:', err)
    }
  }

  const handleDeleteThread = async () => {
    if (!threadPendingDelete || deletingThreadId) return
    const thread = threadPendingDelete
    setDeletingThreadId(thread.id)
    setErrorMsg(null)
    try {
      const res = await fetch(`/api/v1/assistant/threads/${thread.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error?.message || 'Percakapan gagal dihapus.')

      const remainingThreads = threads.filter((item) => item.id !== thread.id)
      setThreads(remainingThreads)
      if (currentThreadId === thread.id) {
        const nextThreadId = remainingThreads[0]?.id || null
        setCurrentThreadId(nextThreadId)
        setMessages([])
      }
      setThreadPendingDelete(null)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Percakapan gagal dihapus. Coba lagi.')
      setThreadPendingDelete(null)
    } finally {
      setDeletingThreadId(null)
    }
  }

  // 4. Kirim pesan delta-only dan streaming respons
  const handleSendMessage = async (text: string, attachmentIds?: string[]) => {
    setErrorMsg(null)

    // Jika belum ada thread, buat dulu
    let threadId = currentThreadId
    if (!threadId) {
      try {
        const createRes = await fetch('/api/v1/assistant/threads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: 'Percakapan baru' }),
        })
        const createJson = await createRes.json()
        threadId = createJson.data?.id
        if (threadId) {
          setCurrentThreadId(threadId)
          setThreads((prev) => [createJson.data, ...prev])
        }
      } catch {
        setErrorMsg('Gagal memulai percakapan baru.')
        return
      }
    }

    if (!threadId) return

    // Optimistic user message
    const tempUserMsgId = `user_${Date.now()}`
    const tempAssistantMsgId = `asst_${Date.now()}`

    setMessages((prev) => [
      ...prev,
      { id: tempUserMsgId, role: 'user', content: text },
      { id: tempAssistantMsgId, role: 'assistant', content: '' },
    ])
    setIsStreaming(true)

    // Kumpulkan page_context terkini dari rute browser dan usePageContext
    const pageCtx = getPageContext()
    const currentRoute = typeof window !== 'undefined' ? window.location.pathname : '/'
    const pageTitle = typeof document !== 'undefined' ? document.title : undefined

    try {
      const res = await fetch('/api/v1/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          thread_id: threadId,
          message: text,
          attachment_ids: attachmentIds,
          page_context: {
            route: pageCtx.route || currentRoute,
            title: pageCtx.title || pageTitle,
            summary: pageCtx.summary,
            entity_type: pageCtx.entityType,
            entity_id: pageCtx.entityId,
          },
        }),
      })

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        const code = errJson.error?.code || 'ERROR'
        const msg = errJson.error?.message || 'Gagal mengirim pesan.'
        if (code === 'TURN_IN_PROGRESS') {
          setErrorMsg('Asisten sedang memproses pesan sebelumnya. Mohon tunggu sejenak.')
        } else {
          setErrorMsg(msg)
        }
        setMessages((prev) => prev.filter((m) => m.id !== tempAssistantMsgId))
        setIsStreaming(false)
        return
      }

      // Ekstraksi metadata parts langsung dari header respons asisten
      const partsHeader = res.headers.get('x-assistant-parts')
      let streamParts: ChatMessageItem['parts'] | undefined = undefined
      if (partsHeader) {
        try {
          streamParts = JSON.parse(decodeURIComponent(partsHeader))
        } catch {
          // Abaikan jika gagal parse
        }
      }

      // Read streaming chunks
      const reader = res.body?.getReader()
      if (!reader) throw new Error('No readable stream')

      const decoder = new TextDecoder()
      let accumulated = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        accumulated += chunk
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAssistantMsgId
              ? { ...m, content: accumulated, parts: streamParts }
              : m
          )
        )
      }

      // Muat ulang detail thread untuk mengambil metadata parts dan sitasi
      try {
        const refreshed = await fetch(`/api/v1/assistant/threads/${threadId}`)
        if (refreshed.ok) {
          const rJson = await refreshed.json()
          if (rJson.data?.messages) {
            const allMsgs = rJson.data.messages
            setMessages(allMsgs)

            // Eksekusi aksi UI Bridge bila ada pada respons asisten
            const lastMsg = allMsgs[allMsgs.length - 1]
            if (lastMsg?.parts) {
              bridgeExecutor.startSession()
              for (const part of lastMsg.parts) {
                if (part.type === 'ui_action' && part.tool) {
                  try {
                    const args = (part.args || {}) as Record<string, unknown>
                    if (part.tool === 'ui_navigate' && args.path) {
                      await bridgeExecutor.navigate(args.path as string, args.reason as string)
                    } else if (part.tool === 'ui_click' && args.ref) {
                      await bridgeExecutor.click(args.ref as string, args.reason as string)
                    } else if (part.tool === 'ui_type' && args.ref && args.text) {
                      await bridgeExecutor.type(
                        args.ref as string,
                        args.text as string,
                        !!args.clearBefore,
                        args.reason as string
                      )
                    } else if (part.tool === 'ui_scroll' && args.direction) {
                      await bridgeExecutor.scroll(
                        args.direction as 'up' | 'down' | 'top' | 'bottom',
                        args.amount as number,
                        args.ref as string
                      )
                    } else if (part.tool === 'ui_select' && args.ref && args.value) {
                      await bridgeExecutor.select(
                        args.ref as string,
                        args.value as string,
                        args.reason as string
                      )
                    } else if (part.tool === 'ui_get_page_snapshot') {
                      bridgeExecutor.snapshot(args.reason as string)
                    }
                  } catch (uiErr: unknown) {
                    console.warn('[UI Bridge Execution Notice]:', uiErr)
                  }
                }
              }
            }
          }
        }
      } catch {
        // Silently preserve streamed messages
      }

      // Muat ulang daftar thread untuk mendapatkan judul yang diperbarui
      void loadThreads()
      // Perbarui juga status kuota
      void loadConfig()
    } catch (err: unknown) {
      console.error('[Assistant] Chat stream error:', err)
      setErrorMsg('Koneksi terputus saat menerima jawaban asisten.')
    } finally {
      setIsStreaming(false)
    }
  }

  const isAssistantDisabled = assistantConfig ? !assistantConfig.is_enabled : false
  const isTurnLimitReached = assistantConfig?.limits ? assistantConfig.limits.turns_remaining <= 0 : false

  if (isAuthOrOnboarding) {
    return null
  }

  return (
    <>
      <BridgeOverlay />

      {/* Tombol Toggle Floating (Bawah Kanan) */}
      {!isOpen && (
        <div data-ai-hide="true" id="floating-container" className="fixed bottom-6 right-6 z-50">
          <button
            id="btn-open-assistant"
            onClick={() => setIsOpen(true)}
            type="button"
            aria-label="Buka Asisten AI (Ctrl + /)"
            className="flex items-center gap-2 px-4 py-3 bg-[var(--tosca)] hover:bg-[var(--tosca-terang)] text-white rounded-full shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 cursor-pointer min-h-[44px] min-w-[44px] focus:outline-none focus:ring-2 focus:ring-[var(--tosca)] focus:ring-offset-2"
          >
            <Bot className="w-5 h-5 shrink-0" />
            <span className="font-semibold text-sm">Asisten AI</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-xs bg-black/20 rounded font-mono text-white/90">
              Ctrl+/
            </kbd>
          </button>
        </div>
      )}

      {/* Floating Panel Window (Desktop) / Full-Screen Sheet (Mobile Safari/Chrome) */}
      {isOpen && (
        <div
          id="assistant-panel"
          data-ai-hide="true"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assistant-panel-title"
          className="fixed inset-0 z-50 sm:inset-auto sm:bottom-6 sm:right-6 w-full h-full sm:w-[min(480px,calc(100vw-2rem))] sm:h-[min(720px,calc(100dvh-3rem))] bg-[var(--halaman)] text-[var(--tinta)] border border-[var(--garis)] rounded-none sm:rounded-[var(--r-panel)] shadow-xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          {/* Header Panel */}
          <div className="px-4 py-3 bg-[var(--halaman)] border-b border-[var(--garis)] text-[var(--tinta)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-2.5 h-2.5 rounded-full ${
                  isOnline ? 'bg-[var(--tosca)] animate-pulse' : 'bg-amber-500'
                }`}
              />
              <div className="flex flex-col">
                <span id="assistant-panel-title" className="text-sm font-bold leading-tight flex items-center gap-1.5 text-[var(--tinta)]">
                  <Bot className="w-4 h-4 text-[var(--tosca)]" />
                  <span>Asisten Belajar</span>
                </span>
                <span className="text-xs text-[var(--tinta-redup)] truncate max-w-[200px]">
                  {threads.find((t) => t.id === currentThreadId)?.title || 'Percakapan baru'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowThreadList(!showThreadList)}
                type="button"
                aria-label="Riwayat Percakapan"
                title="Daftar Percakapan"
                className="p-2 text-[var(--tinta-redup)] hover:text-[var(--tinta)] rounded-[var(--r-kontrol)] hover:bg-[var(--kertas)] transition min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={handleCreateNewThread}
                type="button"
                aria-label="Percakapan Baru"
                title="Percakapan Baru"
                className="p-2 text-[var(--tinta-redup)] hover:text-[var(--tinta)] rounded-[var(--r-kontrol)] hover:bg-[var(--kertas)] transition min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                id="btn-close-panel"
                onClick={() => setIsOpen(false)}
                type="button"
                aria-label="Tutup panel asisten (Esc)"
                title="Tutup (Esc)"
                className="p-2 text-[var(--tinta-redup)] hover:text-[var(--tinta)] rounded-[var(--r-kontrol)] hover:bg-[var(--kertas)] transition min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Banner Offline */}
          {!isOnline && (
            <div className="bg-amber-600 text-white text-xs px-3 py-1.5 flex items-center justify-center gap-2 font-medium shrink-0">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Koneksi terputus. Asisten berada dalam mode offline.</span>
            </div>
          )}

          {/* Banner Asisten Dinonaktifkan */}
          {isAssistantDisabled && (
            <div className="bg-[var(--kertas)] text-[var(--tinta)] text-xs p-3 border-b border-[var(--garis)] text-center shrink-0">
              <p className="font-semibold text-[var(--tinta)]">Asisten AI Dinonaktifkan</p>
              <p className="text-xs text-[var(--tinta-redup)] mt-0.5">
                Fitur asisten dinonaktifkan dalam Pengaturan Akun Anda.
              </p>
              <button
                type="button"
                onClick={() => router.push('/pengaturan')}
                className="mt-1.5 inline-block text-xs font-semibold text-[var(--biru-tinta)] hover:underline cursor-pointer"
              >
                Buka Pengaturan Akun →
              </button>
            </div>
          )}

          {/* Banner Batas Kuota Tercapai */}
          {isTurnLimitReached && (
            <div className="bg-amber-50 text-amber-800 text-xs px-3 py-2 border-b border-amber-200 text-center shrink-0">
              Batas harian percakapan asisten telah tercapai untuk hari ini. Kuota akan diperbarui besok.
            </div>
          )}

          {/* Thread List Drawer Overlay */}
          {showThreadList && (
            <div className="border-b border-[var(--garis)] bg-[var(--kertas)] p-2 max-h-[42vh] overflow-y-auto shrink-0 animate-in fade-in">
              <div className="text-xs font-semibold text-[var(--tinta-redup)] uppercase tracking-wider px-2 py-1 flex justify-between items-center">
                <span>Riwayat Percakapan</span>
                <button
                  type="button"
                  onClick={handleCreateNewThread}
                  className="text-[var(--biru-tinta)] hover:underline capitalize font-bold cursor-pointer"
                >
                  + Baru
                </button>
              </div>
              {threads.length === 0 ? (
                <p className="text-xs text-[var(--tinta-redup)] px-2 py-2 text-center">Belum ada percakapan sebelumnya.</p>
              ) : (
                threads.map((t) => (
                  <div key={t.id} className={`flex items-center gap-1 rounded-[var(--r-kontrol)] ${t.id === currentThreadId ? 'bg-[var(--halaman)] border border-[var(--garis)]' : 'hover:bg-[var(--halaman)]/60'}`}>
                    <button
                      type="button"
                      onClick={() => { setCurrentThreadId(t.id); setShowThreadList(false) }}
                      aria-current={t.id === currentThreadId ? 'true' : undefined}
                      className={`flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-[var(--r-kontrol)] px-2.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)] ${t.id === currentThreadId ? 'font-semibold text-[var(--biru-tinta)]' : 'text-[var(--tinta)]'}`}
                    >
                      <span className="truncate">{t.title || 'Percakapan tanpa judul'}</span>
                      <span className="shrink-0 text-xs text-[var(--tinta-redup)] tabular-nums">{t.messages_count} pesan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setThreadPendingDelete(t)}
                      disabled={isStreaming && t.id === currentThreadId}
                      data-ai-risk="destructive"
                      aria-label={`Hapus percakapan ${t.title || 'tanpa judul'}`}
                      title="Hapus percakapan"
                      className="mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--r-kontrol)] text-[var(--tinta-redup)] transition hover:bg-red-50 hover:text-[var(--bahaya)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)] disabled:cursor-not-allowed disabled:opacity-40"
                    ><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))
              )}
            </div>
          )}

          {threadPendingDelete && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" role="presentation">
              <section role="alertdialog" aria-modal="true" aria-labelledby="delete-thread-title" aria-describedby="delete-thread-description" onKeyDown={(event) => {
                if (event.key !== 'Tab') return
                const focusable = event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')
                const first = focusable[0]
                const last = focusable[focusable.length - 1]
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
              }} className="w-full max-w-sm space-y-4 rounded-[var(--r-panel)] border border-[var(--garis)] bg-[var(--halaman)] p-5 shadow-xl">
                <div>
                  <h2 id="delete-thread-title" className="text-base font-semibold text-[var(--tinta)]">Hapus percakapan?</h2>
                  <p id="delete-thread-description" className="mt-2 break-words text-sm leading-6 text-[var(--tinta-redup)]">“{threadPendingDelete.title || 'Percakapan tanpa judul'}” dan seluruh pesannya akan dihapus permanen.</p>
                </div>
                <div className="flex justify-end gap-2">
                  <button autoFocus type="button" onClick={() => setThreadPendingDelete(null)} disabled={!!deletingThreadId} className="min-h-11 rounded-[var(--r-kontrol)] border border-[var(--garis)] px-4 text-sm font-medium text-[var(--tinta)] hover:bg-[var(--kertas)] disabled:opacity-50">Batal</button>
                  <button type="button" onClick={() => void handleDeleteThread()} disabled={!!deletingThreadId} data-ai-risk="destructive" className="min-h-11 rounded-[var(--r-kontrol)] bg-[var(--bahaya)] px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">{deletingThreadId ? 'Menghapus…' : 'Hapus percakapan'}</button>
                </div>
              </section>
            </div>
          )}

          {/* Banner Error */}
          {errorMsg && (
            <div className="bg-red-50 text-red-700 text-xs px-3 py-2 border-b border-red-200 flex justify-between items-center shrink-0">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                aria-label="Tutup pesan kesalahan"
                className="text-red-500 hover:text-red-800 font-bold ml-2 cursor-pointer"
              >
                &times;
              </button>
            </div>
          )}

          {/* Message List */}
          <MessageList
            messages={messages}
            isStreaming={isStreaming}
            routeSuggestions={routeSuggestions}
            onSelectSuggestion={(text) => handleSendMessage(text, [])}
          />

          {/* Composer */}
          <Composer
            onSendMessage={handleSendMessage}
            threadId={currentThreadId}
            disabled={isStreaming || !isOnline || isAssistantDisabled || isTurnLimitReached}
          />
        </div>
      )}
    </>
  )
}
