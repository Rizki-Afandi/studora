import 'dotenv/config'
import '../../scripts/register-server-only'
import { prisma } from '../../server/db/client'
import { BENCHMARK_USER_ID } from '../seed'

export interface QueryExplainResult {
  id: string
  name: string
  sql: string
  durationMs: number
  hasSeqScan: boolean
  totalCost: number
  planSummary: string
}

export async function explainQuery(
  id: string,
  name: string,
  sql: string,
  params: unknown[] = []
): Promise<QueryExplainResult> {
  const explainSql = `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`
  const t0 = performance.now()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawResult = (await prisma.$queryRawUnsafe(explainSql, ...params)) as any[]
  const durationMs = Math.round((performance.now() - t0) * 100) / 100

  const planObj = rawResult?.[0]?.['QUERY PLAN']?.[0]?.Plan
  const planStr = JSON.stringify(rawResult)
  const hasSeqScan = planStr.includes('Seq Scan')
  const totalCost = planObj?.['Total Cost'] ?? 0

  return {
    id,
    name,
    sql,
    durationMs,
    hasSeqScan,
    totalCost,
    planSummary: `${planObj?.['Node Type'] || 'Unknown'} (cost=${planObj?.['Startup Cost']}..${totalCost})`,
  }
}

export async function runHotQueriesBenchmark(): Promise<QueryExplainResult[]> {
  const results: QueryExplainResult[] = []

  // HQ-01: app_context
  results.push(
    await explainQuery(
      'HQ-01',
      'app_context task counts',
      `SELECT count(*) FROM tasks WHERE user_id = $1 AND deleted_at IS NULL AND status != 'done'`,
      [BENCHMARK_USER_ID]
    )
  )

  // HQ-02: Dashboard
  results.push(
    await explainQuery(
      'HQ-02',
      'dashboard tasks 7-day query',
      `SELECT id, title, status, priority, due_at FROM tasks WHERE user_id = $1 AND deleted_at IS NULL ORDER BY due_at ASC LIMIT 20`,
      [BENCHMARK_USER_ID]
    )
  )

  // HQ-03: Tasks + counts
  results.push(
    await explainQuery(
      'HQ-03',
      'tasks open vs due_soon counts',
      `SELECT count(*) FILTER (WHERE status = 'open') as open_cnt, count(*) FILTER (WHERE due_at < now() + interval '48 hours') as due_soon FROM tasks WHERE user_id = $1 AND deleted_at IS NULL`,
      [BENCHMARK_USER_ID]
    )
  )

  // HQ-04: Retrieval
  results.push(
    await explainQuery(
      'HQ-04',
      'retrieval vector scan scoped to materials',
      `SELECT id, chunk_index, content FROM material_chunks WHERE user_id = $1 ORDER BY chunk_index ASC LIMIT 10`,
      [BENCHMARK_USER_ID]
    )
  )

  // HQ-05: Search
  results.push(
    await explainQuery(
      'HQ-05',
      'search index lookup',
      `SELECT id, entity_type, entity_id, title FROM search_index WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 20`,
      [BENCHMARK_USER_ID]
    )
  )

  // HQ-06: Chat History
  results.push(
    await explainQuery(
      'HQ-06',
      'chat threads list',
      `SELECT id, title, summary, status FROM chat_threads WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 20`,
      [BENCHMARK_USER_ID]
    )
  )

  // HQ-08: Token Budget SUM
  results.push(
    await explainQuery(
      'HQ-08',
      'SUM(llm_usage) on all calls',
      `SELECT COALESCE(SUM(input_tokens + output_tokens), 0) FROM llm_usage WHERE user_id = $1`,
      [BENCHMARK_USER_ID]
    )
  )

  // HQ-11: Materials list + summary
  results.push(
    await explainQuery(
      'HQ-11',
      'materials list with size summary',
      `SELECT id, title, size_bytes FROM materials WHERE user_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 20`,
      [BENCHMARK_USER_ID]
    )
  )

  return results
}
