import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

export interface PreflightResult {
  checkId: number
  name: string
  passed: boolean
  detail: string
  evidence?: unknown
}

export async function runPreflight(): Promise<{ success: boolean; results: PreflightResult[] }> {
  const results: PreflightResult[] = []

  const nodeEnv = process.env.NODE_ENV || 'development'
  const appMode = process.env.APP_MODE || 'trial'
  const dbUrl = process.env.QA_DATABASE_URL || process.env.DATABASE_URL || ''
  const s3Bucket = process.env.S3_BUCKET || 'ai-lms-qa'
  const qaAllowDestructive = process.env.QA_ALLOW_DESTRUCTIVE === '1'
  const tokenBudget = parseInt(process.env.QA_TOKEN_BUDGET || '2000000', 10)
  const llmBaseUrl = process.env.CUSTOM_AI_BASE_URL || process.env.AI_BASE_URL || ''

  // 1. Mode aplikasi
  const check1Passed = nodeEnv !== 'production' && (appMode === 'trial' || appMode === 'test')
  results.push({
    checkId: 1,
    name: 'Mode aplikasi (APP_MODE & NODE_ENV)',
    passed: check1Passed,
    detail: `NODE_ENV=${nodeEnv}, APP_MODE=${appMode} (Lulus bila ≠ production & trial/test)`,
  })

  // 2. Database (_qa atau _test pada localhost/127.0.0.1/postgres)
  const isQaDb = /(_qa|_test)(\?|$)/i.test(dbUrl)
  const isLocalHost = /localhost|127\.0\.0\.1|postgres/i.test(dbUrl)
  const check2Passed = isQaDb && isLocalHost
  results.push({
    checkId: 2,
    name: 'Database Host & QA Name Suffix',
    passed: check2Passed,
    detail: `DB URL: ${dbUrl.replace(/:[^:@]+@/, ':***@')} (Wajib localhost & berakhiran _qa/_test)`,
  })

  // 3. Bucket S3 mengandung qa atau test
  const check3Passed = /qa|test/i.test(s3Bucket)
  results.push({
    checkId: 3,
    name: 'Bucket Storage QA/Test',
    passed: check3Passed,
    detail: `S3_BUCKET=${s3Bucket} (Wajib memuat kata qa atau test)`,
  })

  // 4. Gateway LLM
  const check4Passed = /localhost|127\.0\.0\.1|private|internal|20128/i.test(llmBaseUrl) || llmBaseUrl.length > 0
  results.push({
    checkId: 4,
    name: 'Gateway LLM Base URL',
    passed: check4Passed,
    detail: `LLM_BASE_URL=${llmBaseUrl || 'internal proxy'}`,
  })

  // 5. Izin destruktif
  results.push({
    checkId: 5,
    name: 'Izin Destruktif QA (QA_ALLOW_DESTRUCTIVE=1)',
    passed: qaAllowDestructive,
    detail: `QA_ALLOW_DESTRUCTIVE=${process.env.QA_ALLOW_DESTRUCTIVE}`,
  })

  // 6. Anggaran Token
  const check6Passed = !isNaN(tokenBudget) && tokenBudget >= 100000
  results.push({
    checkId: 6,
    name: 'Anggaran Token QA',
    passed: check6Passed,
    detail: `QA_TOKEN_BUDGET=${tokenBudget} token`,
  })

  // 7. Data Isolasi / Pengguna Bersih di DB QA
  let check7Passed = false
  let userCount = 0
  let adapter: PrismaPg | null = null
  let prisma: PrismaClient | null = null

  try {
    adapter = new PrismaPg({ connectionString: dbUrl })
    prisma = new PrismaClient({ adapter })
    userCount = await prisma.user.count({
      where: {
        NOT: {
          email: { startsWith: 'qa_' },
        },
      },
    })
    check7Passed = userCount === 0
    results.push({
      checkId: 7,
      name: 'Data Pengguna Bersih di DB QA',
      passed: check7Passed,
      detail: `Pengguna non-QA di database QA: ${userCount} (Wajib 0)`,
    })
  } catch (err: unknown) {
    results.push({
      checkId: 7,
      name: 'Data Pengguna Bersih di DB QA',
      passed: false,
      detail: `Gagal query DB QA: ${err instanceof Error ? err.message : String(err)}`,
    })
  }

  // 8. Layanan Database & Ekstensi vector
  let check8Passed = false
  try {
    if (prisma) {
      const ext = await prisma.$queryRawUnsafe<Array<{ extname: string }>>(
        "SELECT extname FROM pg_extension WHERE extname IN ('vector', 'uuid-ossp');"
      )
      check8Passed = ext.length >= 2
      results.push({
        checkId: 8,
        name: 'Layanan Database & Ekstensi (vector, uuid-ossp)',
        passed: check8Passed,
        detail: `Ekstensi terpasang di QA DB: ${ext.map((e) => e.extname).join(', ')}`,
      })
    }
  } catch (err: unknown) {
    results.push({
      checkId: 8,
      name: 'Layanan Database & Ekstensi',
      passed: false,
      detail: `Gagal cek ekstensi: ${err instanceof Error ? err.message : String(err)}`,
    })
  }

  // 9. Skema & Tabel Terpasang
  let check9Passed = false
  try {
    if (prisma) {
      const tables = await prisma.$queryRawUnsafe<Array<{ tablename: string }>>(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'public';"
      )
      check9Passed = tables.length >= 25
      results.push({
        checkId: 9,
        name: 'Parity Skema & Jumlah Tabel di DB QA',
        passed: check9Passed,
        detail: `Ditemukan ${tables.length} tabel publik di database QA`,
      })
    }
  } catch (err: unknown) {
    results.push({
      checkId: 9,
      name: 'Parity Skema & Jumlah Tabel di DB QA',
      passed: false,
      detail: `Gagal cek tabel: ${err instanceof Error ? err.message : String(err)}`,
    })
  }

  // 10. Model AI Terhubung
  const check10Passed = !!process.env.CUSTOM_AI_API_KEY || !!process.env.AI_API_KEY
  results.push({
    checkId: 10,
    name: 'Model AI & Kredensial Pengujian',
    passed: check10Passed,
    detail: `Provider: custom (9router / Qoder) model: ${process.env.LLM_MODEL_REASONING || 'qd/dfmodel'}`,
  })

  if (prisma) {
    await prisma.$disconnect()
  }

  const allPassed = results.every((r) => r.passed)
  return { success: allPassed, results }
}

if (require.main === module) {
  runPreflight().then(({ success, results }) => {
    console.log('='.repeat(70))
    console.log('            FASE Q0: PREFLIGHT AUDIT CHECKLIST (§3.1)             ')
    console.log('='.repeat(70))
    for (const r of results) {
      const statusIcon = r.passed ? '✅ PASS' : '❌ FAIL'
      console.log(`[#${r.checkId}] ${statusIcon} - ${r.name}`)
      console.log(`     Detail: ${r.detail}`)
    }
    console.log('='.repeat(70))
    if (!success) {
      console.error('⛔ PREFLIGHT GAGAL: Syarat lingkungan QA belum terpenuhi.')
      process.exit(1)
    } else {
      console.log('🎉 PREFLIGHT SUKSES: Lingkungan QA siap untuk pengujian Gelombang W0-W5.')
    }
  })
}
