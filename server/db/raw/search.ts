import 'server-only'
import { prisma } from '@/server/db/client'
import { Prisma } from '@prisma/client'

export interface SearchResultItem {
  entity_type: string
  entity_id: string
  title: string
  snippet: string
  score: number
}

/**
 * OPT-D09: Pencarian berperingkat setelah dibatasi (Limit-then-Headline).
 * Mengambil <= 200 kandidat teratas via indeks GIN tsv, baru menghitung ts_headline
 * hanya untuk hasil halaman akhir (limit) untuk menghemat CPU.
 */
export async function searchEntities(
  userId: string,
  query: string,
  limit: number = 20
): Promise<SearchResultItem[]> {
  const optD09Enabled = process.env.OPT_D09 !== 'false'

  if (optD09Enabled) {
    const candidateLimit = Math.max(1, Math.min(limit, 50))
    const sql = Prisma.sql`
      WITH candidates AS (
        SELECT entity_type, entity_id, title, body,
               ts_rank_cd(tsv, q) AS score
        FROM search_index, websearch_to_tsquery('simple', ${query}) q
        WHERE user_id = ${userId} AND tsv @@ q
        ORDER BY score DESC
        LIMIT ${candidateLimit}
      )
      SELECT entity_type, entity_id, title,
             ts_headline('simple', body, websearch_to_tsquery('simple', ${query}), 'StartSel=<b>, StopSel=</b>, MaxWords=25, MinWords=10') AS snippet,
             score
      FROM candidates
      ORDER BY score DESC;
    `

    try {
      const results = await prisma.$queryRaw<SearchResultItem[]>(sql)
      if (results) {
        return results
      }
    } catch (err) {
      console.warn('[Search OPT-D09] Gagal query FTS teroptimasi, fallback ke trigram/ilike:', err)
    }
  }

  // Fallback jika tsv query kosong / gagal: pencarian substring atau trigram title
  const fallbackSql = Prisma.sql`
    SELECT entity_type, entity_id, title,
           SUBSTRING(body FROM 1 FOR 150) AS snippet,
           1.0 AS score
    FROM search_index
    WHERE user_id = ${userId} AND (title ILIKE ${'%' + query + '%'} OR body ILIKE ${'%' + query + '%'})
    LIMIT ${limit}
  `
  try {
    return await prisma.$queryRaw<SearchResultItem[]>(fallbackSql)
  } catch {
    return []
  }
}
