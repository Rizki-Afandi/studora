import 'server-only'
import JSZip from 'jszip'
import { ExtractionResult, ExtractedPage } from './text'
import { AppError } from '@/server/http/errors'

export async function extractPptx(buffer: Buffer): Promise<ExtractionResult> {
  try {
    const zip = await JSZip.loadAsync(buffer)
    const pages: ExtractedPage[] = []
    let totalCharacters = 0

    // Cari seluruh file slide: ppt/slides/slideN.xml
    const slideFiles = Object.keys(zip.files)
      .filter((filename) => /^ppt\/slides\/slide\d+\.xml$/i.test(filename))
      .sort((a, b) => {
        const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
        const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
        return numA - numB
      })

    if (slideFiles.length === 0) {
      throw new AppError(
        'NO_EXTRACTABLE_TEXT',
        422,
        'Berkas presentasi PPTX tidak memuat slide yang valid.'
      )
    }

    for (let i = 0; i < slideFiles.length; i++) {
      const slidePath = slideFiles[i]
      const slideNum = i + 1
      const slideXml = await zip.files[slidePath].async('string')

      // Ekstrak semua tag <a:t> teks pada slide
      const textMatches = Array.from(slideXml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi))
      const textFragments = textMatches.map((m) => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'))

      // Cek apakah ada speaker notes terkait: ppt/notesSlides/notesSlideN.xml
      const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`
      let notesText = ''
      if (zip.files[notesPath]) {
        const notesXml = await zip.files[notesPath].async('string')
        const notesMatches = Array.from(notesXml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi))
        const notesFragments = notesMatches.map((m) => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'))
        if (notesFragments.length > 0) {
          notesText = '\nCatatan Pembicara: ' + notesFragments.join(' ').trim()
        }
      }

      const slideText = (textFragments.join(' ').trim() + notesText).trim()
      totalCharacters += slideText.length

      const heading = textFragments[0]?.trim() || `Slide ${slideNum}`

      pages.push({
        pageNumber: slideNum,
        text: slideText || `[Slide ${slideNum}]`,
        headings: [heading],
      })
    }

    if (totalCharacters < 30) {
      throw new AppError(
        'NO_EXTRACTABLE_TEXT',
        422,
        'Slide presentasi PPTX tidak memuat teks yang cukup untuk dianalisis.'
      )
    }

    return {
      pages,
      pageCount: pages.length,
      totalCharacters,
    }
  } catch (err: unknown) {
    if (err instanceof AppError) throw err
    const message = err instanceof Error ? err.message : 'Gagal mengekstrak berkas PPTX.'
    throw new AppError('NO_EXTRACTABLE_TEXT', 422, message)
  }
}
