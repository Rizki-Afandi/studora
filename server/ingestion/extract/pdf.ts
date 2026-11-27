import 'server-only'
import { extractText } from 'unpdf'
import { ExtractionResult, ExtractedPage } from './text'
import { AppError } from '@/server/http/errors'
import { LIMITS } from '@/server/config/limits'

export async function extractPdf(buffer: Buffer): Promise<ExtractionResult> {
  try {
    const { totalPages, text } = await extractText(new Uint8Array(buffer), {
      mergePages: false,
    })

    // OPT-U13: Gagal cepat jika halaman melebihi batas maksimal 400 halaman
    if (totalPages && totalPages > LIMITS.document.maxPages) {
      throw new AppError(
        'DOCUMENT_TOO_LARGE',
        422,
        `Dokumen memiliki ${totalPages} halaman, melebihi batas maksimal ${LIMITS.document.maxPages} halaman.`
      )
    }

    const pageTexts = Array.isArray(text) ? text : [text]
    const pages: ExtractedPage[] = []
    let totalCharacters = 0

    for (let i = 0; i < pageTexts.length; i++) {
      const pageNum = i + 1
      const rawPageText = pageTexts[i] || ''
      // Normalisasi spasi dan bersihkan karakter non-printable
      const cleanPageText = rawPageText
        .replace(/\0/g, '')
        .replace(/[^\x20-\x7E\t\n\r\u00A0-\uFFFF]/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .trim()

      totalCharacters += cleanPageText.length

      // Deteksi baris pertama atau baris pendek kapital sebagai kandidat heading
      const lines = cleanPageText.split('\n').map((l) => l.trim()).filter(Boolean)
      const headings: string[] = []
      for (const line of lines.slice(0, 5)) {
        if (line.length <= 80 && !/[.?!]$/.test(line)) {
          headings.push(line)
          break
        }
      }

      pages.push({
        pageNumber: pageNum,
        text: cleanPageText,
        headings,
      })
    }

    if (totalCharacters < 100) {
      throw new AppError(
        'NO_EXTRACTABLE_TEXT',
        422,
        'Dokumen PDF tidak memuat teks yang dapat diekstrak atau merupakan pindaian gambar.'
      )
    }

    return {
      pages,
      pageCount: totalPages || pages.length,
      totalCharacters,
    }
  } catch (err: unknown) {
    if (err instanceof AppError) throw err
    const message = err instanceof Error ? err.message : 'Gagal mengekstrak berkas PDF.'
    throw new AppError('NO_EXTRACTABLE_TEXT', 422, message)
  }
}
