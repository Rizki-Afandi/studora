import { CitationSource } from '../tools/types'

export interface ValidatedCitation {
  citeKey: string
  materialId: string
  title: string
  pageNumber?: number | null
  chunkIndex?: number | null
  snippet: string
}

/**
 * Validasi dan ekstraksi sitasi [cN] dari teks jawaban model (§9.3).
 * Hanya sitasi yang benar-benar tercatat dalam `knownCitations` (hasil dari tool baca)
 * yang dianggap valid.
 */
export function extractAndValidateCitations(
  text: string,
  knownCitations?: Map<string, CitationSource>
): ValidatedCitation[] {
  if (!text || !knownCitations || knownCitations.size === 0) {
    return []
  }

  const regex = /\[(c\d+)\]/g
  const matches = text.matchAll(regex)
  const referencedKeys = new Set<string>()

  for (const match of matches) {
    const key = match[1]
    if (knownCitations.has(key)) {
      referencedKeys.add(key)
    }
  }

  const result: ValidatedCitation[] = []
  for (const key of referencedKeys) {
    const source = knownCitations.get(key)
    if (source) {
      result.push({
        citeKey: source.citeKey,
        materialId: source.materialId,
        title: source.title,
        pageNumber: source.pageNumber,
        chunkIndex: source.chunkIndex,
        snippet: source.snippet,
      })
    }
  }

  return result
}

