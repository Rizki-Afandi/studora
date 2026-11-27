'use client'

import React, { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  GraduationCap,
  Award,
  Sparkles,
  Settings,
  HardDrive,
  BarChart3,
  Check,
  Plus,
  X,
  AlertCircle,
} from 'lucide-react'
import { useSession } from '@/lib/auth-client'
import { usePageContext } from '@/bridge'
import { Button } from '@/src/ui/primitives/Button'
import { Input } from '@/src/ui/primitives/Input'
import { Badge } from '@/src/ui/primitives/Badge'
import { Highlight } from '@/src/ui/domain/Highlight'
import { ConsistencyHeatmap } from '@/src/ui/domain/ConsistencyHeatmap'

interface Course {
  id: string
  name: string
}

interface UserUsage {
  storage: {
    used_bytes: number
    quota_bytes: number
  }
  runs_today: {
    used: number
    limit: number
  }
  llm_tokens_month: number
}

interface HeatmapDay {
  date: string
  minutes: number
}

function ProfilContent() {
  const router = useRouter()
  const { data: authSession, isPending: sessionPending } = useSession()

  usePageContext({
    route: '/profil',
    title: 'Profil Pelajar & Preferensi',
    entityType: 'profile',
  })

  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'profil' | 'preferensi'>('profil')
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [saving, setSaving] = useState(false)

  // Profile data
  const [fullName, setFullName] = useState('')
  const [institutionName, setInstitutionName] = useState('')
  const [major, setMajor] = useState('')
  const [studyYear, setStudyYear] = useState<number>(1)
  const [goals, setGoals] = useState<string[]>([])
  const [newGoalInput, setNewGoalInput] = useState('')
  const [language, setLanguage] = useState<'id' | 'en'>('id')
  const [timezone, setTimezone] = useState('Asia/Jakarta')
  const [planBadge, setPlanBadge] = useState('free')

  // Preferences data
  const [activeDays, setActiveDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [sessionMinutes, setSessionMinutes] = useState<number>(60)
  const [dailyLimitMinutes, setDailyLimitMinutes] = useState<number>(120)
  const [preferredTime, setPreferredTime] = useState<'morning' | 'afternoon' | 'evening'>('morning')
  const [primaryCourseId, setPrimaryCourseId] = useState<string>('')
  const [courses, setCourses] = useState<Course[]>([])

  // Usage & Heatmap data
  const [usage, setUsage] = useState<UserUsage | null>(null)
  const [heatmapDays, setHeatmapDays] = useState<HeatmapDay[]>([])

  useEffect(() => {
    let isMounted = true

    const loadData = async () => {
      try {
        const [resMe, resCourses, resDash] = await Promise.all([
          fetch('/api/v1/me'),
          fetch('/api/v1/courses'),
          fetch('/api/v1/dashboard').catch(() => null),
        ])

        if (resMe.ok) {
          const jsonMe = await resMe.json()
          const data = jsonMe.data
          if (data && isMounted) {
            // Profile fields
            if (data.profile) {
              setFullName(data.profile.full_name || authSession?.user?.name || '')
              setInstitutionName(data.profile.institution_name || '')
              setMajor(data.profile.major || '')
              setStudyYear(data.profile.study_year || 1)
              setGoals(data.profile.goals || [])
              setLanguage(data.profile.language || 'id')
              setTimezone(data.profile.timezone || 'Asia/Jakarta')
            }
            if (data.plan) {
              setPlanBadge(data.plan)
            }
            // Preferences fields
            if (data.preferences) {
              setActiveDays(data.preferences.active_days || [1, 2, 3, 4, 5])
              setSessionMinutes(data.preferences.session_minutes || 60)
              setDailyLimitMinutes(data.preferences.daily_limit_minutes || 120)
              setPreferredTime(data.preferences.preferred_time || 'morning')
              setPrimaryCourseId(data.preferences.primary_course_id || '')
            }
            if (data.usage) {
              setUsage(data.usage)
            }
          }
        }

        if (resCourses.ok) {
          const jsonCourses = await resCourses.json()
          if (jsonCourses.data && isMounted) {
            setCourses(jsonCourses.data)
          }
        }

        if (resDash && resDash.ok) {
          const jsonDash = await resDash.json()
          if (jsonDash.data?.consistency_heatmap && isMounted) {
            setHeatmapDays(jsonDash.data.consistency_heatmap)
          }
        }
      } catch (err) {
        console.error('[Profil] Gagal memuat data:', err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    if (authSession?.user) {
      loadData()
    } else if (!sessionPending) {
      router.replace('/login')
    }

    return () => {
      isMounted = false
    }
  }, [authSession, sessionPending, router])

  const handleAddGoal = () => {
    const trimmed = newGoalInput.trim()
    if (trimmed && !goals.includes(trimmed)) {
      setGoals([...goals, trimmed])
      setNewGoalInput('')
    }
  }

  const handleRemoveGoal = (indexToRemove: number) => {
    setGoals(goals.filter((_, idx) => idx !== indexToRemove))
  }

  const toggleActiveDay = (dayNum: number) => {
    if (activeDays.includes(dayNum)) {
      if (activeDays.length > 1) {
        setActiveDays(activeDays.filter((d) => d !== dayNum))
      }
    } else {
      setActiveDays([...activeDays, dayNum].sort())
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFeedback(null)

    try {
      const res = await fetch('/api/v1/me/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          institution_name: institutionName || null,
          major: major || null,
          study_year: studyYear,
          goals,
          language,
          timezone,
        }),
      })

      if (res.ok) {
        setFeedback({
          type: 'success',
          message: 'Profil Anda berhasil disimpan.',
        })
      } else {
        const json = await res.json()
        setFeedback({
          type: 'error',
          message: json.error?.message || 'Gagal menyimpan profil. Silakan coba kembali.',
        })
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Koneksi terputus. Pastikan perangkat Anda terhubung ke internet.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFeedback(null)

    try {
      const res = await fetch('/api/v1/me/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          active_days: activeDays,
          session_minutes: sessionMinutes,
          daily_limit_minutes: dailyLimitMinutes,
          preferred_time: preferredTime,
          primary_course_id: primaryCourseId || null,
        }),
      })

      if (res.ok) {
        setFeedback({
          type: 'success',
          message: 'Preferensi belajar Anda berhasil diperbarui.',
        })
      } else {
        const json = await res.json()
        setFeedback({
          type: 'error',
          message: json.error?.message || 'Gagal menyimpan preferensi belajar.',
        })
      }
    } catch {
      setFeedback({
        type: 'error',
        message: 'Koneksi terputus. Pastikan perangkat Anda terhubung ke internet.',
      })
    } finally {
      setSaving(false)
    }
  }

  const dayNames = [
    { num: 1, label: 'Senin' },
    { num: 2, label: 'Selasa' },
    { num: 3, label: 'Rabu' },
    { num: 4, label: 'Kamis' },
    { num: 5, label: 'Jumat' },
    { num: 6, label: 'Sabtu' },
    { num: 7, label: 'Minggu' },
  ]

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 MB'
    const mb = bytes / (1024 * 1024)
    if (mb < 1024) return `${mb.toFixed(1)} MB`
    return `${(mb / 1024).toFixed(2)} GB`
  }

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)]" />
        <div className="h-64 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)]" />
      </div>
    )
  }

  const userInitial = fullName ? fullName.charAt(0).toUpperCase() : authSession?.user?.name ? authSession.user.name.charAt(0).toUpperCase() : 'U'

  return (
    <div data-ai-entity="profile" className="space-y-6">
      {/* 1. Header: Kartu Identitas Pelajar (P-05 Student Identity Card) */}
      <div className="relative overflow-hidden bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-[var(--r-kontrol)] bg-[var(--biru-tinta)] text-white flex items-center justify-center font-bold text-2xl shrink-0 shadow-sm">
              {userInitial}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-bold tracking-tight text-[var(--tinta)]">
                  {fullName || authSession?.user?.name || 'Pelajar Studora'}
                </h1>
                <Badge tone={planBadge === 'pro' ? 'biru' : 'neutral'} className="uppercase text-xs tracking-wider font-semibold">
                  {planBadge === 'pro' ? 'Paket Pro' : 'Paket Gratis'}
                </Badge>
              </div>
              <p className="text-xs text-[var(--tinta-redup)] flex items-center gap-1.5 flex-wrap">
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                <span>{major || 'Program Studi Belum Diisi'}</span>
                <span>&bull;</span>
                <span>{institutionName || 'Institusi Belum Diisi'}</span>
                <span>&bull;</span>
                <span className="font-mono tabular-nums">Tahun ke-{studyYear}</span>
              </p>
              <p className="text-xs text-[var(--tinta-redup)] font-mono">
                {authSession?.user?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <Link href="/pengaturan">
              <Button variant="secondary" size="sm" className="gap-2">
                <Settings className="w-4 h-4" />
                <span>Buka Pengaturan</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Goals Chips */}
        {goals.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[var(--garis)] flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-[var(--tinta-redup)] shrink-0 flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-[var(--tosca)]" />
              Tujuan Belajar:
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {goals.map((g, idx) => (
                <Highlight key={idx} tone="kuning" className="text-xs px-2 py-0.5 rounded-[var(--r-data)] font-medium">
                  {g}
                </Highlight>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Grid Statistik & Kuota Penggunaan */}
      {usage && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[var(--r-kontrol)] bg-[var(--kertas)] flex items-center justify-center shrink-0 text-[var(--biru-tinta)]">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[var(--tinta-redup)]">Penyimpanan Berkas</p>
              <p className="text-sm font-semibold font-mono tabular-nums text-[var(--tinta)]">
                {formatBytes(usage.storage.used_bytes)} / {formatBytes(usage.storage.quota_bytes)}
              </p>
            </div>
          </div>

          <div className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[var(--r-kontrol)] bg-[var(--kertas)] flex items-center justify-center shrink-0 text-[var(--tosca)]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[var(--tinta-redup)]">Alur Kerja Hari Ini</p>
              <p className="text-sm font-semibold font-mono tabular-nums text-[var(--tinta)]">
                {usage.runs_today.used} / {usage.runs_today.limit} alur kerja
              </p>
            </div>
          </div>

          <div className="p-4 bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[var(--r-kontrol)] bg-[var(--kertas)] flex items-center justify-center shrink-0 text-[var(--tinta-redup)]">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[var(--tinta-redup)]">Token AI Bulan Ini</p>
              <p className="text-sm font-semibold font-mono tabular-nums text-[var(--tinta)]">
                {new Intl.NumberFormat('id-ID').format(usage.llm_tokens_month)} token
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Konsistensi Belajar 12 Minggu (P-05 Heatmap) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--tinta)] tracking-tight">
            Konsistensi Belajar 12 Minggu Terakhir
          </h2>
          <span className="text-xs text-[var(--tinta-redup)]">
            Aktivitas harian berbasis menit belajar
          </span>
        </div>
        <ConsistencyHeatmap days={heatmapDays} weeksCount={12} />
      </div>

      {/* 4. Tab Navigasi Profil vs Preferensi */}
      <div className="bg-[var(--halaman)] rounded-[var(--r-panel)] border border-[var(--garis)] p-6 shadow-sm space-y-6">
        <div role="group" aria-label="Bagian profil" className="flex items-center gap-3 border-b border-[var(--garis)] pb-4">
          <button
            type="button"
            aria-pressed={activeTab === 'profil'}
            onClick={() => {
              setActiveTab('profil')
              setFeedback(null)
            }}
            className={`pb-2 text-sm font-semibold transition border-b-2 cursor-pointer ${
              activeTab === 'profil'
                ? 'border-[var(--biru-tinta)] text-[var(--biru-tinta)]'
                : 'border-transparent text-[var(--tinta-redup)] hover:text-[var(--tinta)]'
            }`}
          >
            Data Identitas & Akademik
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'preferensi'}
            onClick={() => {
              setActiveTab('preferensi')
              setFeedback(null)
            }}
            className={`pb-2 text-sm font-semibold transition border-b-2 cursor-pointer ${
              activeTab === 'preferensi'
                ? 'border-[var(--biru-tinta)] text-[var(--biru-tinta)]'
                : 'border-transparent text-[var(--tinta-redup)] hover:text-[var(--tinta)]'
            }`}
          >
            Preferensi Belajar
          </button>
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

        {/* Form Tab 1: Data Identitas & Akademik */}
        {activeTab === 'profil' && (
          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="full-name" className="text-xs font-semibold text-[var(--tinta)]">
                  Nama Lengkap
                </label>
                <Input
                  id="full-name"
                  data-ai-field="profile.full_name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap Anda"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="institution-name" className="text-xs font-semibold text-[var(--tinta)]">
                  Institusi / Universitas
                </label>
                <Input
                  id="institution-name"
                  data-ai-field="profile.institution_name"
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder="Contoh: Universitas Indonesia"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="major" className="text-xs font-semibold text-[var(--tinta)]">
                  Program Studi / Jurusan
                </label>
                <Input
                  id="major"
                  data-ai-field="profile.major"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="Contoh: Ilmu Komputer"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="study-year" className="text-xs font-semibold text-[var(--tinta)]">
                  Tahun Perkuliahan
                </label>
                <Input
                  id="study-year"
                  type="number"
                  min={1}
                  max={10}
                  data-ai-field="profile.study_year"
                  value={studyYear}
                  onChange={(e) => setStudyYear(parseInt(e.target.value, 10) || 1)}
                  className="font-mono tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="timezone" className="text-xs font-semibold text-[var(--tinta)]">
                  Zona Waktu
                </label>
                <select
                  id="timezone"
                  data-ai-field="profile.timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] text-xs text-[var(--tinta)] focus:outline-none focus:ring-1 focus:ring-[var(--biru-tinta)]"
                >
                  <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
                  <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
                  <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                  <label htmlFor="language" className="text-xs font-semibold text-[var(--tinta)]">
                  Bahasa preferensi profil
                </label>
                <select
                  id="language"
                  data-ai-field="profile.language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'id' | 'en')}
                  className="w-full px-3 py-2 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] text-xs text-[var(--tinta)] focus:outline-none focus:ring-1 focus:ring-[var(--biru-tinta)]"
                >
                  <option value="id">Bahasa Indonesia</option>
                  <option value="en" disabled>English (antarmuka belum tersedia)</option>
                </select>
                <p className="text-xs text-[var(--tinta-redup)]">Antarmuka dan respons Asisten AI saat ini menggunakan Bahasa Indonesia.</p>
              </div>
            </div>

            {/* Tujuan Belajar Form */}
            <div className="space-y-2 pt-2 border-t border-[var(--garis)]">
              <label htmlFor="new-goal" className="text-xs font-semibold text-[var(--tinta)] block">
                Target & Tujuan Belajar
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id="new-goal"
                  aria-label="Tujuan belajar baru"
                  data-ai-field="profile.goals"
                  value={newGoalInput}
                  onChange={(e) => setNewGoalInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddGoal()
                    }
                  }}
                  placeholder="Tambahkan tujuan belajar baru (mis. Persiapan Ujian Akhir)"
                  className="text-xs flex-1"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddGoal}
                  disabled={!newGoalInput.trim()}
                  className="gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah</span>
                </Button>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {goals.map((g, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 bg-[var(--kertas)] border border-[var(--garis)] rounded-[var(--r-kontrol)] text-[var(--tinta)]"
                  >
                    <span>{g}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveGoal(idx)}
                      aria-label={`Hapus tujuan ${g}`}
                      className="text-[var(--tinta-redup)] hover:text-[var(--bahaya)] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Pembaruan Profil'}
              </Button>
            </div>
          </form>
        )}

        {/* Form Tab 2: Preferensi Belajar */}
        {activeTab === 'preferensi' && (
          <form onSubmit={handleSavePreferences} className="space-y-6">
            {/* Hari Belajar Aktif */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--tinta)] block">
                Hari Belajar Aktif dalam Seminggu
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {dayNames.map((d) => {
                  const isSelected = activeDays.includes(d.num)
                  return (
                    <button
                      key={d.num}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${d.label}, ${isSelected ? 'aktif' : 'nonaktif'}`}
                      onClick={() => toggleActiveDay(d.num)}
                      data-ai-field="preferences.active_days"
                      className={`px-3 py-1.5 rounded-[var(--r-kontrol)] text-xs font-medium transition cursor-pointer border ${
                        isSelected
                          ? 'bg-[var(--biru-tinta)] text-white border-[var(--biru-tinta)]'
                          : 'bg-[var(--kertas)] text-[var(--tinta-redup)] border-[var(--garis)] hover:text-[var(--tinta)]'
                      }`}
                    >
                      {d.label}
                    </button>
                  )
                })}
              </div>
              <p className="text-xs text-[var(--tinta-redup)]">
                Pilih hari-hari ketika Anda bersedia dialokasikan sesi belajar otomatis oleh Perencana AI.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[var(--garis)]">
              <div className="space-y-1.5">
                <label htmlFor="session-mins" className="text-xs font-semibold text-[var(--tinta)] flex justify-between">
                  <span>Durasi Sesi Ideal (Menit)</span>
                  <span className="font-mono tabular-nums text-[var(--biru-tinta)] font-bold">
                    {sessionMinutes} menit
                  </span>
                </label>
                <input
                  id="session-mins"
                  type="range"
                  min={15}
                  max={240}
                  step={15}
                  data-ai-field="preferences.session_minutes"
                  value={sessionMinutes}
                  onChange={(e) => setSessionMinutes(parseInt(e.target.value, 10))}
                  className="w-full accent-[var(--biru-tinta)] cursor-pointer"
                />
                <p className="text-xs text-[var(--tinta-redup)]">
                  Durasi yang disarankan untuk mempertahankan fokus penuh (15–240 menit).
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="daily-limit-mins" className="text-xs font-semibold text-[var(--tinta)] flex justify-between">
                  <span>Batas Maksimal Belajar Harian (Menit)</span>
                  <span className="font-mono tabular-nums text-[var(--biru-tinta)] font-bold">
                    {dailyLimitMinutes} menit ({Math.floor(dailyLimitMinutes / 60)}j {dailyLimitMinutes % 60}m)
                  </span>
                </label>
                <input
                  id="daily-limit-mins"
                  type="range"
                  min={15}
                  max={720}
                  step={15}
                  data-ai-field="preferences.daily_limit_minutes"
                  value={dailyLimitMinutes}
                  onChange={(e) => setDailyLimitMinutes(parseInt(e.target.value, 10))}
                  className="w-full accent-[var(--biru-tinta)] cursor-pointer"
                />
                <p className="text-xs text-[var(--tinta-redup)]">
                  Mencegah kelelahan belajar (*burnout*). Perencana AI tidak akan melebihi batas ini.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[var(--garis)]">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--tinta)] block">
                  Waktu Belajar Favorit
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'morning', label: 'Pagi', time: '06.00 - 12.00' },
                    { key: 'afternoon', label: 'Siang', time: '12.00 - 18.00' },
                    { key: 'evening', label: 'Malam', time: '18.00 - 24.00' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      aria-pressed={preferredTime === t.key}
                      onClick={() => setPreferredTime(t.key as 'morning' | 'afternoon' | 'evening')}
                      data-ai-field="preferences.preferred_time"
                      className={`p-2.5 rounded-[var(--r-kontrol)] border text-left transition cursor-pointer ${
                        preferredTime === t.key
                          ? 'border-[var(--biru-tinta)] bg-[var(--biru-tinta)]/5 text-[var(--biru-tinta)] font-semibold'
                          : 'border-[var(--garis)] bg-[var(--kertas)] text-[var(--tinta-redup)] hover:text-[var(--tinta)]'
                      }`}
                    >
                      <p className="text-xs">{t.label}</p>
                      <p className="text-xs text-[var(--tinta-redup)] mt-0.5">{t.time}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="primary-course" className="text-xs font-semibold text-[var(--tinta)]">
                  Mata Kuliah Prioritas
                </label>
                <select
                  id="primary-course"
                  data-ai-field="preferences.primary_course_id"
                  value={primaryCourseId}
                  onChange={(e) => setPrimaryCourseId(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--halaman)] border border-[var(--garis)] rounded-[var(--r-kontrol)] text-xs text-[var(--tinta)] focus:outline-none focus:ring-1 focus:ring-[var(--biru-tinta)]"
                >
                  <option value="">-- Pilih Mata Kuliah Prioritas --</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[var(--tinta-redup)]">
                  Mata kuliah prioritas akan diprioritaskan saat menyusun jadwal tugas dan kuis latihan.
                </p>
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Preferensi Belajar'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export default function ProfilPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--tinta-redup)]">Memuat profil pelajar...</div>}>
      <ProfilContent />
    </Suspense>
  )
}
