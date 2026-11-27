import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'

export async function listArtifacts(
  userId: string,
  filter?: { type?: string; courseId?: string; savedOnly?: boolean; q?: string }
) {
  const artifacts = await prisma.artifact.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(filter?.type ? { type: filter.type } : {}),
      ...(filter?.courseId ? { courseId: filter.courseId } : {}),
      ...(filter?.savedOnly ? { isSaved: true } : {}),
      ...(filter?.q ? { title: { contains: filter.q, mode: 'insensitive' } } : {}),
    },
    include: {
      course: { select: { id: true, name: true, color: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return artifacts.map((a) => ({
    id: a.id,
    type: a.type,
    title: a.title,
    description: a.description,
    status: a.status,
    is_saved: a.isSaved,
    course: a.course,
    created_at: a.createdAt.toISOString(),
  }))
}

export async function getArtifactDetail(userId: string, id: string) {
  const artifact = await prisma.artifact.findFirst({
    where: { id, userId, deletedAt: null },
    include: {
      course: { select: { id: true, name: true, color: true } },
      versions: { orderBy: { version: 'desc' }, take: 1 },
      keyConcepts: { orderBy: { position: 'asc' } },
      quiz: { select: { id: true, title: true } },
      studyPlan: { select: { id: true, title: true } },
      reviewFlags: { where: { status: 'open' } },
      run: {
        include: {
          materials: { include: { material: { select: { id: true, title: true } } } },
        },
      },
    },
  })
  if (!artifact) throw AppError.notFound()

  return {
    id: artifact.id,
    type: artifact.type,
    title: artifact.title,
    description: artifact.description,
    status: artifact.status,
    is_saved: artifact.isSaved,
    current_version: artifact.currentVersion,
    course: artifact.course,
    source_materials: artifact.run?.materials.map(({ material }) => material) || [],
    version: artifact.versions[0]?.version || 1,
    content: artifact.versions[0]?.content || null,
    concepts: artifact.keyConcepts.map((c) => ({
      id: c.id,
      position: c.position,
      term: c.term,
      definition: c.definition,
      example: c.example,
      importance: c.importance,
    })),
    quiz_id: artifact.quiz?.id || null,
    plan_id: artifact.studyPlan?.id || null,
    review_flags: artifact.reviewFlags.map((f) => ({
      id: f.id,
      code: f.code,
      message: f.message,
    })),
    created_at: artifact.createdAt.toISOString(),
  }
}

export async function updateArtifact(
  userId: string,
  id: string,
  data: { title?: string; content?: Record<string, unknown> }
) {
  const artifact = await prisma.artifact.findFirst({
    where: { id, userId, deletedAt: null },
  })
  if (!artifact) throw AppError.notFound()
  if (data.content && !['document_summary', 'study_notes'].includes(artifact.type)) {
    throw AppError.validation('Konten jenis hasil ini tidak dapat diedit sebagai catatan.')
  }
  if (!data.title && !data.content) throw AppError.validation('Tidak ada perubahan yang dikirim.')

  return prisma.$transaction(async (tx) => {
    const current = await tx.artifact.findFirst({
      where: { id, userId, deletedAt: null },
      select: { currentVersion: true },
    })
    if (!current) throw AppError.notFound()
    let nextVersion = current.currentVersion
    if (data.content) {
      nextVersion += 1
      await tx.artifactVersion.create({
        data: {
          artifactId: id,
          version: nextVersion,
          source: 'user_edit',
          content: data.content as object,
          createdBy: userId,
        },
      })
    }

    return tx.artifact.update({
      where: { id },
      data: {
        title: data.title,
        currentVersion: nextVersion,
      },
    })
  })
}

export async function deleteArtifact(userId: string, id: string) {
  const artifact = await prisma.artifact.findFirst({
    where: { id, userId, deletedAt: null },
  })
  if (!artifact) throw AppError.notFound()

  return prisma.artifact.update({
    where: { id },
    data: { deletedAt: new Date() },
  })
}

export async function createExport(userId: string, artifactId: string, format: string) {
  const artifact = await prisma.artifact.findFirst({
    where: { id: artifactId, userId, deletedAt: null },
  })
  if (!artifact) throw AppError.notFound()

  const allowedFormats: Record<string, string[]> = {
    document_summary: ['markdown', 'pdf', 'docx'],
    study_notes: ['markdown', 'pdf', 'docx'],
    key_concepts: ['csv', 'markdown'],
    practice_quiz: ['markdown', 'pdf', 'csv'],
    study_plan: ['markdown', 'pdf'],
  }
  if (!allowedFormats[artifact.type]?.includes(format)) {
    throw AppError.validation('Format ekspor tidak tersedia untuk jenis hasil ini.')
  }

  const exp = await prisma.export.create({
    data: {
      userId,
      artifactId,
      format,
      status: 'queued',
    },
  })

  const { enqueue } = await import('@/server/jobs/queues')
  await enqueue('export.render', { exportId: exp.id })
  return { id: exp.id, status: exp.status }
}

export async function getExport(userId: string, exportId: string) {
  const exp = await prisma.export.findFirst({
    where: { id: exportId, userId },
  })
  if (!exp) throw AppError.notFound()

  if (exp.status === 'failed') throw AppError.internal('Ekspor gagal dibuat. Silakan coba lagi.')
  if (exp.status !== 'ready') throw AppError.runInvalidState('Berkas ekspor masih diproses.')
  if (!exp.storageKey || !exp.expiresAt || exp.expiresAt.getTime() <= Date.now()) {
    throw AppError.notFound('Berkas ekspor sudah kedaluwarsa.')
  }

  return {
    status: exp.status,
    url: `/api/v1/exports/${exportId}/download`,
    expires_at: exp.expiresAt?.toISOString(),
  }
}

export async function downloadExport(userId: string, exportId: string) {
  const exp = await prisma.export.findFirst({
    where: { id: exportId, userId, status: 'ready' },
    include: { artifact: { select: { title: true } } },
  })
  if (!exp || !exp.storageKey || !exp.expiresAt || exp.expiresAt.getTime() <= Date.now()) {
    throw AppError.notFound('Berkas ekspor tidak tersedia atau sudah kedaluwarsa.')
  }

  const { getStorageObject, sanitizeFileName } = await import('@/server/storage/s3')
  const buffer = await getStorageObject(exp.storageKey)
  if (!buffer) throw AppError.notFound('Berkas ekspor tidak ditemukan.')
  const extensions: Record<string, string> = { markdown: 'md', pdf: 'pdf', docx: 'docx', csv: 'csv' }
  const contentTypes: Record<string, string> = {
    markdown: 'text/markdown; charset=utf-8',
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    csv: 'text/csv; charset=utf-8',
  }
  const filename = sanitizeFileName(`${exp.artifact.title}.${extensions[exp.format] || exp.format}`)
  return { buffer, filename, contentType: contentTypes[exp.format] || 'application/octet-stream' }
}

export async function resolveReviewFlag(
  userId: string,
  flagId: string,
  data: { action: 'accept' | 'edit' | 'dismiss'; note?: string }
) {
  const flag = await prisma.reviewFlag.findFirst({
    where: { id: flagId, userId, status: 'open' },
  })
  if (!flag) throw AppError.notFound()

  const status = data.action === 'dismiss' ? 'dismissed' : 'resolved'

  return prisma.$transaction(async (tx) => {
    const updated = await tx.reviewFlag.update({
      where: { id: flagId },
      data: {
        status,
        resolution: data.note || `Tindakan: ${data.action}`,
        resolvedAt: new Date(),
      },
    })

    // Hitung ulang review flags terbuka untuk run
    if (flag.runId) {
      const remainingOpen = await tx.reviewFlag.count({
        where: { runId: flag.runId, status: 'open' },
      })

      await tx.workflowRun.updateMany({
        where: { id: flag.runId, status: 'awaiting_review' },
        data: {
          openReviewCount: remainingOpen,
          ...(remainingOpen === 0 ? { status: 'completed' } : {}),
        },
      })
    }

    // Jika artifact terkait tidak punya flag terbuka lagi, kembalikan ke ready
    if (flag.artifactId) {
      const artifactFlags = await tx.reviewFlag.count({
        where: { artifactId: flag.artifactId, status: 'open' },
      })
      if (artifactFlags === 0) {
        await tx.artifact.update({
          where: { id: flag.artifactId },
          data: { status: 'ready' },
        })
      }
    }

    return updated
  })
}

export async function updateConcept(
  userId: string,
  artifactId: string,
  conceptId: string,
  data: { term?: string; definition?: string; example?: string }
) {
  const artifact = await prisma.artifact.findFirst({
    where: { id: artifactId, userId, deletedAt: null },
  })
  if (!artifact) throw AppError.notFound()

  const concept = await prisma.keyConcept.findFirst({
    where: { id: conceptId, artifactId, userId },
  })
  if (!concept) throw AppError.notFound()

  return prisma.keyConcept.update({
    where: { id: conceptId },
    data: {
      term: data.term,
      definition: data.definition,
      example: data.example,
    },
  })
}

export async function deleteConcept(userId: string, artifactId: string, conceptId: string) {
  const artifact = await prisma.artifact.findFirst({
    where: { id: artifactId, userId, deletedAt: null },
  })
  if (!artifact) throw AppError.notFound()

  const concept = await prisma.keyConcept.findFirst({
    where: { id: conceptId, artifactId, userId },
  })
  if (!concept) throw AppError.notFound()

  return prisma.keyConcept.delete({
    where: { id: conceptId },
  })
}

export async function getArtifactVersions(userId: string, artifactId: string) {
  const artifact = await prisma.artifact.findFirst({
    where: { id: artifactId, userId, deletedAt: null },
  })
  if (!artifact) throw AppError.notFound()

  return prisma.artifactVersion.findMany({
    where: { artifactId },
    orderBy: { version: 'desc' },
  })
}

export async function restoreArtifactVersion(
  userId: string,
  artifactId: string,
  versionNumber: number
) {
  const artifact = await prisma.artifact.findFirst({
    where: { id: artifactId, userId, deletedAt: null },
  })
  if (!artifact) throw AppError.notFound()

  const targetVersion = await prisma.artifactVersion.findFirst({
    where: { artifactId, version: versionNumber },
  })
  if (!targetVersion) throw AppError.notFound('Versi dokumen tidak ditemukan')

  return prisma.$transaction(async (tx) => {
    const nextVersion = artifact.currentVersion + 1

    await tx.artifactVersion.create({
      data: {
        artifactId,
        version: nextVersion,
        source: 'restore',
        content: targetVersion.content as object,
        createdBy: userId,
      },
    })

    return tx.artifact.update({
      where: { id: artifactId },
      data: { currentVersion: nextVersion },
    })
  })
}

export async function regenerateArtifact(
  userId: string,
  artifactId: string,
  data: { instruction?: string }
) {
  const artifact = await prisma.artifact.findFirst({
    where: { id: artifactId, userId, deletedAt: null },
    include: { run: { include: { materials: true } } },
  })
  if (!artifact) throw AppError.notFound()

  const parentRun = artifact.run
  const materialIds = parentRun?.materials.map((m) => m.materialId) || []

  const outputType = artifact.type === 'document_summary' ? 'summary' : artifact.type
  const producingAgent = artifact.type === 'key_concepts'
    ? 'analysis'
    : artifact.type === 'practice_quiz'
    ? 'quiz_maker'
    : artifact.type === 'study_plan'
    ? 'planner'
    : 'study_assistant'
  // Create regenerate child run without planning approval step.
  const childRun = await prisma.workflowRun.create({
    data: {
      userId,
      parentRunId: parentRun?.id || null,
      kind: 'regenerate',
      courseId: artifact.courseId,
      title: `Buat Ulang: ${artifact.title}`,
      goalText: data.instruction || `Membuat ulang hasil ${artifact.title}`,
      customPreferences: data.instruction,
      requestedOutputs: [outputType],
      options: {
        require_approval: false,
        use_only_my_materials: true,
        requested_outputs: [outputType],
        quiz_count: 5,
        plan_days: 3,
      },
      status: 'queued',
      progressPct: 0,
    },
  })

  // Associate materials
  for (const mid of materialIds) {
    await prisma.workflowRunMaterial.create({
      data: {
        runId: childRun.id,
        materialId: mid,
      },
    })
  }

  // Step 1: Producing agent
  await prisma.workflowStep.create({
    data: {
      runId: childRun.id,
      agentId: producingAgent,
      position: 1,
      title: `Membuat Ulang ${artifact.title}`,
      description: data.instruction || 'Memperbarui dokumen berdasarkan instruksi.',
      produces: artifact.type,
      isRemovable: false,
      status: 'pending',
    },
  })

  // Step 2: Quality Review
  await prisma.workflowStep.create({
    data: {
      runId: childRun.id,
      agentId: 'quality_review',
      position: 2,
      title: 'Tinjauan Kualitas',
      description: 'Audit mutu dan grounding.',
      isRemovable: false,
      status: 'pending',
    },
  })

  const { enqueue } = await import('@/server/jobs/queues')
  await enqueue('workflow.execute', { runId: childRun.id })

  return childRun
}


