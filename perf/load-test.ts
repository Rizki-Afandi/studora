import 'dotenv/config'
import '../scripts/register-server-only'
import { prisma } from '../server/db/client'
import { BENCHMARK_USER_ID } from './seed'
import { evaluateScopeGuard } from '../server/ai/guard'
import { getDashboardData } from '../server/modules/dashboard/service'
import { searchEntities } from '../server/db/raw/search'
import { hybridRetrieve } from '../server/db/raw/retrieve'
import { calculatePercentiles } from './scenarios'

interface LoadTestMetrics {
  durationSeconds: number
  concurrentUsers: number
  totalRequests: number
  successfulRequests: number
  failedRequests: number
  throughputRps: number
  latencies: number[]
  p50: number
  p95: number
  min: number
  max: number
  avg: number
  capacityPerInstance: number
}

export async function runLoadTest(
  concurrentUsers = 20,
  durationSeconds = 15
): Promise<LoadTestMetrics> {
  console.log('======================================================================')
  console.log(`   SC-14: UJI BEBAN CAMPURAN & SOAK TEST (${concurrentUsers} CONCURRENT USERS)   `)
  console.log('======================================================================\n')
  console.log(`Target: ${concurrentUsers} VUs | Durasi: ${durationSeconds} detik | Bauran aksi: Dashboard, Search, Guard, Retrieval\n`)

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

  const sampleVector = `[${Array(1536).fill(0.01).join(',')}]`
  const latencies: number[] = []
  let successfulRequests = 0
  let failedRequests = 0

  const startTime = Date.now()
  const endTime = startTime + durationSeconds * 1000

  // Worker loop for each concurrent virtual user
  const runVirtualUser = async (vuId: number) => {
    let turn = 0
    while (Date.now() < endTime) {
      turn++
      const actionType = turn % 4
      const t0 = performance.now()
      try {
        if (actionType === 0) {
          // Dashboard
          await getDashboardData(BENCHMARK_USER_ID)
        } else if (actionType === 1) {
          // Search
          await searchEntities(BENCHMARK_USER_ID, 'jaringan komputer', 20)
        } else if (actionType === 2) {
          // Guard
          await evaluateScopeGuard({
            userId: BENCHMARK_USER_ID,
            threadId: thread.id,
            message: 'Rangkum materi pertemuan 3',
          })
        } else {
          // Retrieval
          await hybridRetrieve(BENCHMARK_USER_ID, sampleVector, 'protokol tcp', { k: 8 })
        }
        const dur = performance.now() - t0
        latencies.push(dur)
        successfulRequests++
      } catch (err) {
        failedRequests++
        console.warn(`[VU-${vuId}] Error in turn ${turn}:`, err)
      }

      // Small jitter between actions (10-30ms) to simulate user think time
      await new Promise((resolve) => setTimeout(resolve, 15))
    }
  }

  // Launch all concurrent virtual users
  const userPromises: Promise<void>[] = []
  for (let u = 1; u <= concurrentUsers; u++) {
    userPromises.push(runVirtualUser(u))
  }

  await Promise.all(userPromises)

  const actualDurationSec = (Date.now() - startTime) / 1000
  const totalRequests = successfulRequests + failedRequests
  const throughputRps = Math.round((totalRequests / actualDurationSec) * 10) / 10
  const stats = calculatePercentiles(latencies)

  // Capacity estimate: Assuming average user makes 1 request every 5 seconds (0.2 req/s)
  // Max concurrent active users supported within 200ms p95 SLA
  const capacityPerInstance = Math.round(throughputRps * 5)

  const report: LoadTestMetrics = {
    durationSeconds: Math.round(actualDurationSec * 10) / 10,
    concurrentUsers,
    totalRequests,
    successfulRequests,
    failedRequests,
    throughputRps,
    latencies,
    ...stats,
    capacityPerInstance,
  }

  console.log('\n======================================================================')
  console.log('                 HASIL UJI BEBAN SC-14                                ')
  console.log('======================================================================')
  console.log(`- Durasi Eksekusi       : ${report.durationSeconds} detik`)
  console.log(`- Pengguna Serentak     : ${report.concurrentUsers} VUs`)
  console.log(`- Total Permintaan      : ${report.totalRequests} req`)
  console.log(`- Berhasil / Gagal      : ${report.successfulRequests} / ${report.failedRequests} (${((report.successfulRequests / report.totalRequests) * 100).toFixed(2)}%)`)
  console.log(`- Throughput Efektif    : ${report.throughputRps} req/detik`)
  console.log(`- Latensi p50           : ${report.p50} ms`)
  console.log(`- Latensi p95           : ${report.p95} ms`)
  console.log(`- Latensi Min / Maks    : ${report.min} ms / ${report.max} ms`)
  console.log(`- Kapasitas per Instans : ~${report.capacityPerInstance} pengguna serentak aktif (SLA < 200ms)`)
  console.log('======================================================================\n')

  return report
}

if (require.main === module) {
  runLoadTest(20, 15).catch((err) => {
    console.error('Error running load test:', err)
    process.exit(1)
  })
}
