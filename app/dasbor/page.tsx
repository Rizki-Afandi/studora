'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Sparkles,
  BookOpen,
  CheckCircle2,
  Clock,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  FileText,
  Play,
  Calendar,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { DraftFrame } from '@/src/ui/domain/DraftFrame'
import { Highlight } from '@/src/ui/domain/Highlight'
import { MarginNote } from '@/src/ui/domain/MarginNote'
import { DeadlineHorizon, DeadlineItem } from '@/src/ui/domain/DeadlineHorizon'
import { WeeklyProgressChart } from '@/src/ui/domain/WeeklyProgressChart'
import { TargetRing } from '@/src/ui/domain/TargetRing'
import { ConsistencyHeatmap } from '@/src/ui/domain/ConsistencyHeatmap'
import { Button } from '@/src/ui/primitives/Button'

interface DashboardData {
  greeting_name: string
  stats: {
    materials_total: number
    materials_new_this_week: number
    tasks_open: number
    tasks_due_this_week: number
    study_minutes_this_week: number
    study_minutes_delta_vs_last_week: number
    progress_pct: number
    progress_status: string
  }
  today_sessions: Array<{
    id: string
    title: string
    course?: { name: string; color: string } | null
    start_at: string
    duration_minutes: number
    status: string
  }>
  upcoming_deadlines: DeadlineItem[]
  weekly_progress: {
    week_start: string
    days: Array<{ date: string; minutes: number }>
  }
  continue_learning?: {
    attempt_id: string
    quiz_id: string
    title: string
    answered: number
    total: number
  } | null
  recent_materials: Array<{
    id: string
    title: string
    course?: { name: string; color: string } | null
    size_bytes: number
    status: string
  }>
  recent_activity: Array<{
    id: number
    kind: string
    title: string
    detail: string | null
    action_label: string | null
    action_url: string | null
    created_at: string
  }>
  suggestions: Array<{
    id: string
    kind: string
    title: string
  }>
}

export default function DasborPage() {
  const router = useRouter()
  const { data: session, isPending: sessionPending } = useSession()

  usePageContext({
    route: '/dasbor',
    title: 'Dasbor Belajar',
    entityType: 'dashboard',
  })

  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchDashboard = useCallback(async () => {
    setError(null)
    try {
      const res = await fetch('/api/v1/dashboard')
      if (!res.ok) {
        throw new Error(`Gagal memuat dasbor (kode: ${res.status})`)
      }
      const json = await res.json()
      if (json.data) {
        setData(json.data)
      }
    } catch (err) {
      console.error(err)
      setError('Tidak dapat memuat data dasbor saat ini. Periksa koneksi Anda dan coba lagi.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (session?.user) {
      const timer = window.setTimeout(() => void fetchDashboard(), 0)
      return () => window.clearTimeout(timer)
    } else if (!sessionPending && !session?.user) {
      router.push('/login')
    }
  }, [session?.user, sessionPending, router, fetchDashboard])

  // Dapatkan sapaan berdasarkan jam lokal
  const getGreetingPeriod = () => {
    const hour = new Date().getHours()
    if (hour < 11) return 'Selamat pagi'
    if (hour < 15) return 'Selamat siang'
    if (hour < 18) return 'Selamat sore'
    return 'Selamat malam'
  }

  if (sessionPending || loading) {
    return (
      <div className="space-y-6 animate-pulse" data-ai-entity="dashboard-skeleton">
        {/* Skeleton Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
          <div className="space-y-2">
            <div className="h-7 w-64 bg-[var(--garis)]/60 rounded" />
            <div className="h-4 w-48 bg-[var(--garis)]/40 rounded" />
          </div>
          <div className="h-10 w-44 bg-[var(--garis)]/60 rounded-[var(--r-kontrol)]" />
        </div>

        {/* Skeleton Grid Bento */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="h-32 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)]" />
            <div className="h-44 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)]" />
            <div className="h-64 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)]" />
          </div>
          <div className="space-y-6">
            <div className="h-48 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)]" />
            <div className="h-48 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)]" />
          </div>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="p-8 my-10 max-w-lg mx-auto bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] text-center">
        <AlertCircle className="w-10 h-10 text-[var(--bahaya)] mx-auto mb-3" />
        <h2 className="text-base font-semibold text-[var(--tinta)] mb-2">Terjadi Kendala Memuat Data</h2>
        <p className="text-xs text-[var(--tinta-redup)] mb-6 leading-relaxed">
          {error || 'Data dasbor tidak dapat ditampilkan.'}
        </p>
        <Button variant="default" size="sm" onClick={() => { setLoading(true); void fetchDashboard() }}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Coba Lagi
        </Button>
      </div>
    )
  }

  const { stats, today_sessions, upcoming_deadlines, weekly_progress, continue_learning, recent_materials, suggestions } = data
  const greetingPeriod = getGreetingPeriod()
  const userName = data.greeting_name || 'Mahasiswa'

  return (
    <div data-ai-entity="dashboard" className="space-y-6">
      {/* 1. Header Dasbor: Sapaan Tenang + Fakta (AS-20) & Aksi Utama Tunggal (AS-28) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--garis)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--tinta)] tracking-tight">
            {greetingPeriod}, {userName}.
          </h1>
          <p className="text-xs sm:text-sm text-[var(--tinta-redup)] mt-1">
            {stats.tasks_due_this_week > 0 ? (
              <span>
                <strong className="text-[var(--tinta)] font-semibold">{stats.tasks_due_this_week} tugas</strong> jatuh tempo minggu ini.
              </span>
            ) : (
              'Tidak ada tugas mendesak minggu ini. Waktu yang baik untuk meninjau materi.'
            )}
          </p>
        </div>

        {/* Aksi Utama Tunggal Per Area (AS-28) */}
        <Link href="/workflows">
          <Button variant="default" size="md" className="w-full sm:w-auto shadow-sm">
            <Sparkles className="w-4 h-4 mr-2 text-white" />
            Mulai Ruang Kerja AI
          </Button>
        </Link>
      </div>

      {/* 2. Cakrawala Tenggat (P-04) - Strip 14 Hari */}
      <DeadlineHorizon
        deadlines={upcoming_deadlines}
        onSelectDeadline={(id) => router.push(`/tasks?focus=${id}`)}
      />

      {/* 3. Grid Bento Asimetris (P-03): Kolom Kiri/Tengah Utama + Kolom Kanan Analisis */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri / Tengah (2 Kolom): Rak Lanjutkan & Garis Waktu Hari Ini */}
        <div className="lg:col-span-2 space-y-6">
          {/* Pola P-02: Rak "Lanjutkan" */}
          <section data-ai-entity="continue-shelf" aria-labelledby="continue-heading">
            <h2 id="continue-heading" className="text-xs font-semibold text-[var(--tinta-redup)] uppercase tracking-wider mb-2">
              Lanjutkan Belajar
            </h2>

            {continue_learning ? (
              /* Hero Card Kuis Sedang Berjalan */
              <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] hover:border-[var(--biru-tinta)] transition-all">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-xs text-[var(--tosca)] font-bold uppercase tracking-wider">
                      Kuis Berjalan
                    </span>
                    <h3 className="text-base font-semibold text-[var(--tinta)]">
                      {continue_learning.title}
                    </h3>
                    <p className="text-xs text-[var(--tinta-redup)]">
                      Terselesaikan: <strong className="text-[var(--tinta)] tabular-nums">{continue_learning.answered}</strong> dari {continue_learning.total} pertanyaan
                    </p>
                  </div>
                  <Link href={`/quizzes/${continue_learning.quiz_id}`}>
                    <Button variant="default" size="sm">
                      <Play className="w-3.5 h-3.5 mr-1.5" />
                      Lanjutkan Kuis
                    </Button>
                  </Link>
                </div>
              </div>
            ) : recent_materials.length > 0 ? (
              /* Hero Card Materi Terakhir */
              <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] hover:border-[var(--biru-tinta)] transition-all">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--biru-tinta)] font-bold uppercase tracking-wider">
                        Materi Terakhir
                      </span>
                      {recent_materials[0].course && (
                        <span className="text-xs px-1.5 py-0.2 rounded-[var(--r-kontrol)] bg-[var(--kertas)] text-[var(--tinta-redup)] font-medium">
                          {recent_materials[0].course.name}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-[var(--tinta)]">
                      {recent_materials[0].title}
                    </h3>
                    <p className="text-xs text-[var(--tinta-redup)]">
                      Ukuran berkas: {(recent_materials[0].size_bytes / (1024 * 1024)).toFixed(1)} MB · Status: Siap
                    </p>
                  </div>
                  <Link href={`/pustaka/${recent_materials[0].id}`}>
                    <Button variant="outline" size="sm">
                      <BookOpen className="w-3.5 h-3.5 mr-1.5" />
                      Buka Materi
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] text-xs text-[var(--tinta-redup)]">
                Belum ada aktivitas belajar baru. Unggah berkas pertama Anda di <Link href="/pustaka" className="text-[var(--biru-tinta)] underline font-medium">Pustaka Materi</Link>.
              </div>
            )}
          </section>

          {/* Pola P-01: Garis Waktu "Hari Ini" */}
          <section data-ai-entity="today-timeline" aria-labelledby="today-heading">
            <div className="flex items-center justify-between mb-2">
              <h2 id="today-heading" className="text-xs font-semibold text-[var(--tinta-redup)] uppercase tracking-wider">
                Hari Ini (Garis Waktu)
              </h2>
              <Link href="/study-plans" className="text-xs text-[var(--biru-tinta)] hover:underline flex items-center gap-1 font-medium">
                Buka Perencana <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)] p-4 divide-y divide-[var(--garis)]">
              {today_sessions.length > 0 ? (
                today_sessions.map((session) => {
                  const startTime = new Date(session.start_at).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                  const isDraft = session.status === 'proposed' || session.status === 'draft'
                  const isCompleted = session.status === 'completed'

                  const content = (
                    <div
                      key={session.id}
                      data-ai-entity="session"
                      data-ai-id={session.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Waktu Jam Tabular */}
                        <span className="text-xs font-bold text-[var(--tinta)] tabular-nums w-12 shrink-0">
                          {startTime}
                        </span>

                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`text-sm font-semibold truncate ${isCompleted ? 'line-through text-[var(--tinta-redup)]' : 'text-[var(--tinta)]'}`}>
                              {session.title}
                            </span>
                            {session.course && (
                              <span className="text-xs text-[var(--tinta-redup)] px-1.5 py-0.2 rounded bg-[var(--kertas)] truncate max-w-[120px]">
                                {session.course.name}
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-[var(--tinta-redup)] flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {session.duration_minutes} menit
                          </span>
                        </div>
                      </div>

                      {/* Status / Aksi */}
                      <div>
                        {isCompleted ? (
                          <span className="text-xs text-[var(--tosca)] font-medium flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Selesai
                          </span>
                        ) : isDraft ? (
                          <span className="text-xs text-[var(--tosca)] font-semibold">
                            Usulan AI
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--tinta-redup)]">
                            Terjadwal
                          </span>
                        )}
                      </div>
                    </div>
                  )

                  return isDraft ? (
                    <DraftFrame key={session.id} label="Usulan" className="my-1">
                      {content}
                    </DraftFrame>
                  ) : (
                    content
                  )
                })
              ) : (
                <div className="py-6 text-center text-xs text-[var(--tinta-redup)] space-y-2">
                  <Calendar className="w-6 h-6 mx-auto text-[var(--tinta-redup)]/60" />
                  <p>Tidak ada sesi belajar terjadwal hari ini.</p>
                  <Link href="/study-plans" className="inline-block text-[var(--biru-tinta)] underline font-medium">
                    Atur jadwal belajar di Perencana
                  </Link>
                </div>
              )}
            </div>
          </section>

          {/* Pola P-05: Konsistensi 12 Minggu (Heatmap) */}
          <ConsistencyHeatmap
            days={weekly_progress.days}
            weeksCount={12}
          />
        </div>

        {/* Kolom Kanan: Visualisasi Ring Target, Kemajuan Mingguan & Catatan Asisten */}
        <div className="space-y-6">
          {/* Cincin Target (P-06) */}
          <TargetRing
            currentMinutes={stats.study_minutes_this_week}
            targetMinutes={600}
          />

          {/* Grafik Kemajuan Mingguan (Recharts) */}
          <WeeklyProgressChart
            days={weekly_progress.days}
            dailyLimitMinutes={120}
          />

          {/* Catatan Pinggir Asisten (P-17) */}
          {suggestions.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold text-[var(--tinta-redup)] uppercase tracking-wider">
                Saran Asisten AI
              </h2>
              {suggestions.map((sug) => (
                <MarginNote key={sug.id}>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-[var(--tinta)]">
                      {sug.title}
                    </p>
                    <Link
                      href="/workflows"
                      className="inline-flex items-center text-xs text-[var(--tosca)] hover:underline font-bold"
                    >
                      Buka di Ruang Kerja <ArrowRight className="w-3 h-3 ml-0.5" />
                    </Link>
                  </div>
                </MarginNote>
              ))}
            </div>
          )}

          {/* Ringkasan Pustaka Cepat */}
          <div className="p-4 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-panel)]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[var(--tinta)]">Pustaka Materi</span>
              <Link href="/pustaka" className="text-xs text-[var(--biru-tinta)] hover:underline">
                Lihat Semua
              </Link>
            </div>
            <div className="text-xs text-[var(--tinta-redup)]">
              Total <strong className="text-[var(--tinta)]">{stats.materials_total}</strong> dokumen terindeks,{' '}
              <strong className="text-[var(--tinta)]">{stats.materials_new_this_week}</strong> ditambahkan minggu ini.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
