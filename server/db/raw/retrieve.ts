import 'server-only'
import { prisma } from '@/server/db/client'
import { Prisma } from '@prisma/client'

export interface RetrievedChunk {
  chunk_id: string
  material_id: string
  page_start: number
  page_end: number
  heading: string | null
  content: string
  score: number
}

interface FusedRow {
  chunk_id: string
  material_id: string
  page_start: number
  page_end: number
  heading: string | null
  content: string
  score: number | string | Prisma.Decimal
}

interface VectorRow {
  id: string
  material_id: string
  page_start: number
  page_end: number
  heading: string | null
  content: string
  distance: number
}

interface LexicalRow {
  id: string
  material_id: string
  page_start: number
  page_end: number
  heading: string | null
  content: string
  rank: number
}

/**
 * OPT-D01: Satu query SQL terfusi (Fused Retrieval) menggabungkan pemindaian vektor,
 * leksikal FTS, dan Reciprocal Rank Fusion (RRF) dalam 1 round-trip DB.
 * Memanfaatkan indeks ter-scope material_id untuk pencarian eksak cepat (< 10ms).
 */
export async function hybridRetrieve(
  userId: string,
  queryVector: string,
  queryText: string,
  opts?: { materialIds?: string[]; k?: number }
): Promise<RetrievedChunk[]> {
  const k = opts?.k || 8
  const materialIds = opts?.materialIds
  const optD01Enabled = process.env.OPT_D01 !== 'false'

  if (optD01Enabled && queryVector && queryVector.startsWith('[')) {
    try {
      const materialFilter =
        materialIds && materialIds.length > 0
          ? Prisma.sql`AND material_id = ANY(${materialIds}::uuid[])`
          : Prisma.empty

      const fusedQuery = Prisma.sql`
        WITH vec AS (
          SELECT id, row_number() OVER (ORDER BY embedding <=> ${queryVector}::vector) AS r
          FROM material_chunks
          WHERE user_id = ${userId}
            ${materialFilter}
          ORDER BY embedding <=> ${queryVector}::vector
          LIMIT 30
        ), lex AS (
          SELECT id, row_number() OVER (ORDER BY ts_rank_cd(tsv, q) DESC) AS r
          FROM material_chunks, websearch_to_tsquery('simple', ${queryText}) q
          WHERE user_id = ${userId}
            ${materialFilter}
            AND (tsv @@ q OR q = ''::tsquery)
          ORDER BY ts_rank_cd(tsv, q) DESC
          LIMIT 30
        ), fused AS (
          SELECT id, SUM(1.0 / (60 + r)) AS score
          FROM (SELECT id, r FROM vec UNION ALL SELECT id, r FROM lex) u
          GROUP BY id
        )
        SELECT c.id AS chunk_id, c.material_id, c.page_start, c.page_end, c.heading, c.content, f.score
        FROM fused f JOIN material_chunks c ON c.id = f.id
        ORDER BY f.score DESC
        LIMIT ${k};
      `

      const rows = await prisma.$queryRaw<FusedRow[]>(fusedQuery)
      if (rows && rows.length > 0) {
        return rows.map((r) => ({
          chunk_id: r.chunk_id,
          material_id: r.material_id,
          page_start: r.page_start,
          page_end: r.page_end,
          heading: r.heading,
          content: r.content,
          score: typeof r.score === 'number' ? r.score : Number(r.score),
        }))
      }
    } catch (fusedErr) {
      console.warn('[HybridRetrieve OPT-D01] Fused query fallback to two-pass:', fusedErr)
    }
  }

  // Fallback dua lintasan jika queryVector tidak berbentuk array atau jika terjadi error sintaks
  // 1. Vector Search
  let vectorQuery = Prisma.sql`
    SELECT id, material_id, page_start, page_end, heading, content,
           (embedding <=> ${queryVector}::vector) AS distance
    FROM material_chunks
    WHERE user_id = ${userId}
  `
  if (materialIds && materialIds.length > 0) {
    vectorQuery = Prisma.sql`${vectorQuery} AND material_id = ANY(${materialIds}::uuid[])`
  }
  vectorQuery = Prisma.sql`${vectorQuery} ORDER BY distance ASC LIMIT 30`

  let vectorRows: VectorRow[] = []
  try {
    vectorRows = await prisma.$queryRaw<VectorRow[]>(vectorQuery)
  } catch {
    vectorRows = []
  }

  // 2. Lexical Search
  let lexicalQuery = Prisma.sql`
    SELECT id, material_id, page_start, page_end, heading, content,
           ts_rank_cd(tsv, websearch_to_tsquery('simple', ${queryText})) AS rank
    FROM material_chunks
    WHERE user_id = ${userId}
  `
  if (materialIds && materialIds.length > 0) {
    lexicalQuery = Prisma.sql`${lexicalQuery} AND material_id = ANY(${materialIds}::uuid[])`
  }
  lexicalQuery = Prisma.sql`${lexicalQuery} ORDER BY rank DESC LIMIT 30`

  let lexicalRows: LexicalRow[] = []
  try {
    lexicalRows = await prisma.$queryRaw<LexicalRow[]>(lexicalQuery)
  } catch {
    lexicalRows = []
  }

  // 3. Reciprocal Rank Fusion (RRF)
  const scoreMap = new Map<string, { chunk: RetrievedChunk; rrfScore: number }>()

  vectorRows.forEach((row, rank) => {
    const rrf = 1 / (60 + rank + 1)
    scoreMap.set(row.id, {
      chunk: {
        chunk_id: row.id,
        material_id: row.material_id,
        page_start: row.page_start,
        page_end: row.page_end,
        heading: row.heading,
        content: row.content,
        score: rrf,
      },
      rrfScore: rrf,
    })
  })

  lexicalRows.forEach((row, rank) => {
    const rrf = 1 / (60 + rank + 1)
    if (scoreMap.has(row.id)) {
      const entry = scoreMap.get(row.id)!
      entry.rrfScore += rrf
      entry.chunk.score = entry.rrfScore
    } else {
      scoreMap.set(row.id, {
        chunk: {
          chunk_id: row.id,
          material_id: row.material_id,
          page_start: row.page_start,
          page_end: row.page_end,
          heading: row.heading,
          content: row.content,
          score: rrf,
        },
        rrfScore: rrf,
      })
    }
  })

  return Array.from(scoreMap.values())
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .slice(0, k)
    .map((e) => e.chunk)
}
