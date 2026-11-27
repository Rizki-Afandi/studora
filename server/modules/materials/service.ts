import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'
import { LIMITS } from '@/server/config/limits'
import { deleteStorageObject, getStorageObject, putStorageObject } from '@/server/storage/s3'
import { enqueue } from '@/server/jobs/queues'

export async function listMaterials(
  userId: string,
  filter?: { courseId?: string; status?: string; q?: string }
) {
  const materials = await prisma.material.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(filter?.courseId ? { courseId: filter.courseId } : {}),
      ...(filter?.status ? { status: filter.status } : {}),
      ...(filter?.q
        ? {
            OR: [
              { title: { contains: filter.q, mode: 'insensitive' } },
              { originalFilename: { contains: filter.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      course: { select: { id: true, name: true, color: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return materials.map((m) => ({
    id: m.id,
    title: m.title,
    original_filename: m.originalFilename,
    mime_type: m.mimeType,
    size_bytes: Number(m.sizeBytes),
    page_count: m.pageCount,
    status: m.status,
    course: m.course,
    failure: m.failureCode ? { code: m.failureCode, message: m.failureMessage } : null,
    created_at: m.createdAt.toISOString(),
  }))
}

export async function getMaterialsSummary(userId: string) {
  const materials = await prisma.material.findMany({
    where: { userId, deletedAt: null },
    include: {
      course: { select: { id: true, name: true, color: true } },
    },
  })

  const courses = await prisma.course.findMany({
    where: { userId, archivedAt: null },
    select: { id: true, name: true, color: true },
  })

  const totalStorage = materials.reduce((acc, m) => acc + Number(m.sizeBytes), 0)

  const byCourseMap: Record<string, { course_id: string; name: string; color: string; count: number }> = {}
  for (const c of courses) {
    byCourseMap[c.id] = { course_id: c.id, name: c.name, color: c.color, count: 0 }
  }

  for (const m of materials) {
    if (m.courseId && byCourseMap[m.courseId]) {
      byCourseMap[m.courseId].count++
    }
  }

  return {
    total: materials.length,
    courses_total: courses.length,
    storage_used_bytes: totalStorage,
    by_course: Object.values(byCourseMap),
  }
}

export async function createMaterialUploads(
  userId: string,
  files: Array<{
    filename: string
    mime_type: string
    size_bytes: number
    course_id?: string | null
    new_course_name?: string
  }>
) {
  const maxBytes = LIMITS.upload.maxBytes
  const extToMime: Record<string, string> = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    txt: 'text/plain',
    md: 'text/markdown',
  }
  const currentStorage = await prisma.material.aggregate({
    where: { userId, deletedAt: null },
    _sum: { sizeBytes: true },
  })
  let reservedBytes = Number(currentStorage._sum.sizeBytes || 0)
  const results = []

  for (const file of files) {
    const ext = file.filename.split('.').pop()?.toLowerCase() || ''
    const expectedMime = extToMime[ext]
    if (!expectedMime || !LIMITS.upload.acceptedMime.includes(file.mime_type as (typeof LIMITS.upload.acceptedMime)[number]) || file.mime_type !== expectedMime) {
      throw AppError.unsupportedFileType('Format atau tipe MIME tidak sesuai. Gunakan PDF, DOCX, PPTX, TXT, atau Markdown.')
    }
    if (file.size_bytes > maxBytes) {
      throw new AppError('FILE_TOO_LARGE', 413, `Ukuran berkas melebihi batas 25 MB.`)
    }
    reservedBytes += file.size_bytes
    if (reservedBytes > LIMITS.storageQuotaBytes) {
      throw AppError.conflict('QUOTA_EXCEEDED', 'Kuota penyimpanan materi Anda sudah penuh.')
    }

    let courseId = file.course_id || null
    if (courseId) {
      const course = await prisma.course.findFirst({ where: { id: courseId, userId, archivedAt: null }, select: { id: true } })
      if (!course) throw AppError.validation('Mata kuliah tidak ditemukan atau sudah diarsipkan.')
    }
    if (!courseId && file.new_course_name) {
      const course = await prisma.course.create({
        data: {
          userId,
          name: file.new_course_name,
        },
      })
      courseId = course.id
    }

    const title = file.filename.replace(/\.[^/.]+$/, '')
    const storageKey = `users/${userId}/materials/${crypto.randomUUID()}/${file.filename.replace(/[\\/]/g, '_')}`

    const material = await prisma.material.create({
      data: {
        userId,
        courseId,
        title,
        originalFilename: file.filename,
        mimeType: file.mime_type,
        sizeBytes: BigInt(file.size_bytes),
        storageKey,
        status: 'uploading',
      },
      include: {
        course: { select: { id: true, name: true, color: true } },
      },
    })

    results.push({
      material: {
        id: material.id,
        title: material.title,
        original_filename: material.originalFilename,
        mime_type: material.mimeType,
        size_bytes: Number(material.sizeBytes),
        status: material.status,
        course: material.course,
      },
      upload: {
        url: `/api/v1/materials/${material.id}/upload`,
        method: 'PUT',
        headers: { 'Content-Type': material.mimeType },
        expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      },
    })
  }

  return results
}

export async function uploadMaterialFile(userId: string, materialId: string, buffer: Buffer, contentType: string) {
  const material = await prisma.material.findFirst({ where: { id: materialId, userId, deletedAt: null } })
  if (!material) throw AppError.notFound()
  if (material.status !== 'uploading') throw AppError.conflict('UPLOAD_INCOMPLETE', 'Materi ini tidak lagi menerima unggahan.')
  if (buffer.byteLength !== Number(material.sizeBytes) || contentType !== material.mimeType) {
    throw AppError.conflict('UPLOAD_INCOMPLETE', 'Ukuran atau tipe berkas tidak sesuai dengan data unggahan.')
  }
  await putStorageObject(material.storageKey, buffer, material.mimeType)
  return { id: material.id, uploaded: true }
}

export async function completeMaterialUpload(userId: string, materialId: string) {
  const material = await prisma.material.findFirst({
    where: { id: materialId, userId, deletedAt: null },
  })
  if (!material) throw AppError.notFound()
  if (material.status === 'queued' || material.status === 'processing' || material.status === 'ready') {
    return { id: material.id, title: material.title, status: material.status, page_count: material.pageCount, processed_at: material.processedAt?.toISOString() || null }
  }
  if (material.status !== 'uploading') throw AppError.conflict('UPLOAD_INCOMPLETE', 'Status materi tidak menunggu penyelesaian unggahan.')
  const uploaded = await getStorageObject(material.storageKey)
  if (!uploaded || uploaded.byteLength !== Number(material.sizeBytes)) {
    await deleteStorageObject(material.storageKey)
    throw AppError.conflict('UPLOAD_INCOMPLETE', 'Berkas belum diterima lengkap. Silakan unggah kembali.')
  }
  const changed = await prisma.material.updateMany({ where: { id: materialId, userId, status: 'uploading' }, data: { status: 'queued' } })
  if (changed.count === 0) {
    const current = await prisma.material.findFirst({ where: { id: materialId, userId, deletedAt: null } })
    if (!current) throw AppError.notFound()
    return { id: current.id, title: current.title, status: current.status, page_count: current.pageCount, processed_at: current.processedAt?.toISOString() || null }
  }
  const updated = material
  await enqueue('ingest.material', { materialId })

  return {
    id: updated.id,
    title: updated.title,
    status: updated.status,
    page_count: updated.pageCount,
    processed_at: null,
  }
}

export async function getMaterialDetail(userId: string, materialId: string) {
  const material = await prisma.material.findFirst({
    where: { id: materialId, userId, deletedAt: null },
    include: {
      course: { select: { id: true, name: true, color: true } },
      _count: { select: { workflowRunMaterials: true } },
      workflowRunMaterials: {
        where: { run: { deletedAt: null } },
        select: { run: { select: { createdAt: true } } },
        orderBy: { run: { createdAt: 'desc' } },
        take: 1,
      },
    },
  })
  if (!material) throw AppError.notFound()

  return {
    id: material.id,
    title: material.title,
    original_filename: material.originalFilename,
    mime_type: material.mimeType,
    size_bytes: Number(material.sizeBytes),
    page_count: material.pageCount,
    status: material.status,
    processing_stage: material.processingStage,
    progress_pct: material.progressPct,
    failure: material.failureCode ? { code: material.failureCode, message: material.failureMessage } : null,
    course: material.course,
    details: {
      course: material.course,
      file_type: material.mimeType.split('/').pop()?.toUpperCase() || 'DOCUMENT',
      size_bytes: Number(material.sizeBytes),
      uploaded_at: material.createdAt.toISOString(),
    },
    preview: {
      kind: material.mimeType.includes('pdf') ? 'pdf' : 'download_only',
    },
    usage: {
      runs_count: material._count.workflowRunMaterials,
      last_used_at: material.workflowRunMaterials[0]?.run.createdAt.toISOString() || null,
    },
  }
}

export async function getMaterialContent(userId: string, materialId: string) {
  const material = await prisma.material.findFirst({
    where: { id: materialId, userId, deletedAt: null },
    select: { storageKey: true, mimeType: true, originalFilename: true, status: true },
  })
  if (!material) throw AppError.notFound()
  if (material.status !== 'ready') throw AppError.conflict('MATERIAL_NOT_READY', 'Materi belum siap dibuka.')
  const content = await getStorageObject(material.storageKey)
  if (!content) throw AppError.notFound('Berkas materi tidak ditemukan di penyimpanan.')
  return { content, mimeType: material.mimeType, filename: material.originalFilename }
}

export async function updateMaterial(
  userId: string,
  materialId: string,
  data: { title?: string; course_id?: string | null }
) {
  const material = await prisma.material.findFirst({
    where: { id: materialId, userId, deletedAt: null },
  })
  if (!material) throw AppError.notFound()

  if (data.course_id) {
    const course = await prisma.course.findFirst({ where: { id: data.course_id, userId, archivedAt: null }, select: { id: true } })
    if (!course) throw AppError.validation('Mata kuliah tidak ditemukan atau sudah diarsipkan.')
  }
  if (data.title !== undefined && !data.title.trim()) throw AppError.validation('Judul materi tidak boleh kosong.')

  return prisma.material.update({
    where: { id: materialId },
    data: {
      title: data.title?.trim(),
      courseId: data.course_id,
    },
  })
}

export async function deleteMaterial(userId: string, materialId: string) {
  const material = await prisma.material.findFirst({
    where: { id: materialId, userId, deletedAt: null },
  })
  if (!material) throw AppError.notFound()

  // Cek apakah dipakai run yang sedang berjalan
  const activeRun = await prisma.workflowRun.findFirst({
    where: {
      userId,
      status: { in: ['planning', 'awaiting_plan_approval', 'queued', 'running', 'paused'] },
      materials: { some: { materialId } },
    },
  })
  if (activeRun) {
    throw new AppError('MATERIAL_IN_USE', 409, 'Materi sedang dipakai alur kerja yang berjalan.')
  }

  return prisma.material.update({
    where: { id: materialId },
    data: { deletedAt: new Date() },
  })
}

export async function reprocessMaterial(userId: string, materialId: string) {
  const material = await prisma.material.findFirst({
    where: { id: materialId, userId, deletedAt: null },
  })
  if (!material) throw AppError.notFound()
  if (material.status !== 'failed') throw AppError.conflict('RUN_INVALID_STATE', 'Hanya materi yang gagal diproses yang dapat dicoba ulang.')

  const changed = await prisma.material.updateMany({
    where: { id: materialId, userId, status: 'failed', deletedAt: null },
    data: {
      status: 'queued',
      failureCode: null,
      failureMessage: null,
    },
  })
  if (changed.count === 0) throw AppError.conflict('RUN_INVALID_STATE', 'Materi tidak lagi berstatus gagal diproses.')
  await enqueue('ingest.material', { materialId })
  return { id: material.id, status: 'queued' }
}

