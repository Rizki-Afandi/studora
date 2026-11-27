'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import {
  Settings,
  Lock,
  Sparkles,
  Bot,
  Bell,
  Calendar,
  Shield,
  Trash2,
  LogOut,
  Check,
  AlertCircle,
  Copy,
  RefreshCw,
  Eye,
} from 'lucide-react'
import { useSession, signOut } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Button } from '@/src/ui/primitives/Button'
import { Textarea } from '@/src/ui/primitives/Textarea'
import { Input } from '@/src/ui/primitives/Input'

function PengaturanContent() {
  const router = useRouter()
  const { data: authSession, isPending: sessionPending } = useSession()

  usePageContext({
    route: '/pengaturan',
    title: 'Pengaturan & Preferensi Sistem',
    entityType: 'dashboard',
  })

  const [loading, setLoading] = useState(true)
  const [savingSettings, setSavingSettings] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // AI Workflow Settings
  const [requireApproval, setRequireApproval] = useState(true)
  const [useOnlyMyMaterials, setUseOnlyMyMaterials] = useState(true)
  const [showAgentLog, setShowAgentLog] = useState(true)
  const [defaultOutputNote, setDefaultOutputNote] = useState('')

  // Assistant & UI Control Settings
  const [assistantEnabled, setAssistantEnabled] = useState(true)
  const [assistantConfirmAll, setAssistantConfirmAll] = useState(false)
  const [assistantUiControl, setAssistantUiControl] = useState(false)

  // System & Theme Settings
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('light')
  const [keepHistory, setKeepHistory] = useState(true)
  const [shareAnonymousUsage, setShareAnonymousUsage] = useState(false)

  // Notification Preferences
  const [notifWorkflowDone, setNotifWorkflowDone] = useState(true)
  const [notifReviewNeeded, setNotifReviewNeeded] = useState(true)
  const [notifTaskDue, setNotifTaskDue] = useState(true)
  const [notifStudyReminder, setNotifStudyReminder] = useState(true)
  const [notifEmailEnabled, setNotifEmailEnabled] = useState(false)

  // Calendar Feed
  const [calendarFeedUrl, setCalendarFeedUrl] = useState<string | null>(null)
  const [copiedCalendar, setCopiedCalendar] = useState(false)

  // Modals for Purge / Delete Data
  const [purgeModal, setPurgeModal] = useState<{ open: boolean; scope: 'content' | 'account' | null }>({
    open: false,
    scope: null,
  })
  const [confirmDeleteInput, setConfirmDeleteInput] = useState('')
  const [deletingData, setDeletingData] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true

    const loadSettings = async () => {
      try {
        const [resMe, resNotif] = await Promise.all([
          fetch('/api/v1/me'),
          fetch('/api/v1/me/notification-preferences'),
        ])

        if (resMe.ok && isMounted) {
          const jsonMe = await resMe.json()
          const data = jsonMe.data
          if (data?.settings) {
            setRequireApproval(data.settings.require_approval ?? true)
            setUseOnlyMyMaterials(data.settings.use_only_my_materials ?? true)
            setShowAgentLog(data.settings.show_agent_log ?? true)
            setDefaultOutputNote(data.settings.default_output_note || '')
            const savedTheme = data.settings.theme || 'light'
            setTheme(savedTheme)
            window.dispatchEvent(new CustomEvent('app-theme-change', { detail: savedTheme }))
            setKeepHistory(data.settings.keep_history ?? true)
            setShareAnonymousUsage(data.settings.share_anonymous_usage ?? false)
            setAssistantEnabled(data.settings.assistant_enabled ?? true)
            setAssistantConfirmAll(data.settings.assistant_confirm_all ?? false)
            setAssistantUiControl(data.settings.assistant_ui_control ?? false)
          }
          if (data?.calendar_feed_url) {
            setCalendarFeedUrl(data.calendar_feed_url)
          }
        }

        if (resNotif.ok && isMounted) {
          const jsonNotif = await resNotif.json()
          if (jsonNotif.data) {
            setNotifWorkflowDone(jsonNotif.data.workflow_done ?? true)
            setNotifReviewNeeded(jsonNotif.data.review_needed ?? true)
            setNotifTaskDue(jsonNotif.data.task_due ?? true)
            setNotifStudyReminder(jsonNotif.data.study_reminder ?? true)
            setNotifEmailEnabled(jsonNotif.data.email_enabled ?? false)
          }
        }
      } catch (err) {
        console.error('[Pengaturan] Gagal memuat data:', err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    if (authSession?.user) {
      loadSettings()
    } else if (!sessionPending) {
      router.replace('/login')
    }

    return () => {
      isMounted = false
    }
  }, [authSession, sessionPending, router])

  const handleSaveSettings = async (patch: Record<string, unknown>) => {
    setSavingSettings(true)
    setFeedback(null)

    try {
      const res = await fetch('/api/v1/me/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })

      if (res.ok) {
        setFeedback({
          type: 'success',
          message: 'Pengaturan sistem berhasil diperbarui.',
        })
        return true
      } else {
        const json = await res.json()
        setFeedback({
          type: 'error',
          message: json.error?.message || 'Gagal menyimpan pengaturan.',
        })
        return false
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Koneksi terputus. Pastikan perangkat Anda terhubung ke internet.',
      })
      return false
    } finally {
      setSavingSettings(false)
    }
  }

  const handleSaveNotifications = async (patch: Record<string, boolean>) => {
    setFeedback(null)
    try {
      const res = await fetch('/api/v1/me/notification-preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })

      if (res.ok) {
        setFeedback({
          type: 'success',
          message: 'Preferensi notifikasi berhasil disimpan.',
        })
      } else {
        const json = await res.json()
        setFeedback({
          type: 'error',
          message: json.error?.message || 'Gagal menyimpan preferensi notifikasi.',
        })
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Koneksi terputus. Silakan coba kembali.',
      })
    }
  }

  const handleThemeChange = async (nextTheme: 'light' | 'dark' | 'system') => {
    const previousTheme = theme
    setTheme(nextTheme)
    window.dispatchEvent(new CustomEvent('app-theme-change', { detail: nextTheme }))
    const saved = await handleSaveSettings({ theme: nextTheme })
    if (!saved) {
      setTheme(previousTheme)
      window.dispatchEvent(new CustomEvent('app-theme-change', { detail: previousTheme }))
    }
  }

  const handleGenerateCalendar = async () => {
    try {
      const res = await fetch('/api/v1/me/calendar-feed', { method: 'POST' })
      const json = await res.json()
      if (res.ok) {
        if (json.data?.feed_url) {
          setCalendarFeedUrl(json.data.feed_url)
          setFeedback({
            type: 'success',
            message: 'Tautan langganan kalender baru berhasil diterbitkan.',
          })
        }
      } else {
        setFeedback({ type: 'error', message: json.error?.message || 'Gagal membuat tautan kalender.' })
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Gagal membuat tautan kalender.',
      })
    }
  }

  const handleRevokeCalendar = async () => {
    try {
      const res = await fetch('/api/v1/me/calendar-feed', { method: 'DELETE' })
      const json = await res.json()
      if (res.ok) {
        setCalendarFeedUrl(null)
        setFeedback({
          type: 'success',
          message: 'Akses feed kalender berhasil dicabut.',
        })
      } else {
        setFeedback({ type: 'error', message: json.error?.message || 'Gagal mencabut akses kalender.' })
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Gagal mencabut akses kalender.',
      })
    }
  }

  const handleCopyCalendar = async () => {
    if (calendarFeedUrl) {
      try {
        await navigator.clipboard.writeText(calendarFeedUrl)
        setCopiedCalendar(true)
        setFeedback({ type: 'success', message: 'Tautan kalender berhasil disalin.' })
        setTimeout(() => setCopiedCalendar(false), 2000)
      } catch {
        setFeedback({ type: 'error', message: 'Tautan tidak dapat disalin. Pilih dan salin tautan dari kolom.' })
      }
    }
  }

  const handleExecuteDeleteData = async () => {
    if (confirmDeleteInput !== 'HAPUS') {
      setDeleteError('Ketik HAPUS persis untuk mengonfirmasi tindakan ini.')
      return
    }

    setDeletingData(true)
    setDeleteError(null)

    try {
      const res = await fetch('/api/v1/me/data', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirm: 'HAPUS',
          scope: purgeModal.scope || 'content',
        }),
      })

      if (res.ok) {
        if (purgeModal.scope === 'account') {
          await signOut()
          router.push('/login')
        } else {
          setPurgeModal({ open: false, scope: null })
          setConfirmDeleteInput('')
          setFeedback({
            type: 'success',
            message: 'Semua data belajar Anda telah dihapus secara bersih dari server.',
          })
        }
      } else {
        const json = await res.json()
        setDeleteError(json.error?.message || 'Gagal menghapus data.')
      }
    } catch {
      setDeleteError('Terjadi kesalahan jaringan.')
    } finally {
      setDeletingData(false)
    }
  }

  const handleLogout = async () => {
    await signOut()
    router.push('/login')
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)]" />
        <div className="h-64 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)]" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* 1. Header Pengaturan */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--tinta)] flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-[var(--biru-tinta)]" />
            <span>Pengaturan & Preferensi Sistem</span>
          </h1>
          <p className="text-xs text-[var(--tinta-redup)] mt-1">
            Konfigurasi persetujuan alur kerja AI, kontrol antarmuka, notifikasi, kalender, dan privasi akun Anda.
          </p>
        </div>
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <div
          role="status"
          className={`p-3 rounded-[var(--r-kontrol)] text-xs flex items-center gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <Check className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 2. Bagian: Alur Kerja AI & Otomasi */}
      <section className="bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[var(--garis)]">
          <Sparkles className="w-4 h-4 text-[var(--tosca)]" />
          <h2 className="text-sm font-bold text-[var(--tinta)]">Alur Kerja AI & Otomasi</h2>
        </div>

        <div className="space-y-4">
          {/* Require approval toggle */}
          <div className="flex items-start justify-between gap-4 p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span id="require-approval-label" className="text-xs font-semibold text-[var(--tinta)]">
                  Minta Persetujuan Sebelum Mengeksekusi Rencana
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--tinta-redup)] bg-[var(--halaman)] px-1.5 py-0.5 rounded border border-[var(--garis)]">
                  <Lock className="w-2.5 h-2.5" />
                  Terlindung
                </span>
              </div>
              <p className="text-xs text-[var(--tinta-redup)]">
                Jika aktif, alur kerja AI berhenti pada tahap rencana dan menunggu persetujuan eksplisit Anda sebelum membuat tugas, jadwal, atau artefak.
              </p>
            </div>
            <input
              type="checkbox"
              id="require-approval"
              aria-labelledby="require-approval-label"
              data-ai-risk="protected"
              checked={requireApproval}
              onChange={(e) => {
                const val = e.target.checked
                setRequireApproval(val)
                handleSaveSettings({ require_approval: val })
              }}
              className="mt-1 w-4 h-4 accent-[var(--biru-tinta)] cursor-pointer"
            />
          </div>

          {/* Use only my materials toggle */}
          <div className="flex items-start justify-between gap-4 p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span id="use-only-my-materials-label" className="text-xs font-semibold text-[var(--tinta)]">
                  Gunakan Hanya Materi yang Saya Unggah
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--tinta-redup)] bg-[var(--halaman)] px-1.5 py-0.5 rounded border border-[var(--garis)]">
                  <Lock className="w-2.5 h-2.5" />
                  Terlindung
                </span>
              </div>
              <p className="text-xs text-[var(--tinta-redup)]">
                Mencegah agen AI berspekulasi atau mencari materi di luar berkas kuliah yang telah Anda unggah ke Pustaka.
              </p>
            </div>
            <input
              type="checkbox"
              id="use-only-my-materials"
              aria-labelledby="use-only-my-materials-label"
              data-ai-risk="protected"
              checked={useOnlyMyMaterials}
              onChange={(e) => {
                const val = e.target.checked
                setUseOnlyMyMaterials(val)
                handleSaveSettings({ use_only_my_materials: val })
              }}
              className="mt-1 w-4 h-4 accent-[var(--biru-tinta)] cursor-pointer"
            />
          </div>

          {/* Show agent log toggle */}
          <div className="flex items-start justify-between gap-4 p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-[var(--tinta)] block">
                Tampilkan Catatan Aktivitas Internal Agen
              </span>
              <p className="text-xs text-[var(--tinta-redup)]">
                Menampilkan log langkah per langkah dan serah-terima antar agen pada linimasa Ruang Kerja AI.
              </p>
            </div>
            <input
              type="checkbox"
              id="show-agent-log"
              aria-label="Tampilkan catatan aktivitas internal agen"
              checked={showAgentLog}
              onChange={(e) => {
                const val = e.target.checked
                setShowAgentLog(val)
                handleSaveSettings({ show_agent_log: val })
              }}
              className="mt-1 w-4 h-4 accent-[var(--biru-tinta)] cursor-pointer"
            />
          </div>

          {/* Default output note textarea */}
          <div className="space-y-1.5 pt-2">
            <label htmlFor="default-note" className="text-xs font-semibold text-[var(--tinta)] block">
              Instruksi Bawaan untuk Hasil Belajar (Artefak & Kuis)
            </label>
            <Textarea
              id="default-note"
              data-ai-field="settings.default_output_note"
              value={defaultOutputNote}
              onChange={(e) => setDefaultOutputNote(e.target.value)}
              placeholder="Contoh: Format ringkasan dengan poin-poin utama dan sertakan contoh implementasi kode."
              rows={3}
              className="text-xs"
            />
            <div className="flex justify-end pt-1">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={savingSettings}
                onClick={() => handleSaveSettings({ default_output_note: defaultOutputNote })}
              >
                Simpan Instruksi Bawaan
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Bagian: Asisten AI & Pengendalian Layar (UI Bridge) */}
      <section className="bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[var(--garis)]">
          <Bot className="w-4 h-4 text-[var(--tosca)]" />
          <h2 className="text-sm font-bold text-[var(--tinta)]">Asisten AI & Pengendalian Layar</h2>
        </div>

        <div className="space-y-4">
          {/* Assistant enabled */}
          <div className="flex items-start justify-between gap-4 p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span id="assistant-enabled-label" className="text-xs font-semibold text-[var(--tinta)]">
                  Aktifkan Panel Asisten AI
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--tinta-redup)] bg-[var(--halaman)] px-1.5 py-0.5 rounded border border-[var(--garis)]">
                  <Lock className="w-2.5 h-2.5" />
                  Terlindung
                </span>
              </div>
              <p className="text-xs text-[var(--tinta-redup)]">
                Menyediakan asisten percakapan cerdas yang dapat membaca konteks halaman aktif dan menjawab pertanyaan perkuliahan.
              </p>
            </div>
            <input
              type="checkbox"
              id="assistant-enabled"
              aria-labelledby="assistant-enabled-label"
              data-ai-risk="protected"
              checked={assistantEnabled}
              onChange={(e) => {
                const val = e.target.checked
                setAssistantEnabled(val)
                handleSaveSettings({ assistant_enabled: val })
              }}
              className="mt-1 w-4 h-4 accent-[var(--biru-tinta)] cursor-pointer"
            />
          </div>

          {/* Assistant confirm all */}
          <div className="flex items-start justify-between gap-4 p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span id="assistant-confirm-all-label" className="text-xs font-semibold text-[var(--tinta)]">
                  Minta Konfirmasi untuk Setiap Tindakan AI
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--tinta-redup)] bg-[var(--halaman)] px-1.5 py-0.5 rounded border border-[var(--garis)]">
                  <Lock className="w-2.5 h-2.5" />
                  Terlindung
                </span>
              </div>
              <p className="text-xs text-[var(--tinta-redup)]">
                Asisten akan selalu menampilkan kartu persetujuan sebelum menjalankan tindakan pembuatan data apapun.
              </p>
            </div>
            <input
              type="checkbox"
              id="assistant-confirm-all"
              aria-labelledby="assistant-confirm-all-label"
              data-ai-risk="protected"
              checked={assistantConfirmAll}
              onChange={(e) => {
                const val = e.target.checked
                setAssistantConfirmAll(val)
                handleSaveSettings({ assistant_confirm_all: val })
              }}
              className="mt-1 w-4 h-4 accent-[var(--biru-tinta)] cursor-pointer"
            />
          </div>

          {/* Assistant UI control */}
          <div className="flex items-start justify-between gap-4 p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span id="assistant-ui-control-label" className="text-xs font-semibold text-[var(--tinta)]">
                  Izinkan Pengendalian Antarmuka Layar (UI Bridge)
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--tinta-redup)] bg-[var(--halaman)] px-1.5 py-0.5 rounded border border-[var(--garis)]">
                  <Lock className="w-2.5 h-2.5" />
                  Terlindung
                </span>
              </div>
              <p className="text-xs text-[var(--tinta-redup)]">
                Mengizinkan asisten menyoroti tombol navigasi dan mengisi kolom formulir draf secara langsung di layar Anda.
              </p>
            </div>
            <input
              type="checkbox"
              id="assistant-ui-control"
              aria-labelledby="assistant-ui-control-label"
              data-ai-risk="protected"
              checked={assistantUiControl}
              onChange={(e) => {
                const val = e.target.checked
                setAssistantUiControl(val)
                handleSaveSettings({ assistant_ui_control: val })
              }}
              className="mt-1 w-4 h-4 accent-[var(--biru-tinta)] cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* 4. Bagian: Tampilan & Tema */}
      <section className="bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[var(--garis)]">
          <Eye className="w-4 h-4 text-[var(--biru-tinta)]" />
          <h2 className="text-sm font-bold text-[var(--tinta)]">Tampilan</h2>
        </div>
        <div>
          <p id="theme-description" className="text-xs font-semibold text-[var(--tinta)]">Tema antarmuka</p>
          <p className="mt-1 text-xs text-[var(--tinta-redup)]">Pilih tampilan terang, gelap, atau ikuti pengaturan perangkat.</p>
        </div>
        <div role="group" aria-labelledby="theme-description" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            { value: 'light' as const, label: 'Terang', description: 'Latar terang' },
            { value: 'dark' as const, label: 'Gelap', description: 'Latar gelap' },
            { value: 'system' as const, label: 'Sistem', description: 'Ikuti perangkat' },
          ].map((option) => (
            <button key={option.value} type="button" disabled={savingSettings} aria-pressed={theme === option.value}
              data-ai-field="settings.theme" onClick={() => handleThemeChange(option.value)}
              className={`rounded-[var(--r-kontrol)] border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)] ${
                theme === option.value
                  ? 'border-[var(--biru-tinta)] bg-[var(--biru-tinta)]/5 text-[var(--biru-tinta)]'
                  : 'border-[var(--garis)] bg-[var(--kertas)] text-[var(--tinta)] hover:border-[var(--biru-tinta)]'
              }`}>
              <span className="block text-xs font-semibold">{option.label}</span>
              <span className="mt-0.5 block text-xs text-[var(--tinta-redup)]">{option.description}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Bagian: Notifikasi & Sinkronisasi Kalender */}
      <section className="bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[var(--garis)]">
          <Bell className="w-4 h-4 text-[var(--biru-tinta)]" />
          <h2 className="text-sm font-bold text-[var(--tinta)]">Notifikasi & Sinkronisasi Kalender</h2>
        </div>

        <div className="space-y-4">
          <div className="space-y-2.5">
            <span className="text-xs font-semibold text-[var(--tinta)] block">
              Pemberitahuan Aktivitas Belajar
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  id: 'notif-workflow',
                  label: 'Alur kerja AI selesai',
                  checked: notifWorkflowDone,
                  setter: setNotifWorkflowDone,
                  key: 'workflow_done',
                },
                {
                  id: 'notif-review',
                  label: 'Artefak membutuhkan peninjauan',
                  checked: notifReviewNeeded,
                  setter: setNotifReviewNeeded,
                  key: 'review_needed',
                },
                {
                  id: 'notif-task',
                  label: 'Tenggat tugas mendekat',
                  checked: notifTaskDue,
                  setter: setNotifTaskDue,
                  key: 'task_due',
                },
                {
                  id: 'notif-study',
                  label: 'Pengingat jadwal sesi belajar harian',
                  checked: notifStudyReminder,
                  setter: setNotifStudyReminder,
                  key: 'study_reminder',
                },
                {
                  id: 'notif-email',
                  label: 'Kirim salinan ringkasan via surel',
                  checked: notifEmailEnabled,
                  setter: setNotifEmailEnabled,
                  key: 'email_enabled',
                },
              ].map((item) => (
                <label
                  key={item.id}
                  className="flex items-center gap-2.5 p-2.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)] text-xs text-[var(--tinta)] cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    id={item.id}
                    checked={item.checked}
                    onChange={(e) => {
                      const val = e.target.checked
                      item.setter(val)
                      handleSaveNotifications({ [item.key]: val })
                    }}
                    className="w-3.5 h-3.5 accent-[var(--biru-tinta)]"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Kalender iCal Feed */}
          <div className="pt-3 border-t border-[var(--garis)] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--tinta)] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[var(--tosca)]" />
                Langganan Kalender Eksternal (iCal)
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-[var(--tinta-redup)] bg-[var(--kertas)] px-1.5 py-0.5 rounded border border-[var(--garis)]">
                <Lock className="w-2.5 h-2.5" />
                Terlindung
              </span>
            </div>
            <p className="text-xs text-[var(--tinta-redup)]">
              Sinkronkan jadwal tugas dan sesi belajar Anda ke Google Calendar, Apple Calendar, atau Microsoft Outlook secara otomatis.
            </p>

            {calendarFeedUrl ? (
              <div className="space-y-2">
                <div data-ai-hide="true" className="flex items-center gap-2">
                  <Input
                    readOnly
                    aria-label="Tautan rahasia langganan kalender"
                    value={calendarFeedUrl}
                    className="text-xs font-mono select-all bg-[var(--kertas)]"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    data-ai-risk="protected"
                    onClick={handleCopyCalendar}
                    className="shrink-0 gap-1.5"
                  >
                    {copiedCalendar ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCalendar ? 'Tersalin' : 'Salin'}</span>
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    data-ai-risk="protected"
                    onClick={handleGenerateCalendar}
                    className="text-xs gap-1.5"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Putar Ulang Token Kalender</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    data-ai-risk="protected"
                    onClick={handleRevokeCalendar}
                    className="text-xs text-[var(--bahaya)] hover:bg-red-50 gap-1.5"
                  >
                    <span>Cabut Akses Feed</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  data-ai-risk="protected"
                  onClick={handleGenerateCalendar}
                  className="gap-1.5 text-xs"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Terbitkan Tautan Langganan Kalender</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. Bagian: Privasi & Penggunaan Data */}
      <section className="bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-[var(--garis)]">
          <Shield className="w-4 h-4 text-[var(--tosca)]" />
          <h2 className="text-sm font-bold text-[var(--tinta)]">Privasi & Penggunaan Data</h2>
        </div>

        <div className="space-y-4">
          {/* Keep history toggle */}
          <div className="flex items-start justify-between gap-4 p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span id="keep-history-label" className="text-xs font-semibold text-[var(--tinta)]">
                  Simpan Riwayat Alur Kerja Saya
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--tinta-redup)] bg-[var(--halaman)] px-1.5 py-0.5 rounded border border-[var(--garis)]">
                  <Lock className="w-2.5 h-2.5" />
                  Terlindung
                </span>
              </div>
              <p className="text-xs text-[var(--tinta-redup)]">
                Menyimpan catatan riwayat eksekusi agen dan artefak agar dapat Anda tinjau kembali di masa depan.
              </p>
            </div>
            <input
              type="checkbox"
              id="keep-history"
              aria-labelledby="keep-history-label"
              data-ai-risk="protected"
              checked={keepHistory}
              onChange={(e) => {
                const val = e.target.checked
                setKeepHistory(val)
                handleSaveSettings({ keep_history: val })
              }}
              className="mt-1 w-4 h-4 accent-[var(--biru-tinta)] cursor-pointer"
            />
          </div>

          {/* Share anonymous usage toggle */}
          <div className="flex items-start justify-between gap-4 p-3 rounded-[var(--r-kontrol)] bg-[var(--kertas)] border border-[var(--garis)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span id="share-usage-label" className="text-xs font-semibold text-[var(--tinta)]">
                  Bagikan Data Penggunaan Anonim
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--tinta-redup)] bg-[var(--halaman)] px-1.5 py-0.5 rounded border border-[var(--garis)]">
                  <Lock className="w-2.5 h-2.5" />
                  Terlindung
                </span>
              </div>
              <p className="text-xs text-[var(--tinta-redup)]">
                Membantu tim pengembang meningkatkan performa model AI tanpa menyertakan berkas kuliah atau identitas Anda.
              </p>
            </div>
            <input
              type="checkbox"
              id="share-usage"
              aria-labelledby="share-usage-label"
              data-ai-risk="protected"
              checked={shareAnonymousUsage}
              onChange={(e) => {
                const val = e.target.checked
                setShareAnonymousUsage(val)
                handleSaveSettings({ share_anonymous_usage: val })
              }}
              className="mt-1 w-4 h-4 accent-[var(--biru-tinta)] cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* 7. Bagian: Pengelolaan Akun & Zona Bahaya (Protected) */}
      <section
        data-ai-risk="protected"
        className="bg-red-50/40 rounded-[var(--r-panel)] border border-red-200 p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-red-200">
          <div className="flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-[var(--bahaya)]" />
            <h2 className="text-sm font-bold text-[var(--bahaya)]">Pengelolaan Akun & Zona Bahaya</h2>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-red-700 bg-red-100 px-2 py-0.5 rounded font-semibold">
            <Lock className="w-3 h-3" />
            Area Terlindung AI
          </span>
        </div>

        <p className="text-xs text-[var(--tinta-redup)]">
          Tindakan pada area ini bersifat sensitif dan tidak dapat dibatalkan. Agen AI tidak memiliki akses untuk menyentuh kontrol di area ini.
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-[var(--r-kontrol)] bg-white border border-red-100">
          <div>
            <h3 className="text-xs font-bold text-[var(--tinta)]">Hapus Semua Data Belajar</h3>
            <p className="text-xs text-[var(--tinta-redup)] mt-0.5">
              Menghapus seluruh berkas pustaka, tugas, jadwal, dan kuis Anda, namun akun tetap aktif.
            </p>
          </div>
          <Button
            type="button"
            variant="danger"
            size="sm"
            data-ai-risk="destructive"
            onClick={() => {
              setPurgeModal({ open: true, scope: 'content' })
              setConfirmDeleteInput('')
              setDeleteError(null)
            }}
            className="shrink-0"
          >
            Hapus Semua Data
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-4 rounded-[var(--r-kontrol)] bg-white border border-red-100">
          <div>
            <h3 className="text-xs font-bold text-[var(--bahaya)]">Hapus Akun Permanen</h3>
            <p className="text-xs text-[var(--tinta-redup)] mt-0.5">
              Menghapus profil pengguna, kredensial masuk, dan seluruh data tanpa kemungkinan pemulihan.
            </p>
          </div>
          <Button
            type="button"
            variant="danger"
            size="sm"
            data-ai-risk="destructive"
            onClick={() => {
              setPurgeModal({ open: true, scope: 'account' })
              setConfirmDeleteInput('')
              setDeleteError(null)
            }}
            className="shrink-0"
          >
            Hapus Akun
          </Button>
        </div>

        <div className="pt-2 flex justify-start">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            data-ai-risk="protected"
            onClick={handleLogout}
            className="gap-2 text-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar dari Sesi Studora</span>
          </Button>
        </div>
      </section>

      {/* Modal Dialog Konfirmasi Hapus Data / Akun */}
      {purgeModal.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-[var(--halaman)] rounded-[var(--r-panel)] border border-red-200 p-6 max-w-md w-full shadow-xl space-y-4">
            <div className="flex items-center gap-2 text-[var(--bahaya)]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h3 id="dialog-title" className="text-base font-bold text-[var(--tinta)]">
                {purgeModal.scope === 'account'
                  ? 'Konfirmasi Hapus Akun Permanen'
                  : 'Konfirmasi Hapus Seluruh Data Belajar'}
              </h3>
            </div>

            <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
              {purgeModal.scope === 'account'
                ? 'Tindakan ini akan menghapus akun dan seluruh data belajar Anda secara permanen. Anda akan segera dikeluarkan dari sesi.'
                : 'Tindakan ini akan membersihkan semua dokumen materi, tugas, kuis, dan alur kerja Anda dari basis data server.'}
            </p>

            <div className="p-3 bg-red-50 rounded-[var(--r-kontrol)] border border-red-200 text-xs text-red-800">
              Ketik <span className="font-mono font-bold">HAPUS</span> pada kolom di bawah untuk melanjutkan:
            </div>

            <Input
              value={confirmDeleteInput}
              onChange={(e) => setConfirmDeleteInput(e.target.value)}
              placeholder="Ketik HAPUS"
              className="text-center font-mono tracking-wider font-bold text-sm"
              autoFocus
            />

            {deleteError && (
              <p className="text-xs text-red-600 font-medium">{deleteError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setPurgeModal({ open: false, scope: null })}
                disabled={deletingData}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                data-ai-risk="destructive"
                disabled={confirmDeleteInput !== 'HAPUS' || deletingData}
                onClick={handleExecuteDeleteData}
              >
                {deletingData ? 'Menghapus...' : 'Konfirmasi Hapus'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function PengaturanPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--tinta-redup)]">Memuat pengaturan...</div>}>
      <PengaturanContent />
    </Suspense>
  )
}
