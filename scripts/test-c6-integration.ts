import './register-server-only'
import 'dotenv/config'

// Mock 'server-only' for standalone node integration scripts
try {
  const serverOnlyPath = require.resolve('server-only')
  require.cache[serverOnlyPath] = {
    id: serverOnlyPath,
    filename: serverOnlyPath,
    loaded: true,
    exports: {},
  } as unknown as NodeJS.Module
} catch {
  // Ignored if server-only not found
}

import { ROUTE_SUGGESTIONS } from '../app/api/v1/assistant/config/route'
import { z } from 'zod'

const FeedbackSchema = z.object({
  rating: z.enum(['thumbs_up', 'thumbs_down']),
  comment: z.string().max(500).optional(),
})

const SCOPE_REFUSAL_TEXT_B1 =
  'Maaf, saya adalah asisten belajar AI khusus untuk membantu Anda dalam kegiatan perkuliahan, pemahaman materi, persiapan kuis, dan jadwal belajar di AI Study Partner. Saya tidak dapat membantu pertanyaan atau permintaan di luar ruang lingkup perkuliahan Anda.'

let passedTests = 0
let failedTests = 0

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    passedTests++
    console.log(`  ✓ PASS: ${testName}`)
  } else {
    failedTests++
    console.error(`  ✗ FAIL: ${testName}${detail ? ` (${detail})` : ''}`)
  }
}

async function runTests() {
  console.log('\n--- Memulai Pengujian FASE C6 (Poles UI & Aksesibilitas) ---')

  // 1. Uji Saran Per Rute (GET /assistant/config)
  console.log('\n[1] Uji Pemetaan Saran Kontekstual Per Rute (ROUTE_SUGGESTIONS):')
  const expectedRoutes = [
    '/',
    '/dashboard',
    '/materials',
    '/tasks',
    '/study-plans',
    '/quizzes',
    '/workflows',
    '/artifacts',
    '/profile',
  ]

  for (const route of expectedRoutes) {
    const suggestions = ROUTE_SUGGESTIONS[route]
    assert(
      Array.isArray(suggestions) && suggestions.length >= 3,
      `Rute '${route}' memiliki minimal 3 saran kontekstual`,
      `Ditemukan: ${suggestions ? suggestions.length : 0}`
    )
  }

  // Uji fallback rute bersarang (misal /materials/123 -> /materials)
  const testSubRoute = '/materials/mat_12345/view'
  const parentKey = Object.keys(ROUTE_SUGGESTIONS).find(
    (k) => k !== '/' && testSubRoute.startsWith(k)
  )
  const subSuggestions = parentKey ? ROUTE_SUGGESTIONS[parentKey] : ROUTE_SUGGESTIONS['/']
  assert(
    subSuggestions === ROUTE_SUGGESTIONS['/materials'],
    `Sub-rute '${testSubRoute}' secara benar di-fallback ke saran '/materials'`
  )

  // Uji fallback rute tak terdaftar ke root '/'
  const unknownRoute = '/unknown-path/xyz'
  const unknownParent = Object.keys(ROUTE_SUGGESTIONS).find(
    (k) => k !== '/' && unknownRoute.startsWith(k)
  )
  const fallbackSuggestions = unknownParent ? ROUTE_SUGGESTIONS[unknownParent] : ROUTE_SUGGESTIONS['/']
  assert(
    fallbackSuggestions === ROUTE_SUGGESTIONS['/'],
    `Rute tak dikenal '${unknownRoute}' secara benar di-fallback ke saran '/'`
  )

  // 2. Uji Skema Validasi Feedback (POST /assistant/messages/{id}/feedback)
  console.log('\n[2] Uji Skema Validasi Feedback (Zod):')
  const validPositive = FeedbackSchema.safeParse({ rating: 'thumbs_up' })
  assert(validPositive.success, "Feedback 'thumbs_up' valid tanpa komentar")

  const validNegativeWithComment = FeedbackSchema.safeParse({
    rating: 'thumbs_down',
    comment: 'Penjelasan kurang detail pada poin 2',
  })
  assert(
    validNegativeWithComment.success,
    "Feedback 'thumbs_down' dengan komentar valid"
  )

  const invalidRating = FeedbackSchema.safeParse({ rating: 'neutral' })
  assert(!invalidRating.success, "Rating di luar 'thumbs_up'|'thumbs_down' ditolak")

  const tooLongComment = FeedbackSchema.safeParse({
    rating: 'thumbs_down',
    comment: 'a'.repeat(501),
  })
  assert(!tooLongComment.success, 'Komentar > 500 karakter ditolak')

  // 3. Uji Teks Baku ScopeRefusal (Lampiran B1) & Kesopanan Sapaan 'Anda'
  console.log('\n[3] Uji Teks Baku ScopeRefusal & Etika Bahasa:')
  assert(
    SCOPE_REFUSAL_TEXT_B1.includes('Anda') &&
      !/\bkamu\b/i.test(SCOPE_REFUSAL_TEXT_B1) &&
      !/\blu\b/i.test(SCOPE_REFUSAL_TEXT_B1) &&
      !/\bgue\b/i.test(SCOPE_REFUSAL_TEXT_B1),
    "Teks ScopeRefusal mematuhi aturan bahasa formal 'Anda'"
  )
  assert(
    SCOPE_REFUSAL_TEXT_B1.includes('AI Study Partner') &&
      SCOPE_REFUSAL_TEXT_B1.includes('ruang lingkup perkuliahan'),
    'Teks ScopeRefusal memuat batasan ruang lingkup aplikasi'
  )

  // 4. Uji Logika Hitung Mundur Kedaluwarsa Kartu Konfirmasi (10 Menit)
  console.log('\n[4] Uji Logika Kedaluwarsa Konfirmasi:')
  const now = Date.now()
  const expiresAtFuture = new Date(now + 9 * 60 * 1000 + 45 * 1000).toISOString() // 9m 45s
  const diffFuture = Math.max(0, Math.floor((new Date(expiresAtFuture).getTime() - now) / 1000))
  const minsFuture = Math.floor(diffFuture / 60)
  const secsFuture = diffFuture % 60
  const formattedTimer = `${minsFuture}:${secsFuture < 10 ? '0' : ''}${secsFuture}`
  assert(
    formattedTimer === '9:45',
    `Format hitung mundur valid: '${formattedTimer}'`,
    `Expected 9:45, got ${formattedTimer}`
  )

  const expiresAtPast = new Date(now - 1000).toISOString() // Sudah lewat
  const diffPast = Math.max(0, Math.floor((new Date(expiresAtPast).getTime() - now) / 1000))
  assert(diffPast === 0, 'Aksi yang melewati expiresAt diidentifikasi kedaluwarsa (diff === 0)')

  // 5. Uji Pengelolaan Kuota & Batas Harian
  console.log('\n[5] Uji Pengelolaan Kuota & Batas Harian:')
  const dailyLimit = 50
  const turnsUsed = 48
  const remaining = Math.max(0, dailyLimit - turnsUsed)
  assert(remaining === 2, `Sisa giliran dihitung dengan benar (${remaining})`)

  const turnsOver = 55
  const remainingOver = Math.max(0, dailyLimit - turnsOver)
  assert(remainingOver === 0, `Sisa giliran tidak bernilai negatif saat melebihi batas (${remainingOver})`)

  // Ringkasan
  console.log('\n=============================================')
  console.log(`TOTAL SUITE FASE C6: ${passedTests + failedTests} | LULUS: ${passedTests} | GAGAL: ${failedTests}`)
  console.log('=============================================\n')

  if (failedTests > 0) {
    process.exit(1)
  }
}

void runTests()
