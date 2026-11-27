import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'
import { enqueue } from '@/server/jobs/queues'
import { LIMITS } from '@/server/config/limits'

export async function listTemplates(userId: string) {
  return prisma.workflowTemplate.findMany({
    where: {
      OR: [{ userId: null }, { userId }],
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function createTemplate(
  userId: string,
  data: { name: string; description?: string; goal_text: string; output_types: string[] }
) {
  return prisma.workflowTemplate.create({
    data: {
      userId,
      name: data.name,
      description: data.description,
      goalText: data.goal_text,
      outputTypes: data.output_types,
    },
  })
}

export async function deleteTemplate(userId: string, id: string) {
  const template = await prisma.workflowTemplate.findFirst({
    where: { id, userId },
  })
  if (!template) throw AppError.notFound()

  return prisma.workflowTemplate.delete({ where: { id } })
}

export async function listRuns(
  userId: string,
  filter?: 'all' | 'completed' | 'needs_review' | 'cancelled' | 'failed'
) {
  const statusFilter =
    filter === 'completed'
      ? 'completed'
      : filter === 'needs_review'
      ? 'awaiting_review'
      : filter === 'cancelled'
      ? 'cancelled'
      : filter === 'failed'
      ? 'failed'
      : undefined

  const runs = await prisma.workflowRun.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    include: {
      course: { select: { id: true, name: true, color: true } },
      _count: {
        select: {
          steps: true,
          materials: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  return runs.map((r) => {
    const duration =
      r.startedAt && r.finishedAt
        ? Math.round((r.finishedAt.getTime() - r.startedAt.getTime()) / 1000)
        : null

    return {
      id: r.id,
      title: r.title,
      status: r.status,
      created_at: r.createdAt.toISOString(),
      finished_at: r.finishedAt?.toISOString() || null,
      duration_seconds: duration,
      steps_total: r._count.steps,
      open_review_count: r.openReviewCount,
      materials_count: r._count.materials,
      course: r.course,
    }
  })
}

export async function getRunStats(userId: string) {
  const runs = await prisma.workflowRun.findMany({
    where: { userId, deletedAt: null },
    select: { status: true },
  })

  return {
    total: runs.length,
    completed: runs.filter((r) => r.status === 'completed').length,
    needs_review: runs.filter((r) => r.status === 'awaiting_review').length,
    cancelled: runs.filter((r) => r.status === 'cancelled').length,
    failed: runs.filter((r) => r.status === 'failed').length,
  }
}

export async function createWorkflowRun(
  userId: string,
  input: {
    goal_text: string
    material_ids: string[]
    course_id?: string | null
    requested_outputs: string[]
    agent_ids?: string[]
    custom_preferences?: string | null
    options?: Record<string, unknown>
    template_id?: string | null
    origin?: 'manual' | 'assistant'
    thread_id?: string | null
  }
) {
  // Validasi materi harus berstatus 'ready'
  if (input.material_ids.length < 1 || input.material_ids.length > LIMITS.run.maxMaterials) {
    throw AppError.validation(`Pilih antara 1 dan ${LIMITS.run.maxMaterials} materi.`)
  }
  const uniqueMaterialIds = [...new Set(input.material_ids)]
  if (uniqueMaterialIds.length !== input.material_ids.length) throw AppError.validation('Materi yang sama tidak boleh dipilih lebih dari sekali.')
  const materials = await prisma.material.findMany({
    where: {
      id: { in: input.material_ids },
      userId,
      deletedAt: null,
    },
  })

  if (materials.length !== input.material_ids.length) {
    throw AppError.notFound('Satu atau lebih materi tidak ditemukan.')
  }

  const notReady = materials.find((m) => m.status !== 'ready')
  if (notReady) {
    throw new AppError(
      'MATERIAL_NOT_READY',
      409,
      'Materi masih diproses. Tunggu hingga berstatus Siap.'
    )
  }

  const settings = await prisma.userSetting.findUnique({ where: { userId } })
  const requireApproval = settings?.requireApproval ?? true

  if (input.course_id) {
    const course = await prisma.course.findFirst({ where: { id: input.course_id, userId, archivedAt: null }, select: { id: true } })
    if (!course) throw AppError.validation('Mata kuliah tidak ditemukan atau sudah diarsipkan.')
  }

  const validOutputs = new Set(['summary', 'document_summary', 'study_notes', 'key_concepts', 'practice_quiz', 'study_plan'])
  const requestedOutputs = [...new Set(input.requested_outputs.map((output) => output === 'document_summary' ? 'summary' : output))]
  if (!requestedOutputs.length || requestedOutputs.some((output) => !validOutputs.has(output))) {
    throw AppError.validation('Pilih setidaknya satu jenis hasil yang didukung.')
  }
  const supportedAgents = new Set(['research', 'analysis', 'study_assistant', 'quiz_maker', 'planner', 'quality_review'])
  const agentIds = input.agent_ids === undefined ? undefined : [...new Set(input.agent_ids)]
  if (agentIds?.some((agentId) => !supportedAgents.has(agentId))) {
    throw AppError.validation('Pilihan agen tidak valid.')
  }
  if (agentIds && !agentIds.includes('quality_review')) agentIds.push('quality_review')

  const enabledSettings = await prisma.userAgentSetting.findMany({ where: { userId } })
  const disabledAgents = new Set(enabledSettings.filter((setting) => !setting.enabled).map((setting) => setting.agentId))
  const activeAgents = new Set(agentIds || ['research', 'analysis', 'study_assistant', 'quiz_maker', 'planner', 'quality_review'])
  for (const [output, producer] of Object.entries({
    summary: 'study_assistant', study_notes: 'study_assistant', key_concepts: 'analysis',
    practice_quiz: 'quiz_maker', study_plan: 'planner',
  })) {
    if (requestedOutputs.includes(output) && (!activeAgents.has(producer) || disabledAgents.has(producer))) {
      throw AppError.validation(`Aktifkan Agen ${producer} untuk menghasilkan ${output.replaceAll('_', ' ')}.`)
    }
  }

  const quizCount = Number(input.options?.quiz_count ?? LIMITS.quiz.default)
  const planDays = Number(input.options?.plan_days ?? LIMITS.plan.default)
  if (!Number.isInteger(quizCount) || quizCount < LIMITS.quiz.min || quizCount > LIMITS.quiz.max) {
    throw AppError.validation(`Jumlah soal harus ${LIMITS.quiz.min}–${LIMITS.quiz.max}.`)
  }
  if (!Number.isInteger(planDays) || planDays < LIMITS.plan.minDays || planDays > LIMITS.plan.maxDays) {
    throw AppError.validation(`Durasi rencana harus ${LIMITS.plan.minDays}–${LIMITS.plan.maxDays} hari.`)
  }

  const title = `Alur Kerja: ${materials[0]?.title || 'Materi'} (${input.requested_outputs.join(', ')})`

  const createdRun = await prisma.$transaction(async (tx) => {
    const run = await tx.workflowRun.create({
      data: {
        userId,
        courseId: input.course_id,
        templateId: input.template_id,
        title,
        goalText: input.goal_text,
        customPreferences: input.custom_preferences,
        requestedOutputs,
        options: {
          ...(input.options || {}),
          quiz_count: quizCount,
          plan_days: planDays,
          require_approval: requireApproval,
          ...(agentIds ? { selected_agent_ids: agentIds } : {}),
          use_only_my_materials: settings?.useOnlyMyMaterials ?? true,
          requested_outputs: requestedOutputs,
        } as object,
        origin: input.origin || 'manual',
        threadId: input.thread_id || null,
        status: 'planning',
        planApprovedAt: null,
        progressPct: 0,
        estimatedSeconds: 180,
      },
    })

    // Hubungkan materi
    await tx.workflowRunMaterial.createMany({
      data: input.material_ids.map((mid) => ({
        runId: run.id,
        materialId: mid,
      })),
    })

    // Catat event inisialisasi
    await tx.workflowEvent.create({
      data: {
        runId: run.id,
        type: 'run.created',
        message: 'Permintaan diterima. Agen sedang menyusun rencana alur kerja.',
      },
    })

    return run
  })

  await enqueue('workflow.plan', { runId: createdRun.id })

  return createdRun
}

export async function getRunDetail(userId: string, runId: string) {
  const run = await prisma.workflowRun.findFirst({
    where: { id: runId, userId, deletedAt: null },
    include: {
      course: { select: { id: true, name: true, color: true } },
      materials: {
        include: {
          material: { select: { id: true, title: true, status: true, pageCount: true } },
        },
      },
      steps: {
        include: {
          agent: { select: { id: true, name: true } },
        },
        orderBy: { position: 'asc' },
      },
    },
  })

  if (!run) throw AppError.notFound()

  return {
    id: run.id,
    title: run.title,
    status: run.status,
    goal_text: run.goalText,
    custom_preferences: run.customPreferences,
    requested_outputs: run.requestedOutputs,
    options: run.options,
    course: run.course,
    materials: run.materials.map((m) => m.material),
    progress_pct: run.progressPct,
    estimated_seconds: run.estimatedSeconds,
    summary: {
      steps_total: run.steps.length,
      agents_total: new Set(run.steps.map((s) => s.agentId)).size,
      estimated_seconds: run.estimatedSeconds,
      requires_approval: run.status === 'awaiting_plan_approval',
    },
    steps: run.steps.map((s) => ({
      id: s.id,
      position: s.position,
      agent: s.agent,
      title: s.title,
      description: s.description,
      status: s.status,
      is_removable: s.isRemovable,
      output_summary: s.outputSummary,
    })),
    open_review_count: run.openReviewCount,
    created_at: run.createdAt.toISOString(),
    started_at: run.startedAt?.toISOString() || null,
    finished_at: run.finishedAt?.toISOString() || null,
    failure: run.failureCode
      ? { code: run.failureCode, message: run.failureMessage, reference: run.id.slice(0, 8) }
      : null,
  }
}

export async function approveRunPlan(userId: string, runId: string) {
  const approved = await prisma.workflowRun.updateMany({
    where: { id: runId, userId, deletedAt: null, status: 'awaiting_plan_approval' },
    data: { status: 'queued', planApprovedAt: new Date() },
  })
  if (approved.count !== 1) throw AppError.runInvalidState('Alur kerja tidak dalam status menunggu persetujuan rencana.')

  // Mulai eksekusi alur kerja secara asynchronous via orkestrator agen nyata
  await enqueue('workflow.execute', { runId })

  return { id: runId, status: 'queued' }
}

export async function executeWorkflowRun(runId: string, _userId?: string): Promise<void> {
  void _userId
  const { executeWorkflowRun: orchestrateRun } = await import('@/server/ai/orchestrator/run')
  return orchestrateRun(runId)
}

export async function pauseWorkflowRun(userId: string, runId: string) {
  const run = await prisma.workflowRun.findFirst({ where: { id: runId, userId } })
  if (!run || run.status !== 'running') throw new AppError('RUN_INVALID_STATE', 409, 'Hanya alur kerja yang sedang berjalan yang dapat dijeda.')

  return prisma.workflowRun.update({
    where: { id: runId },
    data: { status: 'paused', pausedAt: new Date() },
  })
}

export async function resumeWorkflowRun(userId: string, runId: string) {
  const run = await prisma.workflowRun.findFirst({ where: { id: runId, userId } })
  if (!run || run.status !== 'paused') throw new AppError('RUN_INVALID_STATE', 409, 'Hanya alur kerja yang dijeda yang dapat dilanjutkan.')

  await prisma.workflowRun.update({
    where: { id: runId },
    data: { status: 'queued' },
  })

  await enqueue('workflow.execute', { runId })
  return { id: runId, status: 'queued' }
}

export async function cancelWorkflowRun(userId: string, runId: string) {
  const run = await prisma.workflowRun.findFirst({ where: { id: runId, userId } })
  if (!run) throw AppError.notFound()
  if (!['planning', 'awaiting_plan_approval', 'queued', 'running', 'paused'].includes(run.status)) {
    throw AppError.runInvalidState('Alur kerja yang sudah selesai atau dihentikan tidak dapat dibatalkan.')
  }

  return prisma.workflowRun.update({
    where: { id: runId },
    data: { status: 'cancelled', cancelledAt: new Date() },
  })
}

export async function getWorkflowResults(userId: string, runId: string) {
  const run = await prisma.workflowRun.findFirst({
    where: { id: runId, userId },
    include: {
      artifacts: {
        where: { deletedAt: null },
        include: {
          keyConcepts: { select: { id: true } },
          quiz: { include: { questions: { select: { id: true } } } },
          studyPlan: { include: { sessions: { select: { id: true } } } },
        },
      },
      materials: { include: { material: true } },
      reviewFlags: { where: { status: 'open' } },
      steps: { include: { agent: { select: { id: true, name: true } } }, orderBy: { position: 'asc' } },
    },
  })
  if (!run) throw AppError.notFound()

  if (!['completed', 'awaiting_review'].includes(run.status)) {
    throw AppError.runInvalidState('Hasil baru tersedia setelah semua langkah alur kerja selesai.')
  }
  if (run.artifacts.length === 0) throw AppError.runInvalidState('Alur kerja selesai tanpa menghasilkan artefak.')

  const activeSteps = run.steps.filter((step) => step.status !== 'removed')
  const agentGroups = new Map<string, typeof activeSteps>()
  for (const step of activeSteps) agentGroups.set(step.agentId, [...(agentGroups.get(step.agentId) || []), step])
  const completedAgents = [...agentGroups.entries()].filter(([, steps]) => steps.every((step) => step.status === 'succeeded' || step.status === 'skipped'))
  const actionByType: Record<string, string[]> = {
    document_summary: ['view', 'regenerate'], study_notes: ['view', 'regenerate'],
    key_concepts: ['view', 'regenerate'], practice_quiz: ['view', 'regenerate'], study_plan: ['view', 'regenerate'],
  }

  return {
    run: {
      id: run.id,
      title: run.title,
      status: run.status,
      finished_at: run.finishedAt?.toISOString() || null,
    },
    headline: run.reviewFlags.length ? 'Materi belajar Anda siap ditinjau.' : 'Materi belajar Anda sudah siap.',
    artifacts: run.artifacts.map((a) => ({
      id: a.id,
      type: a.type,
      title: a.title,
      description: a.description || (a.type === 'key_concepts'
        ? `${a.keyConcepts.length} konsep kunci`
        : a.type === 'practice_quiz'
        ? `${a.quiz?.questions.length || 0} soal latihan`
        : a.type === 'study_plan'
        ? `${a.studyPlan?.sessions.length || 0} sesi belajar`
        : null),
      status: a.status,
      is_saved: a.isSaved,
      actions: actionByType[a.type] || ['view'],
    })),
    completion: {
      agents_done: completedAgents.length,
      agents_total: agentGroups.size,
      agent_names: [...agentGroups.values()].map((steps) => steps[0]?.agent.name).filter((name): name is string => Boolean(name)),
    },
    source_materials: run.materials.map((m) => ({
      id: m.material.id,
      title: m.material.title,
    })),
    review: {
      open_count: run.reviewFlags.length,
      items: run.reviewFlags.map((f) => ({
        id: f.id,
        code: f.code,
        message: f.message,
        artifact_id: f.artifactId,
        target_type: f.targetType,
        target_id: f.targetId,
      })),
    },
    can_save: run.artifacts.some((artifact) => !artifact.isSaved),
  }
}

export async function saveWorkflowResults(userId: string, runId: string, force = false) {
  const run = await prisma.workflowRun.findFirst({
    where: { id: runId, userId },
    include: { reviewFlags: { where: { status: 'open' } } },
  })
  if (!run) throw AppError.notFound()

  if (!['completed', 'awaiting_review'].includes(run.status)) {
    throw AppError.runInvalidState('Hasil belum dapat disimpan sebelum alur kerja selesai.')
  }
  if (run.reviewFlags.length > 0 && !force) {
    throw new AppError(
      'REVIEW_REQUIRED',
      409,
      `Masih ada ${run.reviewFlags.length} item yang perlu ditinjau.`
    )
  }

  return prisma.$transaction(async (tx) => {
    await tx.artifact.updateMany({
      where: { runId },
      data: { isSaved: true, savedAt: new Date() },
    })

    const updatedRun = await tx.workflowRun.update({
      where: { id: runId },
      data: {
        savedAt: new Date(),
        status: 'completed',
      },
    })

    // Aktifkan rencana belajar (studyPlan) dan sesi belajar terkait agar muncul di menu jadwal
    const plans = await tx.studyPlan.findMany({
      where: { artifact: { runId } },
      include: { sessions: true },
    })
    for (const p of plans) {
      await tx.studyPlan.update({
        where: { id: p.id },
        data: { status: 'approved', approvedAt: new Date() },
      })
      await tx.studySession.updateMany({
        where: { planId: p.id, status: 'proposed' },
        data: { status: 'scheduled' },
      })
      // Buat entitas task untuk sesi yang asTask = true
      for (const session of p.sessions) {
        if (session.asTask) {
          const existingTask = await tx.task.findFirst({
            where: { userId, title: session.title, deletedAt: null },
          })
          if (!existingTask) {
            await tx.task.create({
              data: {
                userId,
                courseId: session.courseId,
                title: session.title,
                status: 'open',
                priority: 'medium',
                dueAt: session.startAt,
                estimatedMinutes: session.durationMinutes,
              },
            })
          }
        }
      }
    }

    return { id: updatedRun.id, saved: true }
  })
}

export async function getWorkflowEvents(userId: string, runId: string) {
  const run = await prisma.workflowRun.findFirst({ where: { id: runId, userId } })
  if (!run) throw AppError.notFound()

  return prisma.workflowEvent.findMany({
    where: { runId },
    orderBy: { id: 'asc' },
  })
}

export async function updateRunPlan(
  userId: string,
  runId: string,
  data: {
    remove_step_ids?: string[]
    step_order?: string[]
    requested_outputs?: string[]
  }
) {
  const run = await prisma.workflowRun.findFirst({
    where: { id: runId, userId, deletedAt: null },
    include: { steps: { orderBy: { position: 'asc' } } },
  })
  if (!run) throw AppError.notFound()

  if (run.status !== 'awaiting_plan_approval') {
    throw AppError.runInvalidState('Rencana alur kerja hanya dapat diubah saat berstatus menunggu persetujuan (awaiting_plan_approval).')
  }

  const steps = run.steps
  const removeSet = new Set(data.remove_step_ids || [])

  const unknownStepIds = [...removeSet].filter((id) => !steps.some((step) => step.id === id && step.status !== 'removed'))
  if (unknownStepIds.length) throw AppError.validation('Satu atau lebih langkah tidak termasuk dalam rencana aktif.')

  // Langkah yang ditandai wajib tidak boleh dihapus.
  if (steps.some((step) => removeSet.has(step.id) && !step.isRemovable)) {
    throw AppError.validation('Langkah wajib tidak dapat dihapus dari rencana.')
  }

  // Validation: cannot remove step if dependent steps remain
  const remainingSteps = steps.filter((s) => !removeSet.has(s.id))
  if (remainingSteps.length === 0 || !remainingSteps.some((step) => step.produces)) {
    throw AppError.validation('Alur kerja harus menyisakan minimal satu langkah aktif.')
  }
  const remainingIds = new Set(remainingSteps.map((step) => step.id))
  const brokenDependency = remainingSteps.find((step) => step.dependsOn.some((dependencyId) => !remainingIds.has(dependencyId)))
  if (brokenDependency) throw AppError.validation(`Langkah "${brokenDependency.title}" masih bergantung pada langkah yang akan dihapus.`)

  const orderedIds = data.step_order || remainingSteps.map((step) => step.id)
  if (new Set(orderedIds).size !== orderedIds.length || orderedIds.length !== remainingSteps.length || orderedIds.some((id) => !remainingIds.has(id))) {
    throw AppError.validation('Urutan langkah harus memuat seluruh langkah aktif tepat satu kali.')
  }

  let requestedOutputs = data.requested_outputs || run.requestedOutputs
  if (removeSet.size) {
    const removedOutputTypes = new Set(steps.filter((step) => removeSet.has(step.id)).map((step) => step.produces).filter((value): value is string => Boolean(value)))
    const outputByType: Record<string, string> = { document_summary: 'summary', study_notes: 'study_notes', key_concepts: 'key_concepts', practice_quiz: 'practice_quiz', study_plan: 'study_plan' }
    requestedOutputs = requestedOutputs.filter((output) => ![...removedOutputTypes].some((type) => outputByType[type] === output || type === output))
  }

  return prisma.$transaction(async (tx) => {
    // 1. Mark removed steps
    if (data.remove_step_ids && data.remove_step_ids.length > 0) {
      await tx.workflowStep.updateMany({
        where: { id: { in: data.remove_step_ids }, runId },
        data: { status: 'removed' },
      })
    }

    // 2. Re-order remaining active steps safely (§7.1 #8)
    // First increment position by 1000 to avoid unique constraint collision
    await tx.$executeRawUnsafe(
      `UPDATE workflow_steps SET position = position + 1000 WHERE run_id = $1::uuid`,
      runId
    )

    // Reorder based on step_order or maintain relative order
    const orderedSteps = orderedIds.map((id) => remainingSteps.find((step) => step.id === id)!)

    for (let i = 0; i < orderedSteps.length; i++) {
      const s = orderedSteps[i]!
      await tx.workflowStep.update({
        where: { id: s.id },
        data: { position: i + 1 },
      })
    }

    // 3. Update requested_outputs if provided
    const currentOptions = (run.options || {}) as Record<string, unknown>
    await tx.workflowRun.update({
      where: { id: runId },
      data: { requestedOutputs, options: { ...currentOptions, requested_outputs: requestedOutputs } },
    })

    return tx.workflowRun.findUnique({
      where: { id: runId },
      include: { steps: { orderBy: { position: 'asc' } } },
    })
  })
}

export async function replanWorkflowRun(userId: string, runId: string, note?: string) {
  const run = await prisma.workflowRun.findFirst({
    where: { id: runId, userId, deletedAt: null },
  })
  if (!run) throw AppError.notFound()

  if (run.status !== 'awaiting_plan_approval' && run.status !== 'planning') {
    throw AppError.runInvalidState('Penyusunan ulang rencana hanya dapat dilakukan sebelum alur kerja dijalankan.')
  }

  const updated = await prisma.workflowRun.update({
    where: { id: runId },
    data: {
      status: 'planning',
      customPreferences: note
        ? `${run.customPreferences ? run.customPreferences + '\n' : ''}Catatan revisi: ${note}`
        : run.customPreferences,
    },
  })

  const { enqueue } = await import('@/server/jobs/queues')
  await enqueue('workflow.plan', { runId })

  return updated
}

export async function retryWorkflowRun(userId: string, runId: string) {
  const run = await prisma.workflowRun.findFirst({
    where: { id: runId, userId, deletedAt: null },
  })
  if (!run) throw AppError.notFound()

  if (run.status !== 'failed') {
    throw AppError.runInvalidState('Hanya alur kerja berstatus gagal (failed) yang dapat diulang kembali.')
  }

  // Langkah yang masih running juga dapat tertinggal dari run lama yang gagal
  // sebelum Promise paralel selesai. Reset keduanya agar retry tidak melewati agen.
  await prisma.workflowStep.updateMany({
    where: { runId, status: { in: ['failed', 'running'] } },
    data: { status: 'pending', errorCode: null, errorMessage: null, finishedAt: null },
  })

  const updated = await prisma.workflowRun.update({
    where: { id: runId },
    data: {
      status: 'queued',
      failureCode: null,
      failureMessage: null,
    },
  })

  const { enqueue } = await import('@/server/jobs/queues')
  await enqueue('workflow.execute', { runId })

  return updated
}

export async function deleteRun(userId: string, runId: string) {
  const run = await prisma.workflowRun.findFirst({
    where: { id: runId, userId, deletedAt: null },
  })
  if (!run) throw AppError.notFound()

  const terminalStatuses = ['completed', 'failed', 'cancelled']
  if (!terminalStatuses.includes(run.status)) {
    throw AppError.runInvalidState('Hanya alur kerja yang sudah selesai, gagal, atau dibatalkan yang dapat dihapus.')
  }

  return prisma.workflowRun.update({
    where: { id: runId },
    data: { deletedAt: new Date() },
  })
}

export async function purgeRunsHistory(
  userId: string,
  data: { confirm: string; before?: string }
) {
  if (data.confirm !== 'HAPUS') {
    throw AppError.validation('Ketik HAPUS untuk mengonfirmasi pembersihan riwayat.')
  }

  const beforeDate = data.before ? new Date(data.before) : new Date()

  // Find all terminal runs
  const runs = await prisma.workflowRun.findMany({
    where: {
      userId,
      status: { in: ['completed', 'failed', 'cancelled'] },
      createdAt: { lte: beforeDate },
      deletedAt: null,
    },
    select: { id: true },
  })

  const runIds = runs.map((r) => r.id)

  if (runIds.length === 0) {
    return { count: 0 }
  }

  await prisma.$transaction(async (tx) => {
    // Delete events of terminal runs
    await tx.workflowEvent.deleteMany({
      where: { runId: { in: runIds } },
    })

    // Soft delete runs
    await tx.workflowRun.updateMany({
      where: { id: { in: runIds } },
      data: { deletedAt: new Date() },
    })
  })

  return { count: runIds.length }
}


