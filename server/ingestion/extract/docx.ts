import 'server-only'
import mammoth from 'mammoth'
import { ExtractionResult, ExtractedPage } from './text'
import { AppError } from '@/server/http/errors'

export async function extractDocx(buffer: Buffer): Promise<ExtractionResult> {
  try {
    const [htmlResult, rawResult] = await Promise.all([
      mammoth.convertToHtml({ buffer }),
      mammoth.extractRawText({ buffer }),
    ])

    const cleanText = (rawResult.value || '')
      .replace(/\0/g, '')
      .replace(/[ \t]+/g, ' ')
      .trim()

    if (cleanText.length < 50) {
      throw new AppError(
        'NO_EXTRACTABLE_TEXT',
        422,
        'Dokumen DOCX tidak memuat teks yang cukup untuk dianalisis.'
      )
    }

    // Ekstrak daftar heading dari tag <h1-6>
    const html = htmlResult.value || ''
    const headingMatches = Array.from(html.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi))
    const headings = headingMatches
      .map((m) => m[1].replace(/<[^>]*>/g, '').trim())
      .filter(Boolean)

    const pages: ExtractedPage[] = [
      {
        pageNumber: 1,
        text: cleanText,
        headings,
      },
    ]

    return {
      pages,
      pageCount: 1,
      totalCharacters: cleanText.length,
    }
  } catch (err: unknown) {
    if (err instanceof AppError) throw err
    const message = err instanceof Error ? err.message : 'Gagal mengekstrak berkas DOCX.'
    throw new AppError('NO_EXTRACTABLE_TEXT', 422, message)
  }
}
