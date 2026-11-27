import 'server-only'
import { ExtractedPage } from './extract/text'

export interface ChunkOutput {
  index: number
  heading: string | null
  content: string
  pageStart: number
  pageEnd: number
  tokenCount: number
}

export function approximateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

export function chunkDocument(pages: ExtractedPage[]): ChunkOutput[] {
  const chunks: ChunkOutput[] = []
  const TARGET_TOKENS = 700
  const MAX_TOKENS = 900
  const OVERLAP_TOKENS = 100

  let currentHeading: string | null = null
  let currentText = ''
  let pageStart = 1
  let pageEnd = 1
  let chunkIndex = 0

  for (const page of pages) {
    if (page.headings.length > 0) {
      currentHeading = page.headings[0]
    }

    const paragraphs = page.text.split(/\n\s*\n/)

    for (const paragraph of paragraphs) {
      const trimmed = paragraph.trim()
      if (!trimmed) continue

      const paragraphTokens = approximateTokens(trimmed)
      const currentTokens = approximateTokens(currentText)

      // If adding this paragraph exceeds target tokens or spans > 3 pages
      if (
        (currentTokens + paragraphTokens > TARGET_TOKENS && currentText.length > 0) ||
        page.pageNumber - pageStart >= 3
      ) {
        chunks.push({
          index: chunkIndex++,
          heading: currentHeading,
          content: currentText.trim(),
          pageStart,
          pageEnd,
          tokenCount: currentTokens,
        })

        // Compute overlap from end of currentText
        const words = currentText.trim().split(/\s+/)
        const overlapWords = words.slice(-Math.min(words.length, OVERLAP_TOKENS))
        currentText = overlapWords.join(' ') + '\n\n' + trimmed
        pageStart = page.pageNumber
        pageEnd = page.pageNumber
      } else {
        if (currentText.length === 0) {
          pageStart = page.pageNumber
        }
        currentText += (currentText ? '\n\n' : '') + trimmed
        pageEnd = page.pageNumber
      }

      // If single chunk exceeds max tokens, force cut
      if (approximateTokens(currentText) >= MAX_TOKENS) {
        chunks.push({
          index: chunkIndex++,
          heading: currentHeading,
          content: currentText.trim(),
          pageStart,
          pageEnd,
          tokenCount: approximateTokens(currentText),
        })
        currentText = ''
        pageStart = page.pageNumber
      }
    }
  }

  // Flush remaining text
  if (currentText.trim().length > 0) {
    chunks.push({
      index: chunkIndex++,
      heading: currentHeading,
      content: currentText.trim(),
      pageStart,
      pageEnd,
      tokenCount: approximateTokens(currentText),
    })
  }

  return chunks
}

