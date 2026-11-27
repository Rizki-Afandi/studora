import 'server-only'

export interface ExtractedPage {
  pageNumber: number
  text: string
  headings: string[]
}

export interface ExtractionResult {
  pages: ExtractedPage[]
  pageCount: number
  totalCharacters: number
}

export function extractTextOrMarkdown(content: string): ExtractionResult {
  const lines = content.split('\n')
  const headings: string[] = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('#')) {
      const headingText = trimmed.replace(/^#+\s*/, '')
      if (headingText) headings.push(headingText)
    }
  }

  // Treat as 1 page or split by form feed / 3000 chars
  const pages: ExtractedPage[] = [
    {
      pageNumber: 1,
      text: content,
      headings,
    },
  ]

  return {
    pages,
    pageCount: 1,
    totalCharacters: content.length,
  }
}

