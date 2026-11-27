'use client'

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react'
import Link from 'next/link'
import {
  Clock,
  Check,
  AlertTriangle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Trash2,
} from 'lucide-react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  DragEndEvent,
} from '@dnd-kit/core'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { DraftFrame } from '@/src/ui/domain/DraftFrame'
import { Highlight } from '@/src/ui/domain/Highlight'
import { EmptyState } from '@/src/ui/domain/EmptyState'
import { Button } from '@/src/ui/primitives/Button'
import { Input } from '@/src/ui/primitives/Input'
import { DeleteConfirmDialog } from '@/src/ui/domain/DeleteConfirmDialog'

interface SessionItem {
  id: string
  title: string
  notes?: string | null
  kind: string
  start_at: string
  duration_minutes: number
  status: string
  over_daily_limit?: boolean
}

interface DayColumn {
  date: string
  day_index: number
  total_minutes: number
  over_limit: boolean
  sessions: SessionItem[]
}

interface PlanDetail {
  id: string
  title: string
  status: string
  course?: { name: string } | null
  daily_limit_minutes: number
  days: DayColumn[]
  summary?: {
    sessions_count: number
    total_minutes: number
    daily_limit_minutes: number
  }
  flags?: Array<{ id: string; code: string; message: string; status: string }>
}

function PerencanaContent() {
  const { data: session } = useSession()

  usePageContext({
    route: '/perencana',
    title: 'Perencana Belajar',
    entityType: 'study_plan',
  })

  const [plans, setPlans] = useState<Array<{ id: string; title: string; status: string }>>([])
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
  const selectedPlanIdRef = useRef<string | null>(null)
  const [planDetail, setPlanDetail] = useState<PlanDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [isApproving, setIsApproving] = useState(false)
  const [reviewRequired, setReviewRequired] = useState(false)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [visibleWeek, setVisibleWeek] = useState(0)
  const [editingSession, setEditingSession] = useState<SessionItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [editStartAt, setEditStartAt] = useState('')
  const [editDuration, setEditDuration] = useState('')
  const [savingSession, setSavingSession] = useState(false)
  const [planToDelete, setPlanToDelete] = useState<{ id: string; title: string } | null>(null)
  const [sessionToDelete, setSessionToDelete] = useState<SessionItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  )

  const loadPlanDetail = useCallback(async (planId: string) => {
    setDetailLoading(true)
    try {
      const res = await fetch(`/api/v1/study-plans/${planId}`)
      if (res.ok) {
        const json = await res.json()
        if (json.data) {
          setPlanDetail(json.data)
        }
      } else {
        setPlanDetail(null)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const loadPlans = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/study-plans')
      if (res.ok) {
        const json = await res.json()
        if (Array.isArray(json.data) && json.data.length > 0) {
          setPlans(json.data)
          const currentPlanId = selectedPlanIdRef.current
          const targetId = json.data.some((plan: { id: string }) => plan.id === currentPlanId)
            ? currentPlanId!
            : json.data[0].id
          if (targetId !== currentPlanId) setVisibleWeek(0)
          selectedPlanIdRef.current = targetId
          setSelectedPlanId(targetId)
          await loadPlanDetail(targetId)
        } else {
          setPlans([])
          selectedPlanIdRef.current = null
          setSelectedPlanId(null)
          setPlanDetail(null)
        }
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [loadPlanDetail])

  useEffect(() => {
    if (!session?.user) return
    const timer = window.setTimeout(() => void loadPlans(), 0)
    return () => window.clearTimeout(timer)
  }, [session?.user, loadPlans])

  const handleSelectPlan = (id: string) => {
    selectedPlanIdRef.current = id
    setSelectedPlanId(id)
    setVisibleWeek(0)
    setReviewRequired(false)
    void loadPlanDetail(id)
  }

  const handleDeletePlan = async () => {
    if (!planToDelete || isDeleting) return
    setIsDeleting(true)
    try {
      const res = await fetch(`/api/v1/study-plans/${planToDelete.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error?.message || 'Rencana belajar gagal dihapus.')
      const remaining = plans.filter((plan) => plan.id !== planToDelete.id)
      setPlans(remaining)
      setPlanToDelete(null)
      setActionMessage('Rencana dihapus. Tugas terkait tetap tersimpan di daftar tugas Anda.')
      if (selectedPlanId === planToDelete.id) {
        const nextPlanId = remaining[0]?.id || null
        selectedPlanIdRef.current = nextPlanId
        setSelectedPlanId(nextPlanId)
        setPlanDetail(null)
        setVisibleWeek(0)
        if (nextPlanId) await loadPlanDetail(nextPlanId)
      }
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Rencana belajar gagal dihapus.')
      setPlanToDelete(null)
    } finally {
      setIsDeleting(false)
    }
  }

  const handleDeleteSession = async () => {
    if (!sessionToDelete || isDeleting) return
    setIsDeleting(true)
    try {
      const res = await fetch(`/api/v1/study-sessions/${sessionToDelete.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error?.message || 'Sesi belajar gagal dihapus.')
      setSessionToDelete(null)
      setActionMessage('Sesi belajar dan tugas yang terhubung telah dihapus.')
      if (selectedPlanId) await loadPlanDetail(selectedPlanId)
      void loadPlans()
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Sesi belajar gagal dihapus.')
      setSessionToDelete(null)
    } finally {
      setIsDeleting(false)
    }
  }

  // Setujui rencana belajar -> Mengubah sesi menjadi scheduled dan membuat tugas terkait
  const handleApprovePlan = async () => {
    if (!selectedPlanId) return
    setIsApproving(true)
    try {
      const res = await fetch(`/api/v1/study-plans/${selectedPlanId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: reviewRequired }),
      })
      const result = await res.json()
      if (res.ok) {
        setReviewRequired(false)
        setActionMessage(`Rencana disetujui. ${result.data?.tasks_created ?? 0} tugas terkait ditambahkan.`)
        void loadPlanDetail(selectedPlanId)
        void loadPlans()
      } else {
        if (result.error?.code === 'REVIEW_REQUIRED') setReviewRequired(true)
        setActionMessage(result.error?.message || 'Rencana belum dapat disetujui.')
      }
    } catch (err) {
      console.error(err)
      setActionMessage('Rencana belum dapat disetujui. Periksa koneksi lalu coba lagi.')
    } finally {
      setIsApproving(false)
    }
  }

  const moveSessionToDate = async (sessionId: string, targetDateStr: string) => {
    if (!planDetail) return
    try {
      const session = planDetail.days.flatMap((day) => day.sessions).find((item) => item.id === sessionId)
      if (!session || session.start_at.slice(0, 10) === targetDateStr) return
      const newStartAt = replaceIsoDate(session.start_at, targetDateStr)
      const response = await fetch(`/api/v1/study-sessions/${sessionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ start_at: newStartAt }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error?.message || 'Sesi gagal dipindahkan.')
      await loadPlanDetail(planDetail.id)
      setReviewRequired(false)
      setActionMessage('Sesi berhasil dipindahkan.')
    } catch (err) {
      console.error(err)
      setActionMessage(err instanceof Error ? err.message : 'Sesi gagal dipindahkan.')
    }
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (over) void moveSessionToDate(String(active.id), String(over.id))
  }

  const startEditSession = (session: SessionItem) => {
    setEditingSession(session)
    setEditTitle(session.title)
    setEditNotes(session.notes || '')
    setEditStartAt(toLocalDateTimeInput(session.start_at))
    setEditDuration(String(session.duration_minutes))
  }

  const saveSession = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editingSession || !editTitle.trim() || savingSession) return
    setSavingSession(true)
    try {
      const response = await fetch(`/api/v1/study-sessions/${editingSession.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          notes: editNotes,
          start_at: new Date(editStartAt).toISOString(),
          duration_minutes: Number(editDuration),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error?.message || 'Perubahan sesi gagal disimpan.')
      setEditingSession(null)
      setReviewRequired(false)
      setActionMessage('Perubahan sesi berhasil disimpan.')
      if (planDetail) await loadPlanDetail(planDetail.id)
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Perubahan sesi gagal disimpan.')
    } finally {
      setSavingSession(false)
    }
  }

  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
  const visibleDays = planDetail?.days.slice(visibleWeek * 7, visibleWeek * 7 + 7) || []
  const maxWeek = Math.max(0, Math.ceil((planDetail?.days.length || 0) / 7) - 1)

  return (
    <div data-ai-entity="study-planner-page" className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight">
            Perencana Belajar
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            Atur ritme harian dan jadwal sesi belajar terstruktur Anda.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {planDetail?.status === 'draft' && (
            <Button
              type="button"
              variant="default"
              size="md"
              disabled={isApproving}
              onClick={handleApprovePlan}
              className="shadow-sm"
            >
              {isApproving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                  Menyetujui...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 mr-1.5" />
                  {reviewRequired ? 'Setujui meski melewati batas' : 'Setujui & Tambahkan ke Kalender'}
                </>
              )}
            </Button>
          )}

          <Link href="/ruang-kerja">
            <Button variant="outline" size="md">
              <Sparkles className="w-4 h-4 mr-1.5 text-[var(--tosca)]" />
              Susun Rencana Baru
            </Button>
          </Link>
        </div>
      </div>

      {actionMessage && (
        <div role="status" aria-live="polite" className="p-3 bg-[var(--halaman)] border border-[var(--garis)] text-[var(--tinta)] text-xs rounded-[var(--r-kontrol)] flex items-center justify-between">
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold"
          >
            &times;
          </button>
        </div>
      )}

      {/* Pemilihan Rencana Belajar jika ada beberapa */}
      {plans.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs font-semibold text-[var(--tinta-redup)] shrink-0">
            Pilih Rencana:
          </span>
          {plans.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPlan(p.id)}
              className={`px-3 py-1 rounded-[var(--r-kontrol)] text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                selectedPlanId === p.id
                  ? 'bg-[var(--biru-tinta)] text-white'
                  : 'bg-[var(--halaman)] border border-[var(--garis)] text-[var(--tinta-redup)] hover:text-[var(--tinta)]'
              }`}
            >
              {p.title} ({p.status === 'draft' ? 'Draf Usulan' : 'Disetujui'})
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan grid kalender rencana belajar Anda...
        </div>
      ) : detailLoading && !planDetail ? (
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">Memuat detail rencana...</div>
      ) : !planDetail ? (
        <EmptyState
          title="Belum Ada Rencana Belajar"
          description="Rancang rencana belajar adaptif dengan bantuan Agen AI di Ruang Kerja untuk mengatur jadwal harian Anda."
          actionLabel="Buat Rencana di Ruang Kerja"
          actionHref="/ruang-kerja"
        />
      ) : (
        /* Pola P-09: Grid Minggu + Seret */
        <div className="space-y-4">
          {/* Header Rencana & Status */}
          <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[var(--tinta)]">
                  {planDetail.title}
                </h2>
                {planDetail.status === 'draft' ? (
                  <Highlight tone="kuning" className="text-xs px-1.5 py-0 font-bold">
                    Draf Usulan AI
                  </Highlight>
                ) : (
                  <Highlight tone="hijau" className="text-xs px-1.5 py-0 font-bold">
                    Jadwal Aktif
                  </Highlight>
                )}
              </div>
              <p className="text-xs text-[var(--tinta-redup)]">
                Batas harian: <strong className="text-[var(--tinta)]">{planDetail.daily_limit_minutes} menit</strong> ({Math.round(planDetail.daily_limit_minutes / 60)} jam) per hari
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-[var(--tinta-redup)]">
                {planDetail.status === 'draft'
                  ? 'Sesi bergaris putus-putus merupakan usulan AI yang siap disetujui.'
                  : 'Sesi bergaris solid telah dijadwalkan ke kalender belajar.'}
              </p>
              <button type="button" onClick={() => setPlanToDelete({ id: planDetail.id, title: planDetail.title })}
                data-ai-risk="destructive" aria-label={`Hapus rencana ${planDetail.title}`}
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[var(--r-kontrol)] px-3 text-xs font-medium text-[var(--tinta-redup)] hover:bg-red-50 hover:text-[var(--bahaya)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
                <Trash2 className="h-4 w-4" /> Hapus rencana
              </button>
            </div>
          </div>

          {planDetail.days.some((day) => day.over_limit) && (
            <div role="alert" className="p-3 rounded-[var(--r-kontrol)] border border-[var(--bahaya)]/40 bg-red-50 text-xs text-[var(--bahaya)]">
              Beban belajar melewati batas harian. Pindahkan atau ubah durasi sesi sebelum menyetujui rencana.
            </div>
          )}

          {(planDetail.flags || []).filter((flag) => flag.status === 'open').map((flag) => (
            <div key={flag.id} role="alert" className="p-3 rounded-[var(--r-kontrol)] border border-[var(--stabilo-jambu)]/50 bg-[var(--halaman)] text-xs text-[var(--tinta)]">
              {flag.message}
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-1 text-xs text-[var(--tinta-redup)]">
            <span><strong className="text-[var(--tinta)]">{planDetail.summary?.sessions_count ?? planDetail.days.reduce((count, day) => count + day.sessions.length, 0)}</strong> sesi</span>
            <span><strong className="text-[var(--tinta)]">{formatDuration(planDetail.summary?.total_minutes ?? planDetail.days.reduce((total, day) => total + day.total_minutes, 0))}</strong> total belajar</span>
            <span>{planDetail.days.length} hari</span>
          </div>

          {/* DND Context Grid 7 Hari */}
          {planDetail.days.length > 7 && (
            <div className="flex items-center justify-between">
              <Button type="button" variant="outline" size="sm" disabled={visibleWeek === 0}
                onClick={() => setVisibleWeek((week) => Math.max(0, week - 1))}>
                <ChevronLeft className="h-3.5 w-3.5" /> Minggu sebelumnya
              </Button>
              <span className="text-xs font-medium text-[var(--tinta-redup)]">
                Minggu {visibleWeek + 1} dari {maxWeek + 1}
              </span>
              <Button type="button" variant="outline" size="sm" disabled={visibleWeek === maxWeek}
                onClick={() => setVisibleWeek((week) => Math.min(maxWeek, week + 1))}>
                Minggu berikutnya <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              {visibleDays.map((day) => {
                const dayDate = new Date(day.date + 'T00:00:00')
                const dayName = isNaN(dayDate.getTime()) ? '' : dayNames[dayDate.getDay()]
                const isOverLimit = day.over_limit

                return (
                  <DroppableDay
                    key={day.date}
                    id={day.date}
                    data-ai-entity="planner-day"
                    className={`p-3 bg-[var(--halaman)] border rounded-[var(--r-panel)] flex flex-col justify-between min-h-[380px] transition-all ${
                      isOverLimit ? 'border-[var(--stabilo-jambu)]/80 ring-1 ring-[var(--stabilo-jambu)]/50' : 'border-[var(--garis)]'
                    }`}
                  >
                    {/* Header Hari */}
                    <div>
                      <div className="flex items-center justify-between pb-2 border-b border-[var(--garis)] mb-3">
                        <div>
                          <span className="text-xs font-bold text-[var(--tinta-redup)] block">
                            {dayName}
                          </span>
                          <span className="text-xs font-bold text-[var(--tinta)] tabular-nums">
                            {dayDate.getDate()} {dayDate.toLocaleDateString('id-ID', { month: 'short' })}
                          </span>
                        </div>
                        <span className="text-xs text-[var(--tinta-redup)] tabular-nums">
                          {day.total_minutes}m
                        </span>
                      </div>

                      {/* Peringatan Melebihi Batas Harian (Batas Tegas) */}
                      {isOverLimit && (
                        <div className="mb-2 p-1.5 rounded-[var(--r-kontrol)] bg-red-50 text-xs text-[var(--bahaya)] font-semibold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>Melebihi batas {Math.round(planDetail.daily_limit_minutes / 60)} jam</span>
                        </div>
                      )}

                      <div className="mb-3" aria-label={`Beban belajar ${day.total_minutes} dari batas ${planDetail.daily_limit_minutes} menit`}>
                        <div className="h-1.5 rounded-full bg-[var(--garis)] overflow-hidden">
                          <div className={`h-full rounded-full ${isOverLimit ? 'bg-[var(--bahaya)]' : 'bg-[var(--tosca)]'}`}
                            style={{ width: `${Math.min(100, Math.round((day.total_minutes / planDetail.daily_limit_minutes) * 100))}%` }} />
                        </div>
                        <div className="mt-1 flex justify-between text-xs text-[var(--tinta-redup)]">
                          <span>{day.total_minutes} menit terjadwal</span><span>Batas {planDetail.daily_limit_minutes} mnt</span>
                        </div>
                      </div>

                      {/* Daftar Sesi pada Hari Ini */}
                      <div className="space-y-2.5">
                        {day.sessions.map((session) => {
                          const timeStr = new Date(session.start_at).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                          const isProposed = session.status === 'proposed' || planDetail.status === 'draft'

                          const sessionCard = (
                            <DraggableSession key={session.id} id={session.id}>
                            <div
                              data-ai-entity="study_session"
                              data-ai-id={session.id}
                              className="p-2.5 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-xs space-y-1 hover:shadow-xs transition"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-xs text-[var(--biru-tinta)] tabular-nums">
                                  {timeStr}
                                </span>
                                <span className="text-xs text-[var(--tinta-redup)] flex items-center gap-0.5">
                                  <Clock className="w-3 h-3" />
                                  {session.duration_minutes}m
                                </span>
                              </div>

                              <h4 className="font-semibold text-xs text-[var(--tinta)] line-clamp-2 leading-snug">
                                {session.title}
                              </h4>

                              <div className="pt-1 flex items-center justify-between gap-1">
                                <label className="sr-only" htmlFor={`move-${session.id}`}>Pindahkan sesi {session.title}</label>
                                <select id={`move-${session.id}`} value={day.date}
                                  onChange={(event) => void moveSessionToDate(session.id, event.target.value)}
                                  className="min-w-0 max-w-full rounded border border-[var(--garis)] bg-[var(--halaman)] px-1 py-1 text-xs text-[var(--tinta)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
                                  <option value={day.date}>Pindahkan ke hari…</option>
                                  {planDetail.days.filter((targetDay) => targetDay.date !== day.date).map((targetDay) => (
                                    <option key={targetDay.date} value={targetDay.date}>
                                      {new Date(`${targetDay.date}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
                                    </option>
                                  ))}
                                </select>
                                <button type="button" onClick={() => startEditSession(session)}
                                  aria-label={`Ubah sesi: ${session.title}`}
                                  className="shrink-0 rounded px-1.5 py-1 text-xs text-[var(--biru-tinta)] hover:bg-[var(--halaman)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
                                  Ubah
                                </button>
                                <button type="button" onClick={() => setSessionToDelete(session)}
                                  data-ai-risk="destructive" aria-label={`Hapus sesi: ${session.title}`} title="Hapus sesi belajar"
                                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--r-kontrol)] text-[var(--tinta-redup)] hover:bg-red-50 hover:text-[var(--bahaya)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                            </DraggableSession>
                          )

                          return isProposed ? (
                            <DraftFrame key={session.id} label="Usulan" className="my-1">
                              {sessionCard}
                            </DraftFrame>
                          ) : (
                            sessionCard
                          )
                        })}

                        {day.sessions.length === 0 && (
                          <div className="py-8 text-center text-xs text-[var(--tinta-redup)] border border-dashed border-[var(--garis)]/60 rounded-[var(--r-kontrol)]">
                            Kosong
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Footer Garis Batas Harian */}
                    <div className="pt-2 mt-3 border-t border-dashed border-[var(--garis)] text-xs text-[var(--tinta-redup)] text-center">
                      Batas: {planDetail.daily_limit_minutes}m
                    </div>
                  </DroppableDay>
                )
              })}
            </div>
          </DndContext>

          {editingSession && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
              <form onSubmit={saveSession} role="dialog" aria-modal="true" aria-labelledby="edit-session-title"
                className="w-full max-w-md space-y-4 rounded-[var(--r-panel)] border border-[var(--garis)] bg-[var(--halaman)] p-5 shadow-xl">
                <h2 id="edit-session-title" className="text-sm font-bold text-[var(--tinta)]">Ubah Sesi Belajar</h2>
                <label className="block space-y-1 text-xs font-medium text-[var(--tinta)]">
                  Judul sesi
                  <Input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} required maxLength={200} />
                </label>
                <label className="block space-y-1 text-xs font-medium text-[var(--tinta)]">
                  Tanggal dan waktu
                  <Input type="datetime-local" value={editStartAt} onChange={(event) => setEditStartAt(event.target.value)} required />
                </label>
                <label className="block space-y-1 text-xs font-medium text-[var(--tinta)]">
                  Durasi (menit)
                  <Input type="number" min={5} max={480} step={5} value={editDuration} onChange={(event) => setEditDuration(event.target.value)} required />
                </label>
                <label className="block space-y-1 text-xs font-medium text-[var(--tinta)]">
                  Catatan
                  <textarea value={editNotes} onChange={(event) => setEditNotes(event.target.value)} rows={3}
                    className="w-full rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 text-sm text-[var(--tinta)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]" />
                </label>
                <div className="flex justify-end gap-2 border-t border-[var(--garis)] pt-3">
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditingSession(null)}>Batal</Button>
                  <Button type="submit" size="sm" disabled={savingSession || !editTitle.trim()}>{savingSession ? 'Menyimpan...' : 'Simpan Perubahan'}</Button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
      {planToDelete && <DeleteConfirmDialog title="Hapus rencana belajar?" description={`“${planToDelete.title}” dan sesi-sesi di dalamnya akan dihapus dari kalender. Tugas terkait tetap tersimpan di daftar tugas.`} confirmLabel="Hapus rencana" isDeleting={isDeleting} onCancel={() => setPlanToDelete(null)} onConfirm={() => void handleDeletePlan()} />}
      {sessionToDelete && <DeleteConfirmDialog title="Hapus sesi belajar?" description={`Sesi “${sessionToDelete.title}” dan tugas yang terhubung dengannya akan dihapus.`} confirmLabel="Hapus sesi" isDeleting={isDeleting} onCancel={() => setSessionToDelete(null)} onConfirm={() => void handleDeleteSession()} />}
    </div>
  )
}

function DroppableDay({
  id,
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { id: string; children: React.ReactNode }) {
  const { isOver, setNodeRef } = useDroppable({ id })
  return (
    <div ref={setNodeRef} id={id} {...props}
      className={`${className || ''} ${isOver ? 'ring-2 ring-[var(--biru-tinta)]' : ''}`}>
      {children}
    </div>
  )
}

function DraggableSession({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id })
  const style: React.CSSProperties = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    opacity: isDragging ? 0.45 : 1,
  }
  return (
    <div ref={setNodeRef} style={style}>
      <button type="button" {...listeners} {...attributes}
        aria-label="Seret sesi untuk memindahkannya ke hari lain"
        className="mb-1 inline-flex touch-none cursor-grab items-center gap-1 rounded px-1 py-0.5 text-xs text-[var(--tinta-redup)] hover:bg-[var(--halaman)] active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]">
        <span aria-hidden="true">⠿</span> Pindahkan
      </button>
      {children}
    </div>
  )
}

function replaceIsoDate(dateTime: string, targetDate: string) {
  return `${targetDate}T${dateTime.slice(11, 23)}Z`
}

function toLocalDateTimeInput(value: string) {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (!hours) return `${remainingMinutes} menit`
  return remainingMinutes ? `${hours} jam ${remainingMinutes} menit` : `${hours} jam`
}

export default function PerencanaPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-xs text-[var(--tinta-redup)] animate-pulse">
          Menyiapkan kalender perencana belajar...
        </div>
      }
    >
      <PerencanaContent />
    </Suspense>
  )
}
