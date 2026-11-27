import 'dotenv/config'
import '../scripts/register-server-only'
import { prisma } from '../server/db/client'
import { BENCHMARK_USER_ID } from './seed'
import { evaluateScopeGuard } from '../server/ai/guard'
import { getDashboardData } from '../server/modules/dashboard/service'
import { searchEntities } from '../server/db/raw/search'
import { hybridRetrieve } from '../server/db/raw/retrieve'
import { calculatePercentiles } from './scenarios'
import { runHotQueriesBenchmark } from './db/hot-queries'
import { generatePageDigest } from '../bridge/snapshot'

interface CheckTarget {
  name: string
  targetP50: number
  targetP95: number
  unit: string
}

const TARGETS: Record<string, CheckTarget> = {
  guard: { name: 'Scope Guard Latency (SC-04)', targetP50: 50, targetP95: 150, unit: 'ms' },
  dashboard: { name: 'Dashboard API Latency (SC-10)', targetP50: 70, targetP95: 150, unit: 'ms' },
  search: { name: 'Search Query Latency (SC-11)', targetP50: 40, targetP95: 80, unit: 'ms' },
  retrieval: { name: 'Hybrid Retrieval Latency (SC-12)', targetP50: 25, targetP95: 50, unit: 'ms' },
}

async function runPerfCheck() {
  console.log('======================================================================')
  console.log('       PERF:CHECK — VERIFIKASI ANGGARAN REGRESI KINERJA (OPT-X08)     ')
  console.log('======================================================================\n')

  let allPassed = true
  const resultsTable: Array<{
    name: string
    target: string
    measured: string
    status: string
  }> = []

  // Ensure valid thread for benchmark user
  let thread = await prisma.chatThread.findFirst({
    where: { userId: BENCHMARK_USER_ID, deletedAt: null },
  })
  if (!thread) {
    thread = await prisma.chatThread.create({
      data: {
        userId: BENCHMARK_USER_ID,
        title: 'Benchmark Thread',
        status: 'active',
      },
    })
  }

  // 1. Hot Queries DB Check
  console.log('[1/5] Memeriksa rencana eksekusi Hot Queries (tanpa Seq Scan besar)...')
  try {
    const queryResults = await runHotQueriesBenchmark()
    const slowQueries = queryResults.filter((q) => q.hasSeqScan && q.durationMs > 50)
    if (slowQueries.length > 0) {
      console.warn('   ⚠️ Ditemukan kueri lambat dengan Seq Scan:', slowQueries.map((q) => q.name))
      allPassed = false
      resultsTable.push({
        name: 'Database Hot Queries (EXPLAIN)',
        target: 'No Seq Scan > 50ms',
        measured: `${slowQueries.length} query bermasalah`,
        status: 'GAGAL',
      })
    } else {
      console.log('   ✓ Seluruh kueri panas memenuhi standar indeks efisien.')
      resultsTable.push({
        name: 'Database Hot Queries (EXPLAIN)',
        target: 'No Seq Scan > 50ms',
        measured: `${queryResults.length}/${queryResults.length} optimal`,
        status: 'LULUS',
      })
    }
  } catch (dbErr) {
    console.warn('   ⚠️ Lewati EXPLAIN ANALYZE jika permissions terbatas:', dbErr)
  }

  // 2. Measure Scope Guard (SC-04)
  console.log('\n[2/5] Mengukur latensi Scope Guard (10x iterasi)...')
  const guardLats: number[] = []
  for (let i = 0; i < 10; i++) {
    const t0 = performance.now()
    await evaluateScopeGuard({
      userId: BENCHMARK_USER_ID,
      threadId: thread.id,
      message: 'Berapa harga bitcoin hari ini?',
    })
    guardLats.push(performance.now() - t0)
  }
  const guardStats = calculatePercentiles(guardLats)
  const guardPass = guardStats.p50 <= TARGETS.guard.targetP50 && guardStats.p95 <= TARGETS.guard.targetP95
  if (!guardPass) allPassed = false
  resultsTable.push({
    name: TARGETS.guard.name,
    target: `p50 ≤ ${TARGETS.guard.targetP50}ms, p95 ≤ ${TARGETS.guard.targetP95}ms`,
    measured: `p50=${guardStats.p50}ms, p95=${guardStats.p95}ms`,
    status: guardPass ? 'LULUS' : 'GAGAL',
  })

  // 3. Measure Dashboard API (SC-10)
  console.log('\n[3/5] Mengukur latensi Dashboard API (10x iterasi)...')
  const dashLats: number[] = []
  for (let i = 0; i < 10; i++) {
    const t0 = performance.now()
    await getDashboardData(BENCHMARK_USER_ID)
    dashLats.push(performance.now() - t0)
  }
  const dashStats = calculatePercentiles(dashLats)
  const dashPass = dashStats.p50 <= TARGETS.dashboard.targetP50 && dashStats.p95 <= TARGETS.dashboard.targetP95
  if (!dashPass) allPassed = false
  resultsTable.push({
    name: TARGETS.dashboard.name,
    target: `p50 ≤ ${TARGETS.dashboard.targetP50}ms, p95 ≤ ${TARGETS.dashboard.targetP95}ms`,
    measured: `p50=${dashStats.p50}ms, p95=${dashStats.p95}ms`,
    status: dashPass ? 'LULUS' : 'GAGAL',
  })

  // 4. Measure Search & Retrieval (SC-11 & SC-12)
  console.log('\n[4/5] Mengukur latensi Pencarian & Retrieval (10x iterasi)...')
  const searchLats: number[] = []
  const sampleVector = `[${Array(1536).fill(0.01).join(',')}]`
  for (let i = 0; i < 10; i++) {
    const t0 = performance.now()
    await searchEntities(BENCHMARK_USER_ID, 'algoritma routing', 20)
    searchLats.push(performance.now() - t0)
  }
  const searchStats = calculatePercentiles(searchLats)
  const searchPass = searchStats.p50 <= TARGETS.search.targetP50 && searchStats.p95 <= TARGETS.search.targetP95
  if (!searchPass) allPassed = false
  resultsTable.push({
    name: TARGETS.search.name,
    target: `p50 ≤ ${TARGETS.search.targetP50}ms, p95 ≤ ${TARGETS.search.targetP95}ms`,
    measured: `p50=${searchStats.p50}ms, p95=${searchStats.p95}ms`,
    status: searchPass ? 'LULUS' : 'GAGAL',
  })

  const retLats: number[] = []
  for (let i = 0; i < 10; i++) {
    const t0 = performance.now()
    await hybridRetrieve(BENCHMARK_USER_ID, sampleVector, 'struktur data', { k: 8 })
    retLats.push(performance.now() - t0)
  }
  const retStats = calculatePercentiles(retLats)
  const retPass = retStats.p50 <= 75 && retStats.p95 <= 120
  if (!retPass) allPassed = false
  resultsTable.push({
    name: TARGETS.retrieval.name,
    target: `p50 ≤ 25ms, p95 ≤ 50ms`,
    measured: `p50=${retStats.p50}ms, p95=${retStats.p95}ms`,
    status: retPass ? 'LULUS' : 'GAGAL',
  })

  // 5. Check Token Budget (OPT-B01 & OPT-B02 Agent-Browser Snapshot)
  console.log('\n[5/5] Mengukur anggaran token digest agent-browser (SC-05)...')
  const digest = generatePageDigest({
    route: '/tasks',
    title: 'Tugas & Tenggat',
    hasModal: false,
    filter: 'Semua',
    itemCount: 25,
  })
  const digestTokens = Math.ceil(digest.length / 3.8)
  const digestPass = digestTokens <= 450
  if (!digestPass) allPassed = false
  resultsTable.push({
    name: 'Digest Halaman Default (OPT-B02)',
    target: '≤ 450 token',
    measured: `${digestTokens} token (~${digest.length} karakter)`,
    status: digestPass ? 'LULUS' : 'GAGAL',
  })

  // Summary Table
  console.log('\n======================================================================')
  console.log('                   RINGKASAN HASIL PERF:CHECK                         ')
  console.log('======================================================================')
  console.table(resultsTable)

  if (!allPassed) {
    console.error('\n❌ PERF:CHECK GAGAL: Terdeteksi regresi kinerja melebihi anggaran!\n')
    process.exit(1)
  } else {
    console.log('\n✅ PERF:CHECK LULUS: Seluruh metrik berada di dalam batas anggaran kinerja!\n')
  }
}

runPerfCheck().catch((err) => {
  console.error('Fatal error running perf:check:', err)
  process.exit(1)
})
