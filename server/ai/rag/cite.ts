import 'server-only'
import { RetrievedChunk } from '@/server/db/raw/retrieve'

export interface SourceRef {
  material_id: string
  chunk_id?: string
  page?: number
  quote?: string
}

export function validateRefs(
  refs: SourceRef[] | undefined | null,
  allowedChunks: RetrievedChunk[]
): SourceRef[] {
  if (!refs || !Array.isArray(refs)) return []

  const chunkMap = new Map<string, RetrievedChunk>()
  for (const c of allowedChunks) {
    chunkMap.set(c.chunk_id, c)
  }

  const validRefs: SourceRef[] = []

  for (const ref of refs) {
    if (!ref.chunk_id) {
      // If no chunk_id, keep only if material_id is present
      if (ref.material_id) validRefs.push(ref)
      continue
    }

    const chunk = chunkMap.get(ref.chunk_id)
    if (!chunk) {
      // Discard reference with chunk_id outside the allowed set
      continue
    }

    const finalMaterialId = ref.material_id || chunk.material_id
    const finalPage = ref.page ?? chunk.page_start

    let finalQuote: string | undefined = undefined
    if (ref.quote) {
      const truncated = ref.quote.slice(0, 200)
      if (chunk.content.includes(truncated)) {
        finalQuote = truncated
      }
    }

    validRefs.push({
      material_id: finalMaterialId,
      chunk_id: ref.chunk_id,
      page: finalPage,
      quote: finalQuote,
    })
  }

  return validRefs
}

