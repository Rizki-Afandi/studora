'use client';

import React, { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/lib/auth-client';
import { Button } from '@/src/ui/primitives/Button';
import { Input } from '@/src/ui/primitives/Input';
import { Card } from '@/src/ui/primitives/Card';
import { Highlight } from '@/src/ui/domain/Highlight';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Sparkles,
  User,
} from 'lucide-react';

const GOAL_OPTIONS = [
  {
    id: 'pahami_materi',
    label: 'Memahami pokok materi perkuliahan lebih cepat dan mendalam',
    desc: 'Bantu uraikan konsep yang rumit dari slide dan modul kuliah ke bahasa sederhana.',
  },
  {
    id: 'persiapan_ujian',
    label: 'Persiapan kuis dan ujian dengan latihan soal mandiri',
    desc: 'Hasilkan simulasi kuis interaktif dari dokumen materi yang telah diunggah.',
  },
  {
    id: 'tenggat_tugas',
    label: 'Mengatur tenggat tugas kuliah agar tidak menumpuk di akhir',
    desc: 'Pantau batas waktu tugas dan peroleh pengingat otomatis sebelum tenggat tiba.',
  },
  {
    id: 'manajemen_waktu',
    label: 'Menjaga konsistensi jadwal belajar harian yang teratur',
    desc: 'Susun sesi belajar realistis yang menghormati batas kapasitas harian Anda.',
  },
  {
    id: 'ringkasan_cepat',
    label: 'Meringkas silabus dan dokumen perkuliahan panjang',
    desc: 'Ekstrak intisari poin penting tanpa kehilangan konteks akademis utama.',
  },
];

const DAYS_OF_WEEK = [
  { day: 1, label: 'Sen' },
  { day: 2, label: 'Sel' },
  { day: 3, label: 'Rab' },
  { day: 4, label: 'Kam' },
  { day: 5, label: 'Jum' },
  { day: 6, label: 'Sab' },
  { day: 7, label: 'Min' },
];

export default function OnboardingStepPage({
  params,
}: {
  params: Promise<{ step: string }>;
}) {
  const resolvedParams = use(params);
  const stepNumber = parseInt(resolvedParams.step, 10) || 1;
  const router = useRouter();
  const { data: session } = useSession();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1 State
  const [fullName, setFullName] = useState<string | null>(null);
  const [institutionName, setInstitutionName] = useState('');
  const [major, setMajor] = useState('');
  const [studyYear, setStudyYear] = useState<number>(1);

  // Step 2 State (Pilihan goal sebagai Highlight stabilo)
  const [selectedGoals, setSelectedGoals] = useState<string[]>(['pahami_materi']);

  // Step 3 State
  const [activeDays, setActiveDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [sessionMinutes, setSessionMinutes] = useState<number>(45);
  const [dailyLimitMinutes, setDailyLimitMinutes] = useState<number>(120);
  const [preferredTime, setPreferredTime] = useState<'morning' | 'afternoon' | 'evening'>('morning');
  const [studyReminder, setStudyReminder] = useState<boolean>(true);

  const toggleGoal = (id: string) => {
    setSelectedGoals((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleDay = (day: number) => {
    setActiveDays((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day].sort()
    );
  };

  // Submit Step 1
  const handleStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/v1/me/onboarding/steps/1', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: (fullName ?? session?.user?.name ?? 'Mahasiswa').trim() || 'Mahasiswa',
          institution_name: institutionName.trim() || null,
          major: major.trim() || null,
          study_year: studyYear,
        }),
      });

      if (!res.ok) throw new Error('Gagal menyimpan profil');
      router.push('/onboarding/2');
    } catch {
      setError('Terjadi kendala saat menyimpan profil akademik. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  // Submit Step 2
  const handleStep2 = async (skip = false) => {
    setLoading(true);
    setError(null);

    try {
      const goalsToSend = skip ? [] : selectedGoals;
      const res = await fetch('/api/v1/me/onboarding/steps/2', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goals: goalsToSend }),
      });

      if (!res.ok) throw new Error('Gagal menyimpan tujuan belajar');
      router.push('/onboarding/3');
    } catch {
      setError('Terjadi kendala saat menyimpan tujuan belajar. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  // Submit Step 3 & Complete
  const handleStep3 = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const stepRes = await fetch('/api/v1/me/onboarding/steps/3', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          active_days: activeDays,
          session_minutes: sessionMinutes,
          daily_limit_minutes: dailyLimitMinutes,
          preferred_time: preferredTime,
          study_reminder: studyReminder,
        }),
      });

      if (!stepRes.ok) throw new Error('Gagal menyimpan preferensi jadwal');

      const completeRes = await fetch('/api/v1/me/onboarding/complete', {
        method: 'POST',
      });

      if (!completeRes.ok) throw new Error('Gagal menyelesaikan onboarding');

      router.push('/dashboard');
    } catch {
      setError('Terjadi kendala saat menyelesaikan pengaturan. Silakan coba kembali.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--kertas)] text-[var(--tinta)] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Brand & Stepper Header */}
        <div className="space-y-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-[var(--r-kontrol)] bg-[var(--halaman)] border border-[var(--garis)] px-3 py-1 text-xs font-semibold text-[var(--biru-tinta)]">
            <BookOpen size={14} aria-hidden="true" />
            <span>AI Study Partner — Orientasi Belajar</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--tinta)]">
            {stepNumber === 1 && 'Langkah 1: Identitas Akademik Anda'}
            {stepNumber === 2 && 'Langkah 2: Fokus & Tujuan Belajar'}
            {stepNumber === 3 && 'Langkah 3: Ritme & Jadwal Belajar'}
          </h1>

          {/* Stepper Indikator */}
          <div className="flex items-center justify-center gap-2 pt-2">
            {[1, 2, 3].map((step) => {
              const isActive = step === stepNumber;
              const isDone = step < stepNumber;
              return (
                <div key={step} className="flex items-center gap-2">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-[var(--biru-tinta)] text-white ring-4 ring-[var(--biru-tinta)]/20'
                        : isDone
                        ? 'bg-[var(--stabilo-hijau)] text-[#16213B]'
                        : 'bg-[var(--halaman)] border border-[var(--garis)] text-[var(--tinta-redup)]'
                    }`}
                  >
                    {isDone ? <Check size={14} aria-hidden="true" /> : step}
                  </div>
                  {step < 3 && (
                    <div
                      className={`h-[2px] w-10 sm:w-16 rounded-full transition-colors ${
                        isDone ? 'bg-[var(--stabilo-hijau)]' : 'bg-[var(--garis)]'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="rounded-[var(--r-kontrol)] border border-[var(--bahaya)]/30 bg-[var(--bahaya)]/10 p-3 text-xs text-[var(--bahaya)]"
          >
            {error}
          </div>
        )}

        {/* KONTEN STEP 1: Profil Akademik */}
        {stepNumber === 1 && (
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[var(--tinta)] flex items-center gap-2">
                <User size={18} className="text-[var(--biru-tinta)]" />
                Data Perguruan Tinggi
              </h2>
              <p className="text-xs text-[var(--tinta-redup)]">
                Informasi ini membantu asisten menyesuaikan peristilahan dan kedalaman materi kuliah Anda.
              </p>
            </div>

            <form onSubmit={handleStep1} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--tinta)]">
                  Nama Lengkap
                </label>
                <Input
                  required
                  value={fullName ?? session?.user?.name ?? ''}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap Anda"
                  data-ai-field="user.name"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--tinta)]">
                  Perguruan Tinggi / Universitas
                </label>
                <Input
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder="Contoh: Universitas Indonesia"
                  data-ai-field="profile.institution"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--tinta)]">
                    Program Studi / Jurusan
                  </label>
                  <Input
                    value={major}
                    onChange={(e) => setMajor(e.target.value)}
                    placeholder="Contoh: Teknik Informatika"
                    data-ai-field="profile.major"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--tinta)]">
                    Tahun Studi / Semester
                  </label>
                  <select
                    className="flex h-10 w-full rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 text-sm text-[var(--tinta)] focus-visible:outline-2 focus-visible:outline-[var(--biru-tinta)]"
                    value={studyYear}
                    onChange={(e) => setStudyYear(Number(e.target.value))}
                    data-ai-field="profile.study_year"
                  >
                    <option value={1}>Tahun 1 (Semester 1–2)</option>
                    <option value={2}>Tahun 2 (Semester 3–4)</option>
                    <option value={3}>Tahun 3 (Semester 5–6)</option>
                    <option value={4}>Tahun 4 (Semester 7–8)</option>
                    <option value={5}>Tahun 5+</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <Button type="submit" disabled={loading} size="md">
                  {loading ? 'Menyimpan...' : 'Lanjut ke Tujuan Belajar'}
                  <ArrowRight size={16} aria-hidden="true" />
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* KONTEN STEP 2: Tujuan Belajar (Pilihan Highlight Stabilo) */}
        {stepNumber === 2 && (
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[var(--tinta)] flex items-center gap-2">
                <Sparkles size={18} className="text-[var(--tosca)]" />
                Pilih Sasaran Belajar Semester Ini
              </h2>
              <p className="text-xs text-[var(--tinta-redup)]">
                Sorot fokus utama Anda. Asisten AI akan memprioritaskan rekomendasi berdasarkan tujuan ini.
              </p>
            </div>

            {/* List Pilihan dengan Highlight Stabilo (frontend-spec.md §9.2) */}
            <div className="space-y-3 pt-2">
              {GOAL_OPTIONS.map((goal) => {
                const isSelected = selectedGoals.includes(goal.id);
                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => toggleGoal(goal.id)}
                    className={`w-full text-left p-4 rounded-[var(--r-kontrol)] border transition-all cursor-pointer flex items-start gap-3 ${
                      isSelected
                        ? 'border-[var(--stabilo-kuning)] bg-[var(--kertas)] shadow-xs'
                        : 'border-[var(--garis)] bg-[var(--halaman)] hover:bg-[var(--kertas)]/50'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[var(--r-data)] border transition-colors ${
                        isSelected
                          ? 'border-[var(--biru-tinta)] bg-[var(--biru-tinta)] text-white'
                          : 'border-[var(--garis)] bg-[var(--halaman)]'
                      }`}
                    >
                      {isSelected && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                    </div>

                    <div className="space-y-1 flex-1">
                      <div>
                        {isSelected ? (
                          <Highlight tone="kuning" className="text-sm px-2 py-0.5">
                            {goal.label}
                          </Highlight>
                        ) : (
                          <span className="text-sm font-semibold text-[var(--tinta)]">
                            {goal.label}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--tinta-redup)] leading-relaxed">
                        {goal.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 flex items-center justify-between border-t border-[var(--garis)]">
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleStep2(true)}
                disabled={loading}
                size="sm"
              >
                Lewati Langkah Ini
              </Button>

              <Button
                type="button"
                onClick={() => handleStep2(false)}
                disabled={loading}
                size="md"
              >
                {loading ? 'Menyimpan...' : 'Lanjut ke Jadwal Belajar'}
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
          </Card>
        )}

        {/* KONTEN STEP 3: Jadwal & Pengingat */}
        {stepNumber === 3 && (
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[var(--tinta)] flex items-center gap-2">
                <Calendar size={18} className="text-[var(--biru-tinta)]" />
                Pengaturan Waktu & Kapasitas Harian
              </h2>
              <p className="text-xs text-[var(--tinta-redup)]">
                Batas harian mencegah kelelahan belajar dan memastikan rencana yang diusulkan AI tetap dapat dicapai.
              </p>
            </div>

            <form onSubmit={handleStep3} className="space-y-5">
              {/* Hari Aktif Belajar */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--tinta)]">
                  Hari Aktif Belajar yang Tersedia
                </label>
                <div className="flex flex-wrap gap-2">
                  {DAYS_OF_WEEK.map(({ day, label }) => {
                    const isSelected = activeDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`h-9 w-11 rounded-[var(--r-kontrol)] border text-xs font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[var(--biru-tinta)] bg-[var(--biru-tinta)] text-white'
                            : 'border-[var(--garis)] bg-[var(--halaman)] text-[var(--tinta-redup)] hover:bg-[var(--kertas)]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Durasi per sesi & Batas harian */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--tinta)] flex items-center gap-1.5">
                    <Clock size={14} className="text-[var(--tinta-redup)]" />
                    Target Durasi per Sesi
                  </label>
                  <select
                    className="flex h-10 w-full rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 text-sm text-[var(--tinta)]"
                    value={sessionMinutes}
                    onChange={(e) => setSessionMinutes(Number(e.target.value))}
                  >
                    <option value={30}>30 menit (singkat & fokus)</option>
                    <option value={45}>45 menit (rekomendasi)</option>
                    <option value={60}>60 menit (standar kuliah)</option>
                    <option value={90}>90 menit (sesi mendalam)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[var(--tinta)]">
                    Batas Maksimal Belajar per Hari
                  </label>
                  <select
                    className="flex h-10 w-full rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--halaman)] px-3 py-2 text-sm text-[var(--tinta)]"
                    value={dailyLimitMinutes}
                    onChange={(e) => setDailyLimitMinutes(Number(e.target.value))}
                  >
                    <option value={60}>Maksimal 1 Jam / hari</option>
                    <option value={120}>Maksimal 2 Jam / hari</option>
                    <option value={180}>Maksimal 3 Jam / hari</option>
                    <option value={240}>Maksimal 4 Jam / hari</option>
                  </select>
                </div>
              </div>

              {/* Preferensi Waktu Belajar */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--tinta)]">
                  Waktu Favorit untuk Belajar Mandiri
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'morning', label: 'Pagi Hari', time: '08.00–12.00' },
                    { key: 'afternoon', label: 'Siang/Sore', time: '13.00–17.00' },
                    { key: 'evening', label: 'Malam Hari', time: '19.00–22.00' },
                  ].map((timeSlot) => {
                    const isSelected = preferredTime === timeSlot.key;
                    return (
                      <button
                        key={timeSlot.key}
                        type="button"
                        onClick={() => setPreferredTime(timeSlot.key as 'morning' | 'afternoon' | 'evening')}
                        className={`p-3 rounded-[var(--r-kontrol)] border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[var(--biru-tinta)] bg-[var(--biru-tinta)]/10 text-[var(--biru-tinta)] font-semibold'
                            : 'border-[var(--garis)] bg-[var(--halaman)] text-[var(--tinta)] hover:bg-[var(--kertas)]'
                        }`}
                      >
                        <div className="text-xs">{timeSlot.label}</div>
                        <div className="text-xs text-[var(--tinta-redup)] mt-0.5">{timeSlot.time}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pengingat Belajar */}
              <div className="flex items-center justify-between rounded-[var(--r-kontrol)] border border-[var(--garis)] bg-[var(--kertas)] p-3.5">
                <div className="space-y-0.5">
                  <span className="block text-xs font-semibold text-[var(--tinta)]">
                    Pengingat Sesi Belajar Harian
                  </span>
                  <span className="block text-xs text-[var(--tinta-redup)]">
                    Tampilkan notifikasi pengingat sebelum sesi belajar terjadwal dimulai.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={studyReminder}
                  onChange={(e) => setStudyReminder(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--biru-tinta)] cursor-pointer"
                  aria-label="Aktifkan pengingat sesi belajar harian"
                />
              </div>

              <div className="pt-4 flex justify-end">
                <Button type="submit" disabled={loading} size="md">
                  {loading ? 'Menyiapkan Dasbor...' : 'Selesaikan & Buka Dasbor Belajar'}
                  <CheckCircle2 size={16} aria-hidden="true" />
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
