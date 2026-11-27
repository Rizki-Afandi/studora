import 'server-only'
import crypto from 'node:crypto'
import { prisma } from '@/server/db/client'
import { Prisma } from '@prisma/client'
import { extractTextOrMarkdown } from './extract/text'
import { extractPdf } from './extract/pdf'
import { extractDocx } from './extract/docx'
import { extractPptx } from './extract/pptx'
import { chunkDocument } from './chunk'
import { generateEmbeddings } from './embed'
import { LIMITS } from '@/server/config/limits'
import { getStorageObject } from '@/server/storage/s3'
import { bumpUserVersion } from '@/server/db/user-versions'

export async function ingestMaterial(materialId: string): Promise<void> {
  const t0 = performance.now()
  const timings: Record<string, number> = {}

  const material = await prisma.material.findUnique({
    where: { id: materialId },
  })

  if (!material) {
    throw new Error(`Materi dengan id ${materialId} tidak ditemukan.`)
  }

  // 1. Mark status as processing & stage = extracting
  await prisma.material.update({
    where: { id: materialId },
    data: {
      status: 'processing',
      processingStage: 'extracting',
      progressPct: 15,
      embeddingStatus: 'pending',
      failureCode: null,
      failureMessage: null,
    },
  })

  try {
    // 2. Download / read storage object
    let buffer: Buffer | null = null
    const tDownload = performance.now()
    if (material.storageKey) {
      buffer = await getStorageObject(material.storageKey)
    }
    timings.download_ms = Math.round((performance.now() - tDownload) * 10) / 10

    if (!buffer) throw new Error('UPLOAD_INCOMPLETE: Berkas materi tidak ditemukan di penyimpanan.')

    // Hitung Checksum SHA-256
    const checksumSha256 =
      material.checksumSha256 || crypto.createHash('sha256').update(buffer).digest('hex')
    if (!material.checksumSha256) {
      await prisma.material.update({
        where: { id: materialId },
        data: { checksumSha256 },
      })
    }

    // OPT-U06: Deduplikasi per-pengguna (Instant copy jika berkas identik sudah ada dan ready)
    const optU06Enabled = process.env.OPT_U06 !== 'false'
    if (optU06Enabled) {
      const existingSameFile = await prisma.material.findFirst({
        where: {
          userId: material.userId,
          checksumSha256,
          status: 'ready',
          deletedAt: null,
          id: { not: materialId },
        },
      })

      if (existingSameFile) {
        console.log(`[Ingest OPT-U06] Berkas identik ditemukan (${existingSameFile.id}), menyalin data...`)
        const tDedup = performance.now()

        // Salin material_chunks
        await prisma.$executeRaw`
          INSERT INTO material_chunks (id, material_id, user_id, chunk_index, heading, content, page_start, page_end, token_count, embedding)
          SELECT gen_random_uuid(), ${materialId}::uuid, user_id, chunk_index, heading, content, page_start, page_end, token_count, embedding
          FROM material_chunks
          WHERE material_id = ${existingSameFile.id}::uuid
        `

        // Salin search_index
        await prisma.$executeRaw`
          INSERT INTO search_index (id, user_id, entity_type, entity_id, course_id, title, body)
          SELECT gen_random_uuid(), user_id, 'material', ${materialId}::uuid, ${material.courseId}::uuid, ${material.title}, body
          FROM search_index
          WHERE entity_type = 'material' AND entity_id = ${existingSameFile.id}::uuid
          ON CONFLICT (entity_type, entity_id) DO UPDATE SET title = EXCLUDED.title, body = EXCLUDED.body
        `

        // Salin material_derivatives
        await prisma.$executeRaw`
          INSERT INTO material_derivatives (id, user_id, material_id, kind, prompt_version, source_checksum, content, tokens_used)
          SELECT gen_random_uuid(), user_id, ${materialId}::uuid, kind, prompt_version, source_checksum, content, tokens_used
          FROM material_derivatives
          WHERE material_id = ${existingSameFile.id}::uuid
          ON CONFLICT (material_id, kind, prompt_version) DO NOTHING
        `

        await prisma.material.update({
          where: { id: materialId },
          data: {
            status: 'ready',
            embeddingStatus: 'done',
            processingStage: 'done',
            progressPct: 100,
            pageCount: existingSameFile.pageCount,
            processedAt: new Date(),
          },
        })

        void bumpUserVersion(material.userId)
        timings.dedup_ms = Math.round((performance.now() - tDedup) * 10) / 10
        timings.total_ms = Math.round((performance.now() - t0) * 10) / 10
        console.log(`[Ingest OPT-U06] Deduplikasi selesai dalam ${timings.dedup_ms} ms.`)
        return
      }
    }

    // 3. Ekstraksi teks & Fast-fail validation (OPT-U13)
    let extracted
    const tExtract = performance.now()
    if (material.mimeType === 'application/pdf') {
      extracted = await extractPdf(buffer)
    } else if (material.mimeType.includes('wordprocessingml')) {
      extracted = await extractDocx(buffer)
    } else if (material.mimeType.includes('presentationml')) {
      extracted = await extractPptx(buffer)
    } else {
      extracted = extractTextOrMarkdown(buffer.toString('utf-8'))
    }
    timings.extract_ms = Math.round((performance.now() - tExtract) * 10) / 10

    if (extracted.totalCharacters < 10) {
      throw new Error('NO_EXTRACTABLE_TEXT: Dokumen tidak memiliki teks yang dapat diekstraksi.')
    }

    // 4. Chunking dokumen
    await prisma.material.update({
      where: { id: materialId },
      data: { processingStage: 'chunking', progressPct: 35 },
    })
    const tChunk = performance.now()
    const chunks = chunkDocument(extracted.pages)
    timings.chunk_ms = Math.round((performance.now() - tChunk) * 10) / 10
    if (chunks.length > LIMITS.document.maxChunks) {
      throw new Error('DOCUMENT_TOO_LARGE: Jumlah potongan dokumen melebihi batas 2000 chunk.')
    }

    // Hapus chunks lama jika reprocess
    await prisma.materialChunk.deleteMany({
      where: { materialId },
    })

    // 5. OPT-U01 & OPT-U05: Penulisan batch cepat ke basis data (Text-ready)
    // Simpan semua potongan teks & indeks leksikal FTS terlebih dahulu dalam batch
    await prisma.material.update({
      where: { id: materialId },
      data: { processingStage: 'indexing', progressPct: 55 },
    })
    const tInsert = performance.now()
    const BATCH_SIZE = 100
    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const slice = chunks.slice(i, i + BATCH_SIZE)
      const valuesSql = slice.map(
        (c) => Prisma.sql`(
          gen_random_uuid(),
          ${materialId}::uuid,
          ${material.userId},
          ${c.index},
          ${c.heading},
          ${c.content},
          ${c.pageStart},
          ${c.pageEnd},
          ${c.tokenCount}
        )`
      )

      await prisma.$executeRaw`
        INSERT INTO material_chunks (id, material_id, user_id, chunk_index, heading, content, page_start, page_end, token_count)
        VALUES ${Prisma.join(valuesSql)}
      `
    }
    timings.insert_ms = Math.round((performance.now() - tInsert) * 10) / 10

    // 6. Upsert search_index untuk pencarian global FTS
    const tIndex = performance.now()
    const fullTextBody = extracted.pages.map((p) => p.text).join('\n\n').slice(0, 100000)
    await prisma.searchIndex.upsert({
      where: {
        entityType_entityId: {
          entityType: 'material',
          entityId: materialId,
        },
      },
      update: {
        title: material.title,
        body: fullTextBody,
      },
      create: {
        entityType: 'material',
        entityId: materialId,
        userId: material.userId,
        title: material.title,
        body: fullTextBody,
      },
    })
    timings.index_ms = Math.round((performance.now() - tIndex) * 10) / 10

    // 7. OPT-U01: Tandai status materi langsung 'ready' (bisa dibaca, dikutip, dan dirangkum)
    await prisma.material.update({
      where: { id: materialId },
      data: {
        status: 'ready',
        embeddingStatus: 'running',
        processingStage: 'embedding',
        progressPct: 70,
        pageCount: extracted.pageCount,
        processedAt: new Date(),
      },
    })
    void bumpUserVersion(material.userId)
    const tTextReady = Math.round((performance.now() - t0) * 10) / 10
    console.log(`[Ingest OPT-U01] Materi "${material.title}" TEXT_READY dalam ${tTextReady} ms!`)

    // 8. Latar: Komputasi Vektor Embedding (OPT-U04)
    const tEmbed = performance.now()
    const chunkTexts = chunks.map((c) => c.content)
    const embeddings = await generateEmbeddings(chunkTexts, material.userId)
    timings.embed_ms = Math.round((performance.now() - tEmbed) * 10) / 10

    // Perbarui vektor embedding di database
    for (let i = 0; i < chunks.length; i++) {
      const vector = embeddings[i]
      if (vector) {
        await prisma.$executeRaw`
          UPDATE material_chunks
          SET embedding = ${vector}::vector
          WHERE material_id = ${materialId}::uuid AND chunk_index = ${chunks[i].index}
        `
      }
    }

    await prisma.material.update({
      where: { id: materialId },
      data: {
        embeddingStatus: 'done',
        processingStage: 'derivatives',
        progressPct: 90,
      },
    })

    // 9. OPT-U07: Pra-komputasi Derivatif Latar (Outline dokumen untuk Agen Riset)
    const outlineItems = chunks.map((c) => ({
      index: c.index,
      heading: c.heading || `Bagian ${c.index}`,
      page_start: c.pageStart,
      page_end: c.pageEnd,
      summary: c.content.slice(0, 150),
    }))

    await prisma.$executeRaw`
      INSERT INTO material_derivatives (id, user_id, material_id, kind, prompt_version, source_checksum, content, tokens_used)
      VALUES (
        gen_random_uuid(),
        ${material.userId},
        ${materialId}::uuid,
        'outline',
        'v1',
        ${checksumSha256},
        ${JSON.stringify({ outline: outlineItems })}::jsonb,
        0
      )
      ON CONFLICT (material_id, kind, prompt_version) DO NOTHING
    `

    // Selesai seluruh tahapan
    await prisma.material.update({
      where: { id: materialId },
      data: {
        processingStage: 'done',
        progressPct: 100,
      },
    })

    timings.total_ms = Math.round((performance.now() - t0) * 10) / 10
    console.log(
      JSON.stringify({
        tag: 'PERF_INGEST_TIMINGS',
        material_id: materialId,
        timings,
      })
    )

    // 10. Activity Log
    await prisma.activityLog.create({
      data: {
        userId: material.userId,
        kind: 'material.processed',
        title: 'Materi Selesai Diproses',
        detail: `Berkas "${material.title}" berhasil diproses ke dalam ${chunks.length} bagian.`,
        subjectType: 'material',
        subjectId: materialId,
        actionUrl: `/materials?materialId=${materialId}`,
      },
    })
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Terjadi kegagalan saat memproses berkas dokumen.'
    console.error(`[IngestPipeline] Gagal memproses materi ${materialId}:`, errorMsg)
    await prisma.material.update({
      where: { id: materialId },
      data: {
        status: 'failed',
        embeddingStatus: 'failed',
        processingStage: 'failed',
        failureCode: errorMsg.startsWith('DOCUMENT_TOO_LARGE')
          ? 'DOCUMENT_TOO_LARGE'
          : errorMsg.startsWith('NO_EXTRACTABLE_TEXT')
          ? 'NO_EXTRACTABLE_TEXT'
          : errorMsg.startsWith('UPLOAD_INCOMPLETE')
          ? 'UPLOAD_INCOMPLETE'
          : 'INGEST_FAILED',
        failureMessage: errorMsg,
      },
    })
  }
}
