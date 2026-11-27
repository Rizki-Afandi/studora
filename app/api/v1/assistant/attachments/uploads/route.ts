import { NextRequest, NextResponse } from 'next/server'
import crypto from 'node:crypto'
import { requireUser } from '@/server/auth/session'
import { prisma } from '@/server/db/client'
import { putStorageObject, sanitizeFileName } from '@/server/storage/s3'
import { extractPdf } from '@/server/ingestion/extract/pdf'
import { extractDocx } from '@/server/ingestion/extract/docx'
import { extractTextOrMarkdown } from '@/server/ingestion/extract/text'
import { chunkDocument } from '@/server/ingestion/chunk'
import { AppError } from '@/server/http/errors'
import { LIMITS } from '@/server/config/limits'

function isMagicPdf(buffer: Buffer): boolean {
  if (buffer.length < 4) return false
  return (
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 // F
  )
}

function isMagicDocx(buffer: Buffer): boolean {
  if (buffer.length < 4) return false
  return (
    buffer[0] === 0x50 && // P
    buffer[1] === 0x4B && // K
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  )
}

function isImageBuffer(buffer: Buffer): boolean {
  if (buffer.length < 4) return false
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return true
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true
  // GIF: GIF8
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) return true
  // WEBP: RIFF....WEBP
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return true
  }
  return false
}

export async function POST(req: NextRequest) {
  let session
  try {
    session = await requireUser()
  } catch {
    return NextResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Sesi Anda berakhir. Silakan masuk kembali.' } },
      { status: 401 }
    )
  }

  const userId = session.user.id

  let formData: FormData
  try {
    formData = await req.formData()
  } catch {
    return NextResponse.json(
      { error: { code: 'INVALID_FORM_DATA', message: 'Permintaan berkas formulir tidak valid.' } },
      { status: 400 }
    )
  }

  const file = formData.get('file') as File | null
  const threadId = formData.get('thread_id') as string | null

  if (!file) {
    return NextResponse.json(
      { error: { code: 'FILE_REQUIRED', message: 'Berkas dokumen wajib diunggah.' } },
      { status: 422 }
    )
  }

  const fileName = file.name || 'document'
  const ext = fileName.toLowerCase().slice(fileName.lastIndexOf('.'))
  const mimeType = file.type || 'application/octet-stream'
  const fileBytes = await file.arrayBuffer()
  const buffer = Buffer.from(fileBytes)

  // 1. Validasi Batas Ukuran
  if (buffer.length > LIMITS.upload.maxBytes) {
    return NextResponse.json(
      {
        error: {
          code: 'FILE_TOO_LARGE',
          message: `Ukuran berkas melebihi batas maksimal ${Math.round(LIMITS.upload.maxBytes / (1024 * 1024))} MB.`,
        },
      },
      { status: 422 }
    )
  }

  // 2. Deteksi & Tolak Gambar Seketika (Skenario S8)
  if (isImageBuffer(buffer) || mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(fileName)) {
    return NextResponse.json(
      {
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Format gambar tidak didukung. Asisten chat hanya menerima dokumen teks berupa PDF, DOCX, atau Markdown (.md).',
        },
      },
      { status: 422 }
    )
  }

  // 3. Validasi Ekstensi & MIME yang Diizinkan (Hanya PDF, DOCX, MD)
  let detectedType: 'pdf' | 'docx' | 'md' | null = null

  if (ext === '.pdf' && isMagicPdf(buffer)) {
    detectedType = 'pdf'
  } else if (ext === '.docx' && isMagicDocx(buffer)) {
    detectedType = 'docx'
  } else if (ext === '.md') {
    // Validasi MD: tidak memuat null-bytes berlebih
    const isBinary = buffer.slice(0, 512).some((b) => b === 0)
    if (!isBinary) {
      detectedType = 'md'
    }
  }

  if (!detectedType) {
    return NextResponse.json(
      {
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Format berkas tidak didukung. Asisten chat hanya menerima dokumen PDF, DOCX, atau Markdown (.md).',
        },
      },
      { status: 422 }
    )
  }

  // 4. Ekstraksi Dokumen & Deteksi PDF Tanpa Teks (Skenario S9)
  let extracted: { pages: Array<{ pageNumber: number; text: string; headings?: string[] }>; pageCount: number; totalCharacters: number }
  try {
    if (detectedType === 'pdf') {
      extracted = await extractPdf(buffer)
    } else if (detectedType === 'docx') {
      extracted = await extractDocx(buffer)
    } else {
      extracted = extractTextOrMarkdown(buffer.toString('utf-8'))
    }
  } catch (err: unknown) {
    if (err instanceof AppError && err.code === 'NO_EXTRACTABLE_TEXT') {
      return NextResponse.json(
        {
          error: {
            code: 'NO_EXTRACTABLE_TEXT',
            message: 'Dokumen PDF tidak memuat teks yang dapat diekstrak atau merupakan pindaian gambar.',
          },
        },
        { status: 422 }
      )
    }
    const errMsg = err instanceof Error ? err.message : 'Gagal mengekstrak teks dari dokumen.'
    return NextResponse.json(
      {
        error: {
          code: 'EXTRACTION_FAILED',
          message: errMsg,
        },
      },
      { status: 422 }
    )
  }

  // 5. Simpan Berkas ke Storage
  const materialId = crypto.randomUUID()
  const safeName = sanitizeFileName(fileName)
  const storageKey = `attachments/${userId}/${materialId}/${safeName}`

  try {
    await putStorageObject(storageKey, buffer, mimeType)
  } catch (storageErr) {
    console.error('[UploadAttachment] Storage error:', storageErr)
    return NextResponse.json(
      { error: { code: 'STORAGE_ERROR', message: 'Gagal menyimpan berkas ke media penyimpanan.' } },
      { status: 500 }
    )
  }

  // 6. Buat Record Material dengan source='chat' dan status='ready'
  const title = fileName.replace(/\.[^/.]+$/, '')
  const material = await prisma.material.create({
    data: {
      id: materialId,
      userId,
      title,
      originalFilename: fileName,
      mimeType,
      sizeBytes: BigInt(buffer.length),
      storageKey,
      source: 'chat',
      status: 'ready',
      pageCount: extracted.pageCount,
      processedAt: new Date(),
    },
  })

  // 7. Simpan Chunks ke DB untuk RAG & Sitasi
  const normalizedPages = extracted.pages.map((p) => ({
    pageNumber: p.pageNumber,
    text: p.text,
    headings: p.headings || [],
  }))
  const chunks = chunkDocument(normalizedPages)
  if (chunks.length > 0) {
    await prisma.materialChunk.createMany({
      data: chunks.map((c) => ({
        materialId: material.id,
        userId,
        chunkIndex: c.index,
        pageStart: c.pageStart,
        pageEnd: c.pageEnd,
        heading: c.heading || null,
        content: c.content,
        tokenCount: c.tokenCount,
      })),
    })
  }

  // 8. Buat Record ChatMessageAttachment
  const attachment = await prisma.chatMessageAttachment.create({
    data: {
      threadId: threadId || null,
      materialId: material.id,
      userId,
      fileName,
      fileSize: buffer.length,
      mimeType,
      storageKey,
    },
  })

  return NextResponse.json(
    {
      attachment: {
        id: attachment.id,
        thread_id: attachment.threadId,
        material_id: material.id,
        file_name: attachment.fileName,
        file_size: attachment.fileSize,
        mime_type: attachment.mimeType,
        status: 'ready',
      },
    },
    { status: 201 }
  )
}
