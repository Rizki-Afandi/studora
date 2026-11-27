import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/server/db/client'
import { requireUser } from '@/server/auth/session'

export const ROUTE_SUGGESTIONS: Record<string, string[]> = {
  '/': [
    'Apa agenda belajar saya hari ini?',
    'Bantu saya membuat rencana belajar minggu ini',
    'Rangkum dokumen silabus kuliah',
  ],
  '/dashboard': [
    'Tampilkan ringkasan tugas mendesak',
    'Jadwalkan sesi belajar hari ini',
    'Mulai alur kerja analisis materi kuliah',
  ],
  '/materials': [
    'Ekstrak daftar tugas dan tenggat dari silabus',
    'Buat kuis latihan dari materi ini',
    'Jelaskan poin-poin penting materi bab 1',
  ],
  '/tasks': [
    'Jadwalkan waktu belajar untuk tugas ini',
    'Bantu susun prioritas tugas minggu ini',
    'Ubah tugas ini menjadi sesi belajar terarah',
  ],
  '/study-plans': [
    'Rancang usulan jadwal belajar 3 hari ke depan',
    'Sesuaikan jadwal belajar agar tidak melebihi batas harian',
    'Mulai sesi belajar berikutnya',
  ],
  '/quizzes': [
    'Buat 10 soal kuis pilihan ganda dari materi saya',
    'Jelaskan konsep soal yang masih salah',
    'Uji pemahaman saya mengenai konsep utama',
  ],
  '/workflows': [
    'Mulai analisis materi perkuliahan lengkap',
    'Tinjau draf hasil ringkasan dan konsep',
    'Simpan hasil alur kerja ke koleksi saya',
  ],
  '/artifacts': [
    'Ekspor ringkasan dokumen ke format PDF',
    'Simpan jawaban penting sebagai catatan baru',
    'Bantu perbaiki catatan belajar saya',
  ],
  '/profile': [
    'Sesuaikan preferensi gaya belajar saya',
    'Tinjau batas kuota harian belajar',
    'Perbarui jam belajar yang disukai',
  ],
}

export async function GET(req: NextRequest) {
  let session = null
  try {
    session = await requireUser()
  } catch {
    // Unauthenticated fallback: return default suggestions
  }

  const { searchParams } = new URL(req.url)
  const requestedRoute = searchParams.get('route') || '/'
  const cleanRoute = requestedRoute.split('?')[0].split('#')[0]

  // Cari chip saran spesifik per rute atau fallback ke root /
  let matchedSuggestions = ROUTE_SUGGESTIONS[cleanRoute]
  if (!matchedSuggestions) {
    const parentKey = Object.keys(ROUTE_SUGGESTIONS).find(
      (k) => k !== '/' && cleanRoute.startsWith(k)
    )
    matchedSuggestions = parentKey
      ? ROUTE_SUGGESTIONS[parentKey]
      : ROUTE_SUGGESTIONS['/']
  }

  let isEnabled = true
  let confirmAll = false
  let uiControlEnabled = false
  let turnsUsedToday = 0
  const dailyTurnLimit = 50

  if (session?.user?.id) {
    const userId = session.user.id
    try {
      const settings = await prisma.userSetting.findUnique({
        where: { userId },
        select: {
          assistantEnabled: true,
          assistantConfirmAll: true,
          assistantUiControl: true,
        },
      })

      if (settings) {
        isEnabled = settings.assistantEnabled
        confirmAll = settings.assistantConfirmAll
        uiControlEnabled = settings.assistantUiControl
      }

      const todayStart = new Date()
      todayStart.setHours(0, 0, 0, 0)

      turnsUsedToday = await prisma.chatMessage.count({
        where: {
          userId,
          role: 'user',
          createdAt: { gte: todayStart },
        },
      })
    } catch (dbErr) {
      console.warn('[AssistantConfig] Failed to fetch user limits:', dbErr)
    }
  }

  return NextResponse.json({
    data: {
      is_enabled: isEnabled,
      confirm_all: confirmAll,
      ui_control_enabled: uiControlEnabled,
      active_route: cleanRoute,
      suggestions: matchedSuggestions,
      route_suggestions: ROUTE_SUGGESTIONS,
      limits: {
        daily_turn_limit: dailyTurnLimit,
        daily_turns_used: turnsUsedToday,
        turns_remaining: Math.max(0, dailyTurnLimit - turnsUsedToday),
        max_attachments: 3,
        max_attachment_size_mb: 25,
      },
    },
  })
}

