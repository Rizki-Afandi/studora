import 'server-only'
import { generateEmbeddings } from '@/server/ingestion/embed'
import { hybridRetrieve, RetrievedChunk } from '@/server/db/raw/retrieve'

export async function retrieveRagChunks(
  userId: string,
  query: string,
  opts?: { materialIds?: string[]; k?: number }
): Promise<RetrievedChunk[]> {
  const [vector] = await generateEmbeddings([query])
  return hybridRetrieve(userId, vector, query, opts)
}

