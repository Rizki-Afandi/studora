import 'server-only'
import { prisma } from '@/server/db/client'
import { putStorageObject } from '@/server/storage/s3'
import { Document, Paragraph, TextRun, HeadingLevel, Packer } from 'docx'
import PDFDocument from 'pdfkit'

interface KeyConceptItem {
  position: number
  term: string
  definition: string
  example?: string | null
}

interface QuizQuestionItem {
  position: number
  prompt: string
  options: unknown
  correctAnswer: unknown
  explanation?: string | null
}

interface StudySessionItem {
  title: string
  kind: string
  startAt: Date | string
  durationMinutes: number
  notes?: string | null
}

interface ArtifactContent {
  summary?: string
  key_takeaways?: string[]
  notes?: unknown
  [key: string]: unknown
}

interface ExportArtifactData {
  id: string
  title: string
  type: string
  createdAt: Date | string
  course?: { id: string; name: string } | null
  versions?: Array<{
    version: number
    content: unknown
  }>
  keyConcepts?: KeyConceptItem[]
  quiz?: {
    questions?: QuizQuestionItem[]
  } | null
  studyPlan?: {
    sessions?: StudySessionItem[]
  } | null
}

function escapeCsv(text: string): string {
  if (!text) return '""'
  return `"${text.replace(/"/g, '""')}"`
}

function renderMarkdown(artifact: ExportArtifactData): string {
  const parts: string[] = []
  parts.push(`# ${artifact.title}`)
  if (artifact.course?.name) {
    parts.push(`*Mata Kuliah: ${artifact.course.name}*`)
  }
  parts.push(`*Tanggal Dibuat: ${new Date(artifact.createdAt).toLocaleDateString('id-ID')}*\n`)

  if (artifact.type === 'key_concepts') {
    parts.push('## Daftar Konsep Kunci\n')
    for (const c of artifact.keyConcepts || []) {
      parts.push(`### ${c.position}. ${c.term}`)
      parts.push(`**Definisi:** ${c.definition}`)
      if (c.example) {
        parts.push(`**Contoh:** ${c.example}`)
      }
      parts.push('')
    }
  } else if (artifact.type === 'practice_quiz') {
    parts.push('## Soal Latihan & Kuis\n')
    const quiz = artifact.quiz
    for (const q of quiz?.questions || []) {
      parts.push(`### Soal ${q.position}`)
      parts.push(`${q.prompt}\n`)
      if (Array.isArray(q.options)) {
        q.options.forEach((opt: unknown, idx: number) => {
          const letter = String.fromCharCode(65 + idx)
          const text =
            typeof opt === 'object' && opt !== null && 'text' in opt
              ? String((opt as { text: unknown }).text)
              : typeof opt === 'object' && opt !== null
                ? JSON.stringify(opt)
                : String(opt)
          parts.push(`- **${letter}.** ${text}`)
        })
      }
      const ansText =
        typeof q.correctAnswer === 'object' && q.correctAnswer !== null
          ? JSON.stringify(q.correctAnswer)
          : String(q.correctAnswer ?? '')
      parts.push(`\n**Kunci Jawaban:** ${ansText}`)
      if (q.explanation) {
        parts.push(`**Penjelasan:** ${q.explanation}`)
      }
      parts.push('')
    }
  } else if (artifact.type === 'study_plan') {
    parts.push('## Rencana Belajar\n')
    const plan = artifact.studyPlan
    for (const s of plan?.sessions || []) {
      const dateStr = new Date(s.startAt).toLocaleString('id-ID')
      parts.push(`### ${s.title}`)
      parts.push(`- **Waktu:** ${dateStr} (${s.durationMinutes} menit)`)
      parts.push(`- **Jenis:** ${s.kind}`)
      if (s.notes) {
        parts.push(`- **Catatan:** ${s.notes}`)
      }
      parts.push('')
    }
  } else {
    const version = artifact.versions?.[0]
    const content = (version?.content as ArtifactContent) || {}
    if (content.summary) {
      parts.push('## Ringkasan\n')
      parts.push(content.summary)
      parts.push('')
    }
    if (Array.isArray(content.key_takeaways)) {
      parts.push('## Poin-Poin Penting\n')
      for (const item of content.key_takeaways) {
        parts.push(`- ${item}`)
      }
      parts.push('')
    }
    if (content.notes) {
      parts.push('## Catatan\n')
      parts.push(
        typeof content.notes === 'string'
          ? content.notes
          : JSON.stringify(content.notes, null, 2)
      )
      parts.push('')
    }
    if (!content.summary && !content.notes) {
      parts.push(typeof content === 'string' ? content : JSON.stringify(content, null, 2))
    }
  }

  return parts.join('\n')
}

function renderCsv(artifact: ExportArtifactData): string {
  const rows: string[] = []

  if (artifact.type === 'key_concepts') {
    rows.push('"Nomor","Istilah","Definisi","Contoh"')
    for (const c of artifact.keyConcepts || []) {
      rows.push(
        `${c.position},${escapeCsv(c.term)},${escapeCsv(c.definition)},${escapeCsv(c.example || '')}`
      )
    }
  } else if (artifact.type === 'practice_quiz') {
    rows.push('"Nomor","Soal","Opsi A","Opsi B","Opsi C","Opsi D","Jawaban Benar","Penjelasan"')
    const quiz = artifact.quiz
    for (const q of quiz?.questions || []) {
      const opts = Array.isArray(q.options)
        ? q.options.map((o: unknown) =>
            typeof o === 'object' && o !== null && 'text' in o
              ? String((o as { text: unknown }).text)
              : String(o ?? '')
          )
        : []
      rows.push(
        `${q.position},${escapeCsv(q.prompt)},${escapeCsv(opts[0] || '')},${escapeCsv(opts[1] || '')},${escapeCsv(opts[2] || '')},${escapeCsv(opts[3] || '')},${escapeCsv(String(q.correctAnswer ?? ''))},${escapeCsv(q.explanation || '')}`
      )
    }
  } else {
    rows.push('"Judul","Tipe","Konten"')
    const text = renderMarkdown(artifact)
    rows.push(`${escapeCsv(artifact.title)},${escapeCsv(artifact.type)},${escapeCsv(text)}`)
  }

  return rows.join('\n')
}

async function renderDocx(artifact: ExportArtifactData): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      text: artifact.title,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: artifact.course?.name ? `Mata Kuliah: ${artifact.course.name} | ` : '',
          italics: true,
        }),
        new TextRun({
          text: `Dibuat pada: ${new Date(artifact.createdAt).toLocaleDateString('id-ID')}`,
          italics: true,
        }),
      ],
    }),
    new Paragraph({ text: '' }),
  ]

  if (artifact.type === 'key_concepts') {
    children.push(new Paragraph({ text: 'Konsep Kunci', heading: HeadingLevel.HEADING_1 }))
    for (const c of artifact.keyConcepts || []) {
      children.push(
        new Paragraph({
          text: `${c.position}. ${c.term}`,
          heading: HeadingLevel.HEADING_2,
        })
      )
      children.push(new Paragraph({ text: `Definisi: ${c.definition}` }))
      if (c.example) {
        children.push(new Paragraph({ text: `Contoh: ${c.example}` }))
      }
      children.push(new Paragraph({ text: '' }))
    }
  } else if (artifact.type === 'practice_quiz') {
    children.push(new Paragraph({ text: 'Soal Latihan & Kuis', heading: HeadingLevel.HEADING_1 }))
    const quiz = artifact.quiz
    for (const q of quiz?.questions || []) {
      children.push(
        new Paragraph({
          text: `Soal ${q.position}: ${q.prompt}`,
          heading: HeadingLevel.HEADING_2,
        })
      )
      if (Array.isArray(q.options)) {
        q.options.forEach((opt: unknown, idx: number) => {
          const letter = String.fromCharCode(65 + idx)
          const text =
            typeof opt === 'object' && opt !== null && 'text' in opt
              ? String((opt as { text: unknown }).text)
              : String(opt ?? '')
          children.push(new Paragraph({ text: `  ${letter}. ${text}` }))
        })
      }
      children.push(new Paragraph({ text: `Kunci Jawaban: ${String(q.correctAnswer ?? '')}` }))
      if (q.explanation) {
        children.push(new Paragraph({ text: `Penjelasan: ${q.explanation}` }))
      }
      children.push(new Paragraph({ text: '' }))
    }
  } else {
    const markdown = renderMarkdown(artifact)
    const lines = markdown.split('\n')
    for (const line of lines) {
      if (line.startsWith('# ')) {
        children.push(
          new Paragraph({ text: line.replace('# ', ''), heading: HeadingLevel.HEADING_1 })
        )
      } else if (line.startsWith('## ')) {
        children.push(
          new Paragraph({ text: line.replace('## ', ''), heading: HeadingLevel.HEADING_2 })
        )
      } else if (line.startsWith('### ')) {
        children.push(
          new Paragraph({ text: line.replace('### ', ''), heading: HeadingLevel.HEADING_3 })
        )
      } else {
        children.push(new Paragraph({ text: line }))
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  })

  return Packer.toBuffer(doc)
}

async function renderPdf(artifact: ExportArtifactData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' })
      const chunks: Buffer[] = []

      doc.on('data', (chunk) => chunks.push(chunk))
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', (err) => reject(err))

      // Header
      doc.fontSize(20).font('Helvetica-Bold').text(artifact.title, { align: 'left' })
      doc.moveDown(0.3)

      doc.fontSize(10).font('Helvetica-Oblique').fillColor('#555555')
      const meta = [
        artifact.course?.name ? `Mata Kuliah: ${artifact.course.name}` : null,
        `Dibuat: ${new Date(artifact.createdAt).toLocaleDateString('id-ID')}`,
      ]
        .filter(Boolean)
        .join(' | ')
      doc.text(meta)
      doc.moveDown(0.5)

      // Garis pemisah
      doc.strokeColor('#cccccc').lineWidth(1).moveTo(50, doc.y).lineTo(545, doc.y).stroke()
      doc.moveDown(1)

      doc.fillColor('#000000')

      if (artifact.type === 'key_concepts') {
        doc.fontSize(14).font('Helvetica-Bold').text('Daftar Konsep Kunci')
        doc.moveDown(0.5)

        for (const c of artifact.keyConcepts || []) {
          doc.fontSize(12).font('Helvetica-Bold').text(`${c.position}. ${c.term}`)
          doc.fontSize(10).font('Helvetica').text(`Definisi: ${c.definition}`)
          if (c.example) {
            doc.fontSize(10).font('Helvetica-Oblique').text(`Contoh: ${c.example}`)
          }
          doc.moveDown(0.8)
        }
      } else if (artifact.type === 'practice_quiz') {
        doc.fontSize(14).font('Helvetica-Bold').text('Soal Latihan')
        doc.moveDown(0.5)

        const quiz = artifact.quiz
        for (const q of quiz?.questions || []) {
          doc.fontSize(11).font('Helvetica-Bold').text(`Soal ${q.position}: ${q.prompt}`)
          doc.moveDown(0.2)
          if (Array.isArray(q.options)) {
            q.options.forEach((opt: unknown, idx: number) => {
              const letter = String.fromCharCode(65 + idx)
              const text =
                typeof opt === 'object' && opt !== null && 'text' in opt
                  ? String((opt as { text: unknown }).text)
                  : String(opt ?? '')
              doc.fontSize(10).font('Helvetica').text(`  ${letter}. ${text}`)
            })
          }
          doc.moveDown(0.2)
          doc.fontSize(10).font('Helvetica-Bold').text(`Jawaban: ${String(q.correctAnswer ?? '')}`)
          if (q.explanation) {
            doc.fontSize(9).font('Helvetica-Oblique').text(`Penjelasan: ${q.explanation}`)
          }
          doc.moveDown(0.8)
        }
      } else {
        const text = renderMarkdown(artifact)
        const lines = text.split('\n')
        for (const line of lines) {
          if (line.startsWith('# ')) {
            doc.fontSize(16).font('Helvetica-Bold').text(line.replace('# ', ''))
            doc.moveDown(0.3)
          } else if (line.startsWith('## ')) {
            doc.fontSize(13).font('Helvetica-Bold').text(line.replace('## ', ''))
            doc.moveDown(0.2)
          } else if (line.startsWith('### ')) {
            doc.fontSize(11).font('Helvetica-Bold').text(line.replace('### ', ''))
            doc.moveDown(0.2)
          } else if (line.trim().length > 0) {
            doc.fontSize(10).font('Helvetica').text(line)
            doc.moveDown(0.2)
          } else {
            doc.moveDown(0.3)
          }
        }
      }

      doc.end()
    } catch (err) {
      reject(err)
    }
  })
}

export async function handleExportRenderJob(payload: { exportId: string }): Promise<void> {
  const exp = await prisma.export.findUnique({
    where: { id: payload.exportId },
    include: {
      artifact: {
        include: {
          course: { select: { id: true, name: true } },
          versions: { orderBy: { version: 'desc' }, take: 1 },
          keyConcepts: { orderBy: { position: 'asc' } },
          quiz: {
            include: {
              questions: { orderBy: { position: 'asc' } },
            },
          },
          studyPlan: {
            include: {
              sessions: { orderBy: { startAt: 'asc' } },
            },
          },
        },
      },
    },
  })

  if (!exp || !exp.artifact) return

  try {
    let buffer: Buffer
    let contentType = 'application/octet-stream'

    const format = exp.format.toLowerCase()

    if (format === 'markdown' || format === 'md') {
      const md = renderMarkdown(exp.artifact)
      buffer = Buffer.from(md, 'utf-8')
      contentType = 'text/markdown; charset=utf-8'
    } else if (format === 'csv') {
      const csv = renderCsv(exp.artifact)
      buffer = Buffer.from(csv, 'utf-8')
      contentType = 'text/csv; charset=utf-8'
    } else if (format === 'docx') {
      buffer = await renderDocx(exp.artifact)
      contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    } else if (format === 'pdf') {
      buffer = await renderPdf(exp.artifact)
      contentType = 'application/pdf'
    } else {
      buffer = Buffer.from(JSON.stringify(exp.artifact, null, 2), 'utf-8')
      contentType = 'application/json'
    }

    const storageKey = `users/${exp.userId}/exports/${exp.id}.${format}`
    await putStorageObject(storageKey, buffer, contentType)

    await prisma.export.update({
      where: { id: payload.exportId },
      data: {
        status: 'ready',
        storageKey,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    })
  } catch (err: unknown) {
    console.error(`[ExportRender] Failed to render export ${payload.exportId}:`, err)
    await prisma.export.update({
      where: { id: payload.exportId },
      data: { status: 'failed' },
    })
  }
}
