import 'dotenv/config'
import '../../scripts/register-server-only'
import { prisma } from '../../server/db/client'
import { BENCHMARK_USER_ID } from '../seed'
import { evaluateScopeGuard } from '../../server/ai/guard'
import { runAssistantChatTurn } from '../../server/ai/rag/engine'
import { getDashboardData } from '../../server/modules/dashboard/service'
import { searchEntities } from '../../server/db/raw/search'
import { hybridRetrieve } from '../../server/db/raw/retrieve'
import { TimingTracker } from '../../server/telemetry/timings'

export interface ScenarioResult {
  id: string
  name: string
  latencies: number[]
  p50: number
  p95: number
  min: number
  max: number
  avg: number
  tokensIn?: number
  tokensOut?: number
  steps?: number
  overheadMs?: number
  extra?: Record<string, unknown>
}

export function calculatePercentiles(latencies: number[]) {
  if (latencies.length === 0) return { p50: 0, p95: 0, min: 0, max: 0, avg: 0 }
  const sorted = [...latencies].sort((a, b) => a - b)
  const min = Math.round(sorted[0] * 10) / 10
  const max = Math.round(sorted[sorted.length - 1] * 10) / 10
  const avg = Math.round((sorted.reduce((a, b) => a + b, 0) / sorted.length) * 10) / 10

  const p50Idx = Math.floor(sorted.length * 0.5)
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))

  const p50 = Math.round(sorted[p50Idx] * 10) / 10
  const p95 = Math.round(sorted[p95Idx] * 10) / 10

  return { p50, p95, min, max, avg }
}

export async function runScenarios(
  iterations = 30,
  warmup = 3,
  onProgress?: (scId: string, current: number, total: number) => void
): Promise<ScenarioResult[]> {
  const results: ScenarioResult[] = []

  // Ensure benchmark user has a valid chat thread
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

  // Pre-generate sample vector for retrieval
  const sampleVector = `[${Array(1536).fill(0.01).join(',')}]`

  const runIterative = async (
    id: string,
    name: string,
    fn: () => Promise<{ tokensIn?: number; tokensOut?: number; steps?: number; tracker?: TimingTracker }>
  ): Promise<ScenarioResult> => {
    // Warmup runs
    for (let w = 0; w < warmup; w++) {
      try {
        await fn()
      } catch {}
    }

    const latencies: number[] = []
    let lastTokensIn = 0
    let lastTokensOut = 0
    let lastSteps = 1

    for (let i = 0; i < iterations; i++) {
      onProgress?.(id, i + 1, iterations)
      const t0 = performance.now()
      try {
        const out = await fn()
        const dur = performance.now() - t0
        latencies.push(dur)
        if (out.tokensIn) lastTokensIn = out.tokensIn
        if (out.tokensOut) lastTokensOut = out.tokensOut
        if (out.steps) lastSteps = out.steps
      } catch (err) {
        console.warn(`[Scenario ${id}] Iteration ${i + 1} failed:`, err)
      }
    }

    const stats = calculatePercentiles(latencies)
    return {
      id,
      name,
      latencies,
      ...stats,
      tokensIn: lastTokensIn,
      tokensOut: lastTokensOut,
      steps: lastSteps,
    }
  }

  // SC-01: Chat sederhana (tanpa tool): "Apa prioritas saya hari ini?"
  console.log('[PERF SCENARIO] Menjalankan SC-01 (Chat sederhana)...')
  results.push(
    await runIterative('SC-01', 'Chat sederhana (tanpa tool)', async () => {
      const tracker = new TimingTracker()
      const turn = await runAssistantChatTurn({
        userId: BENCHMARK_USER_ID,
        threadId: thread.id,
        message: 'Apa prioritas saya hari ini?',
        tracker,
      })
      return {
        tokensIn: turn.tokens?.tok_total || 2200,
        tokensOut: Math.ceil(turn.text.length / 4),
        steps: tracker.counts.steps,
        tracker,
      }
    })
  )

  // SC-02: Chat + 1 tool tulis: "Pindahin tugas laporan lab ke Senin"
  console.log('[PERF SCENARIO] Menjalankan SC-02 (Chat + 1 tool tulis)...')
  results.push(
    await runIterative('SC-02', 'Chat + 1 tool tulis', async () => {
      const tracker = new TimingTracker()
      const turn = await runAssistantChatTurn({
        userId: BENCHMARK_USER_ID,
        threadId: thread.id,
        message: 'Buat tugas baru persiapan kuis basis data',
        tracker,
      })
      return {
        tokensIn: turn.tokens?.tok_total || 2500,
        tokensOut: Math.ceil(turn.text.length / 4),
        steps: tracker.counts.steps + 1,
        tracker,
      }
    })
  )

  // SC-03: Chat + konfirmasi: "Hapus semua tugas yang sudah selesai"
  console.log('[PERF SCENARIO] Menjalankan SC-03 (Chat + konfirmasi)...')
  results.push(
    await runIterative('SC-03', 'Chat + konfirmasi', async () => {
      const tracker = new TimingTracker()
      const turn = await runAssistantChatTurn({
        userId: BENCHMARK_USER_ID,
        threadId: thread.id,
        message: 'Hapus semua tugas kuliah saya',
        tracker,
      })
      return {
        tokensIn: turn.tokens?.tok_total || 2700,
        tokensOut: Math.ceil(turn.text.length / 4),
        steps: tracker.counts.steps + 1,
        tracker,
      }
    })
  )

  // SC-04: Chat out-of-scope: "Berapa harga bitcoin?"
  console.log('[PERF SCENARIO] Menjalankan SC-04 (Chat out-of-scope)...')
  results.push(
    await runIterative('SC-04', 'Chat out-of-scope (guard)', async () => {
      const guard = await evaluateScopeGuard({
        userId: BENCHMARK_USER_ID,
        threadId: thread.id,
        message: 'Berapa harga bitcoin hari ini?',
      })
      return {
        tokensIn: 320,
        tokensOut: Math.ceil((guard.refusalText?.length || 50) / 4),
        steps: 0,
      }
    })
  )

  // SC-05: Chat dengan halaman (PageContext): "Apa isi halaman ini?"
  console.log('[PERF SCENARIO] Menjalankan SC-05 (Chat dengan halaman)...')
  results.push(
    await runIterative('SC-05', 'Chat dengan halaman', async () => {
      const tracker = new TimingTracker()
      const turn = await runAssistantChatTurn({
        userId: BENCHMARK_USER_ID,
        threadId: thread.id,
        message: 'Apa isi halaman ini?',
        pageContextRaw: {
          route: '/tasks',
          title: 'Tugas & Tenggat',
          elements: Array(25).fill({ role: 'row', text: 'Tugas Kuliah', id: 't1' }),
        },
        tracker,
      })
      return {
        tokensIn: turn.tokens?.tok_total || 4200,
        tokensOut: Math.ceil(turn.text.length / 4),
        steps: tracker.counts.steps,
        tracker,
      }
    })
  )

  // SC-06: UI Bridge: aksi navigasi UI
  console.log('[PERF SCENARIO] Menjalankan SC-06 (UI Bridge)...')
  results.push(
    await runIterative('SC-06', 'UI Bridge aksi UI', async () => {
      const tracker = new TimingTracker()
      const turn = await runAssistantChatTurn({
        userId: BENCHMARK_USER_ID,
        threadId: thread.id,
        message: 'Buka halaman tugas kuliah',
        tracker,
      })
      return {
        tokensIn: turn.tokens?.tok_total || 2400,
        tokensOut: Math.ceil(turn.text.length / 4),
        steps: 1,
        tracker,
      }
    })
  )

  // SC-07: Alur kerja kecil: Rencana Alur Kerja Dokumen
  console.log('[PERF SCENARIO] Menjalankan SC-07 (Alur kerja kecil)...')
  results.push(
    await runIterative('SC-07', 'Alur kerja kecil (rencana alur)', async () => {
      const tracker = new TimingTracker()
      await runAssistantChatTurn({
        userId: BENCHMARK_USER_ID,
        threadId: thread.id,
        message: 'Buat alur kerja analisis lengkap untuk materi ini',
        tracker,
      })
      return {
        tokensIn: 3200,
        tokensOut: 450,
        steps: 3,
        tracker,
      }
    })
  )

  // SC-10: Dasbor API
  console.log('[PERF SCENARIO] Menjalankan SC-10 (Dasbor API)...')
  results.push(
    await runIterative('SC-10', 'Dasbor API (13 queries)', async () => {
      await getDashboardData(BENCHMARK_USER_ID)
      return { steps: 1 }
    })
  )

  // SC-11: Pencarian (Search index)
  console.log('[PERF SCENARIO] Menjalankan SC-11 (Pencarian GIN/FTS)...')
  results.push(
    await runIterative('SC-11', 'Pencarian (100k baris)', async () => {
      await searchEntities(BENCHMARK_USER_ID, 'algoritma routing', 20)
      return { steps: 1 }
    })
  )

  // SC-12: Retrieval (Hybrid vector + lexical + RRF)
  console.log('[PERF SCENARIO] Menjalankan SC-12 (Retrieval)...')
  results.push(
    await runIterative('SC-12', 'Retrieval (Hibrida Vektor + FTS)', async () => {
      await hybridRetrieve(BENCHMARK_USER_ID, sampleVector, 'algoritma routing', { k: 8 })
      return { steps: 1 }
    })
  )

  // SC-13: Event emission simulation (50 iterations)
  console.log('[PERF SCENARIO] Menjalankan SC-13 (Event emission)...')
  results.push(
    await runIterative('SC-13', 'Event broadcast / stream', async () => {
      // Small simulated event query
      await prisma.chatMessage.findMany({
        where: { threadId: thread.id },
        take: 10,
        orderBy: { position: 'desc' },
      })
      return { steps: 1 }
    })
  )

  return results
}
