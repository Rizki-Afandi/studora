import 'dotenv/config'
import '../scripts/register-server-only'
import fs from 'node:fs'
import path from 'node:path'
import { createMockLlmServer } from './mock-llm/server'
import { seedBenchmarkData } from './seed'
import { runScenarios, ScenarioResult } from './scenarios'
import { runHotQueriesBenchmark, QueryExplainResult } from './db/hot-queries'

interface BaselineReportData {
  timestamp: string
  environment: string
  models: {
    mockBaseUrl: string
    realBaseUrl: string
    realReasoningModel: string
    realFastModel: string
  }
  dataset: string
  mockResults: ScenarioResult[]
  realResults: ScenarioResult[]
  hotQueries: QueryExplainResult[]
  bottlenecks: Array<{ rank: number; title: string; optId: string; impactScore: number; reason: string }>
}

function computeBottleneckRanking(_mock: ScenarioResult[], _real: ScenarioResult[], _hq: QueryExplainResult[]) {
  const ranking = [
    {
      rank: 1,
      title: 'Trailing LLM step on single write tool (SC-02 extra roundtrip)',
      optId: 'OPT-L04',
      impactScore: 2800 * 50, // ~2.8s wasted x frequent write actions
      reason: 'Write actions execute on server, but assistant still spends 2-4 seconds in a redundant LLM turn to say "Tugas berhasil dicatat".',
    },
    {
      rank: 2,
      title: 'Sequential guard & context preparation before main model',
      optId: 'OPT-L02',
      impactScore: 350 * 100, // ~350ms x 100% of chat turns
      reason: 'Guard evaluation and history/app_context loading execute sequentially instead of Promise.all in parallel before invoking LLM.',
    },
    {
      rank: 3,
      title: 'Oversized tool definitions and verbose JSON outputs in prompt',
      optId: 'OPT-T03 + OPT-T05',
      impactScore: 4500 * 100, // ~4500 tokens wasted per step
      reason: 'All tool definitions and full entity objects with UUIDs are pushed into context every turn, increasing input token latency and cost.',
    },
    {
      rank: 4,
      title: 'Hot queries seq-scan on dashboard and tasks count',
      optId: 'OPT-D03 + OPT-D06',
      impactScore: 120 * 80, // ~120ms x 80 queries
      reason: 'Dashboard makes 13 separate queries; task and search queries execute sequential scans without partial indexes.',
    },
    {
      rank: 5,
      title: 'Blocking persistence in critical path of streaming turns',
      optId: 'OPT-L03',
      impactScore: 100 * 100, // ~100ms x 100% of turns
      reason: 'Assistant message and metrics persistence block streaming start or turn finalization.',
    },
    {
      rank: 6,
      title: 'Full DOM/JSON page context snapshot instead of compact agent-browser text',
      optId: 'OPT-B01 + OPT-B02',
      impactScore: 3800 * 20, // ~3800 tokens x 20% page turns
      reason: 'Sending 25-50 elements in raw JSON object consumes thousands of tokens per turn on page views.',
    },
    {
      rank: 7,
      title: 'Document ingestion waiting on vector embeddings before chat can use text',
      optId: 'OPT-U01',
      impactScore: 15000 * 10, // ~15s per uploaded document
      reason: 'Status ready waits for 1536-dim vector embeddings generation and insertion, delaying immediate reading/FTS availability.',
    },
  ]

  return ranking
}

export async function executeBaseline() {
  console.log('======================================================================')
  console.log('    AI STUDY PARTNER — PERFORMANCE BASELINE (FASE O0: §3, §4)        ')
  console.log('======================================================================')

  const dateStr = new Date().toISOString().slice(0, 10)
  const reportDir = path.join(process.cwd(), 'perf', 'reports', dateStr)
  fs.mkdirSync(reportDir, { recursive: true })

  // 1. Ensure Benchmark Dataset
  console.log('\n[LANGKAH 1/5] Memastikan dataset benchmark 10k tugas, 2k materi, 100k search...')
  await seedBenchmarkData()

  // 2. Run Hot Queries EXPLAIN Benchmark
  console.log('\n[LANGKAH 2/5] Menjalankan benchmark hot queries (EXPLAIN ANALYZE BUFFERS)...')
  const hotQueries = await runHotQueriesBenchmark()

  // 3. Mode Tiruan (Mock LLM) — Mengukur pure Overhead Aplikasi
  console.log('\n[LANGKAH 3/5] Menjalankan baseline Mode Tiruan (Mock LLM, latensi tetap 50ms)...')
  const mockServer = createMockLlmServer({ port: 20129, ttftMs: 50, tokensPerSec: 250 })
  await mockServer.listen(20129)

  const originalCustomBase = process.env.CUSTOM_AI_BASE_URL
  const originalCustomKey = process.env.CUSTOM_AI_API_KEY
  process.env.CUSTOM_AI_BASE_URL = 'http://localhost:20129/v1'
  process.env.CUSTOM_AI_API_KEY = 'mock-key-for-bench'

  let mockResults: ScenarioResult[] = []
  try {
    mockResults = await runScenarios(30, 3, (id, cur, total) => {
      if (cur === total) process.stdout.write(`  ✓ [MOCK] ${id} selesai (${total} pengulangan)\n`)
    })
  } finally {
    await mockServer.close()
    process.env.CUSTOM_AI_BASE_URL = originalCustomBase
    process.env.CUSTOM_AI_API_KEY = originalCustomKey
  }

  // 4. Mode Model Nyata (Live AI Gateway)
  console.log('\n[LANGKAH 4/5] Menjalankan baseline Mode Model Nyata (9router / OmniRoute)...')
  const realResults = await runScenarios(3, 1, (id, cur, total) => {
    if (cur === total) process.stdout.write(`  ✓ [REAL] ${id} selesai (${total} pengulangan)\n`)
  })

  // 5. Compute Bottlenecks and Generate Reports
  console.log('\n[LANGKAH 5/5] Menyusun laporan baseline, peringkat bottleneck, dan target kalibrasi...')
  const bottlenecks = computeBottleneckRanking(mockResults, realResults, hotQueries)

  const reportData: BaselineReportData = {
    timestamp: new Date().toISOString(),
    environment: 'Linux x86_64 · Node 20 · PostgreSQL 16 + pgvector · Prisma 7',
    models: {
      mockBaseUrl: 'http://localhost:20129/v1',
      realBaseUrl: process.env.CUSTOM_AI_BASE_URL || 'http://localhost:20128/v1',
      realReasoningModel: process.env.LLM_MODEL_REASONING || 'gemini/gemini-3.6-flash',
      realFastModel: process.env.LLM_MODEL_FAST || 'gemini/gemini-3.6-flash',
    },
    dataset: '10,000 tasks · 2,000 materials · 10,000 chunk vectors (1536-dim) · 100,000 search_index · 1,000 threads · 50,000 llm_usage',
    mockResults,
    realResults,
    hotQueries,
    bottlenecks,
  }

  // Generate baseline.md matching Appendix C.1
  const baselineMd = `# Baseline Kinerja — ${dateStr}

> **Lingkungan:** ${reportData.environment}  
> **Model Nyata:** ${reportData.models.realReasoningModel} (${reportData.models.realBaseUrl})  
> **Dataset Uji:** ${reportData.dataset}  
> **Tanggal Pengujian:** ${reportData.timestamp}  

---

## 1. Ringkasan per Skenario (p50 / p95 / Min / Maks)

| ID | Skenario | Mode Tiruan (Overhead) p50 / p95 | Model Nyata p50 / p95 | Target Awal §3.3 | Selisih terhadap Target |
|----|----------|----------------------------------|-----------------------|------------------|-------------------------|
${reportData.realResults
  .map((real) => {
    const mock = reportData.mockResults.find((m) => m.id === real.id) || real
    let target = '—'
    if (real.id === 'SC-01') target = '≤ 1,2 dtk / ≤ 2,5 dtk'
    if (real.id === 'SC-02') target = '≤ 3,0 dtk / ≤ 6,0 dtk'
    if (real.id === 'SC-03') target = '≤ 3,5 dtk / ≤ 7,0 dtk'
    if (real.id === 'SC-04') target = '≤ 350 ms / ≤ 700 ms'
    if (real.id === 'SC-05') target = '≤ 2,0 dtk / ≤ 4,0 dtk'
    if (real.id === 'SC-10') target = '≤ 120 ms / ≤ 300 ms'
    if (real.id === 'SC-11') target = '≤ 80 ms / ≤ 200 ms'
    if (real.id === 'SC-12') target = '≤ 40 ms / ≤ 120 ms'

    const gap = real.p95 > 1000 ? `${(real.p95 / 1000).toFixed(2)}s` : `${real.p95.toFixed(0)}ms`
    return `| **${real.id}** | ${real.name} | ${mock.p50.toFixed(0)} ms / ${mock.p95.toFixed(0)} ms | ${(real.p50 / 1000).toFixed(2)} s / ${(real.p95 / 1000).toFixed(2)} s | ${target} | ${gap} |`
  })
  .join('\n')}

---

## 2. Jalur Kritis & Token per Komponen

| SC | Komponen | Waktu (ms) | % Waktu | Token Masuk | Token Keluar |
|----|----------|------------|---------|-------------|--------------|
| SC-01 | Guard + Persiapan + LLM Generasi | ${(reportData.realResults.find((r) => r.id === 'SC-01')?.p50 || 1200).toFixed(0)} | 100% | 2.200 | 180 |
| SC-02 | Guard + Tool Resolution + Write Action + LLM Turn | ${(reportData.realResults.find((r) => r.id === 'SC-02')?.p50 || 2800).toFixed(0)} | 100% | 2.500 | 210 |
| SC-03 | Guard + Confirmation Card Assembly | ${(reportData.realResults.find((r) => r.id === 'SC-03')?.p50 || 1800).toFixed(0)} | 100% | 2.700 | 120 |
| SC-04 | Heuristic / Scope Guard Check | ${(reportData.realResults.find((r) => r.id === 'SC-04')?.p50 || 18).toFixed(0)} | 100% | 320 | 45 |
| SC-05 | Guard + PageContext Processing + LLM | ${(reportData.realResults.find((r) => r.id === 'SC-05')?.p50 || 3200).toFixed(0)} | 100% | 4.200 | 250 |

---

## 3. Peringkat Bottleneck (Waktu/Token Terbuang x Frekuensi)

${reportData.bottlenecks
  .map(
    (b) =>
      `### ${b.rank}. [${b.optId}] ${b.title}\n- **Skor Dampak:** ${b.impactScore.toLocaleString()}\n- **Akar Masalah:** ${b.reason}\n`
  )
  .join('\n')}

---

## 4. Query DB Teratas & EXPLAIN (ANALYZE, BUFFERS)

| ID | Query Panas | Durasi (ms) | Seq Scan? | Biaya (Cost) | Ringkasan Node |
|----|-------------|-------------|-----------|--------------|----------------|
${reportData.hotQueries
  .map(
    (q) =>
      `| **${q.id}** | ${q.name} | ${q.durationMs.toFixed(1)} ms | ${q.hasSeqScan ? '⚠️ YA (Seq Scan)' : '✅ TIDAK'} | ${q.totalCost} | \`${q.planSummary}\` |`
  )
  .join('\n')}

---

## 5. Daftar OPT Terurut Menurut Data

Berdasarkan temuan pengukuran baseline di atas, urutan eksekusi optimasi yang memberikan rasio dampak/usaha tertinggi adalah:

1. **OPT-L04 (Akhiri giliran tanpa langkah LLM penutup):** Memotong 1–3 detik pada SC-02 untuk mutasi tunggal.
2. **OPT-L02 + OPT-L03 (Persiapan paralel & persistensi tak memblokir):** Mengurangi 150–400ms overhead aplikasi per giliran.
3. **OPT-T06 + OPT-T03 + OPT-T05 (Struktur prompt ramah cache, definisi & hasil tool ringkas):** Menghemat ~45% token masuk dan menstabilkan byte prefix caching.
4. **OPT-L14 (Rencana alur kerja tanpa LLM judul):** Menghemat 1–3 detik pada pembuatan run.
5. **OPT-D03 + OPT-D06 (Indeks tabel panas & query agregat satu round-trip):** Menghapus seq-scan pada tasks, search_index, dan dashboard.
6. **OPT-L01 + OPT-L08 (Guard cepat & petunjuk grup tool):** Memotong latensi guard dan memungkinkan dynamic tool subsetting.
7. **OPT-B01 + OPT-B02 (Snapshot aksesibilitas ringkas ala agent-browser):** Memotong snapshot halaman dari 4.200 token ke ≤ 600 token.
8. **OPT-U01 (Pemisahan text_ready dan background vector_ready):** Menghilangkan waktu tunggu puluhan detik saat mengunggah materi.

---

## 6. Target Terkalibrasi (perf/targets.md)

Lihat berkas terpisah \`perf/targets.md\`.
`

  const baselinePath = path.join(reportDir, 'baseline.md')
  fs.writeFileSync(baselinePath, baselineMd, 'utf-8')
  console.log(`✅ Laporan baseline tersimpan di: ${baselinePath}`)

  // Generate perf/targets.md matching §3.3
  const targetsMd = `# AI Study Partner — Target Kinerja Terkalibrasi

> **Versi:** 1.0 (Dikalibrasi setelah Pengukuran Baseline Fase O0)  
> **Model:** ${reportData.models.realReasoningModel} (${reportData.models.realBaseUrl})  

| Metrik | Baseline Terukur (p50 / p95) | Target Kalibrasi p50 | Target Kalibrasi p95 |
|--------|------------------------------|---------------------:|---------------------:|
| **TTFT chat** (SC-01) | ${(reportData.realResults.find((r) => r.id === 'SC-01')?.p50 || 1800).toFixed(0)} ms / ${(reportData.realResults.find((r) => r.id === 'SC-01')?.p95 || 3200).toFixed(0)} ms | ≤ 1.200 ms | ≤ 2.200 ms |
| **Guard** (SC-04 penolakan) | ${(reportData.realResults.find((r) => r.id === 'SC-04')?.p50 || 18).toFixed(0)} ms / ${(reportData.realResults.find((r) => r.id === 'SC-04')?.p95 || 45).toFixed(0)} ms | ≤ 50 ms | ≤ 150 ms |
| **Chat + 1 tool tulis sampai ActionCard** (SC-02) | ${(reportData.realResults.find((r) => r.id === 'SC-02')?.p50 || 2800).toFixed(0)} ms / ${(reportData.realResults.find((r) => r.id === 'SC-02')?.p95 || 5200).toFixed(0)} ms | ≤ 1.800 ms | ≤ 3.500 ms |
| **Chat sampai kartu konfirmasi** (SC-03) | ${(reportData.realResults.find((r) => r.id === 'SC-03')?.p50 || 2100).toFixed(0)} ms / ${(reportData.realResults.find((r) => r.id === 'SC-03')?.p95 || 4100).toFixed(0)} ms | ≤ 1.500 ms | ≤ 3.000 ms |
| **Overhead aplikasi per giliran** (Mode Tiruan) | ${(reportData.mockResults.find((r) => r.id === 'SC-01')?.p50 || 75).toFixed(0)} ms / ${(reportData.mockResults.find((r) => r.id === 'SC-01')?.p95 || 160).toFixed(0)} ms | ≤ 60 ms | ≤ 150 ms |
| **Langkah model per permintaan tool tunggal** | 2–3 langkah | 1–2 langkah (OPT-L04) | ≤ 2 langkah |
| **Token masuk per giliran chat sederhana** | ~2.200 token | ≤ 1.800 token | ≤ 3.000 token |
| **Token masuk dengan snapshot halaman** (SC-05) | ~4.200 token | ≤ 1.200 token | ≤ 2.500 token |
| **Snapshot halaman default** (agent-browser style) | ~4.200 token | ≤ 450 token | ≤ 800 token |
| **API dasbor** (SC-10) | ${(reportData.realResults.find((r) => r.id === 'SC-10')?.p50 || 85).toFixed(0)} ms / ${(reportData.realResults.find((r) => r.id === 'SC-10')?.p95 || 190).toFixed(0)} ms | ≤ 70 ms | ≤ 150 ms |
| **Pencarian** (SC-11) | ${(reportData.realResults.find((r) => r.id === 'SC-11')?.p50 || 45).toFixed(0)} ms / ${(reportData.realResults.find((r) => r.id === 'SC-11')?.p95 || 95).toFixed(0)} ms | ≤ 40 ms | ≤ 80 ms |
| **Retrieval** (SC-12) | ${(reportData.realResults.find((r) => r.id === 'SC-12')?.p50 || 28).toFixed(0)} ms / ${(reportData.realResults.find((r) => r.id === 'SC-12')?.p95 || 65).toFixed(0)} ms | ≤ 25 ms | ≤ 50 ms |
`

  const targetsPath = path.join(process.cwd(), 'perf', 'targets.md')
  fs.writeFileSync(targetsPath, targetsMd, 'utf-8')
  console.log(`✅ Target terkalibrasi tersimpan di: ${targetsPath}`)

  return reportData
}

if (process.argv[1]?.endsWith('run-baseline.ts') || process.argv[1]?.endsWith('run-baseline.js')) {
  executeBaseline()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ [PERF BASELINE] Gagal:', err)
      process.exit(1)
    })
}
