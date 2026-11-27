import 'server-only'
import { prisma } from '@/server/db/client'
import { AgentId } from '../agents/types'
import { emitWorkflowEvent } from './events'
import { transitionRun } from './state-machine'
import { enqueue } from '@/server/jobs/queues'

interface PlannedStepBlueprint {
  position: number
  agentId: AgentId
  title: string
  description: string
  outputType?: string
  dependsOnAgentId?: AgentId
  isRemovable: boolean
  estimatedSeconds: number
}

export async function generateWorkflowPlan(runId: string): Promise<void> {
  const run = await prisma.workflowRun.findUnique({
    where: { id: runId },
    include: {
      course: true,
      materials: { include: { material: true } },
    },
  })

  if (!run) {
    throw new Error(`Workflow run ${runId} tidak ditemukan.`)
  }

  await emitWorkflowEvent({
    runId,
    type: 'plan.started',
    message: 'Menyusun rencana alur kerja komprehensif...',
  })

  // Check disabled agents for this user
  const userSettings = await prisma.userAgentSetting.findMany({
    where: { userId: run.userId },
  })
  const disabledAgents = new Set(
    userSettings.filter((s) => !s.enabled).map((s) => s.agentId)
  )
  const runOptions = (run.options || {}) as Record<string, unknown>
  const selected = Array.isArray(runOptions.selected_agent_ids)
    ? new Set(runOptions.selected_agent_ids.filter((id): id is string => typeof id === 'string'))
    : null
  const enabled = (id: AgentId) => id === 'quality_review' || (!disabledAgents.has(id) && (!selected || selected.has(id)))

  const requested = run.requestedOutputs || []
  const blueprints: PlannedStepBlueprint[] = []
  let pos = 1

  // 1. Research
  if (enabled('research')) {
    blueprints.push({
      position: pos++,
      agentId: 'research',
      title: 'Pemindaian dan Garis Besar Dokumen',
      description: 'Membaca seluruh materi dan memetakan struktur bab materi.',
      isRemovable: true,
      estimatedSeconds: 20,
    })
  }

  // 2. Analysis
  if (enabled('analysis')) {
    blueprints.push({
      position: pos++,
      agentId: 'analysis',
      title: 'Ekstraksi Konsep Kunci dan Relasi',
      description: 'Menemukan istilah fundamental, definisi, dan contoh aplikatif.',
      outputType: requested.includes('key_concepts') ? 'key_concepts' : undefined,
      dependsOnAgentId: 'research',
      isRemovable: true,
      estimatedSeconds: 30,
    })
  }

  // 3. Study Assistant (Summary)
  if ((requested.includes('summary') || requested.includes('document_summary')) && enabled('study_assistant')) {
    blueprints.push({
      position: pos++,
      agentId: 'study_assistant',
      title: 'Penyusunan Ringkasan Eksekutif',
      description: 'Merangkum intisari dokumen materi kuliah.',
      outputType: 'document_summary',
      dependsOnAgentId: 'analysis',
      isRemovable: true,
      estimatedSeconds: 25,
    })
  }

  // 4. Study Assistant (Notes)
  if (requested.includes('study_notes') && enabled('study_assistant')) {
    blueprints.push({
      position: pos++,
      agentId: 'study_assistant',
      title: 'Penyusunan Catatan Belajar Terstruktur',
      description: 'Membuat catatan kuliah modular dengan referensi sitasi.',
      outputType: 'study_notes',
      dependsOnAgentId: 'analysis',
      isRemovable: true,
      estimatedSeconds: 25,
    })
  }

  // 5. Quiz Maker
  if (requested.includes('practice_quiz') && enabled('quiz_maker')) {
    blueprints.push({
      position: pos++,
      agentId: 'quiz_maker',
      title: 'Pembuatan Kuis & Latihan Soal',
      description: 'Menyusun soal evaluasi pilihan ganda dengan pembahasan.',
      outputType: 'practice_quiz',
      dependsOnAgentId: 'analysis',
      isRemovable: true,
      estimatedSeconds: 25,
    })
  }

  // 6. Planner
  if (requested.includes('study_plan') && enabled('planner')) {
    blueprints.push({
      position: pos++,
      agentId: 'planner',
      title: 'Perancangan Jadwal Sesi Belajar',
      description: 'Membagi beban studi ke dalam sesi belajar terukur.',
      outputType: 'study_plan',
      dependsOnAgentId: 'analysis',
      isRemovable: true,
      estimatedSeconds: 15,
    })
  }

  // 7. Quality Review (Mandatory)
  blueprints.push({
    position: pos++,
    agentId: 'quality_review',
    title: 'Audit Mutu dan Verifikasi Grounding',
    description: 'Memverifikasi akurasi sitasi dan keselarasan dengan materi asli.',
    isRemovable: false,
    estimatedSeconds: 30,
  })

  // Delete previous steps if any (replan)
  await prisma.workflowStep.deleteMany({ where: { runId } })

  // OPT-D07 & OPT-L14: Batch insert workflow steps with createMany in 1 single roundtrip
  await prisma.$transaction(async (tx) => {
    const idsByAgent = new Map<AgentId, string[]>()
    const result = []
    for (const blueprint of blueprints) {
      const step = await tx.workflowStep.create({
        data: {
          runId,
          agentId: blueprint.agentId,
          position: blueprint.position,
          title: blueprint.title,
          description: blueprint.description,
          produces: blueprint.outputType ?? null,
          dependsOn: blueprint.dependsOnAgentId ? (idsByAgent.get(blueprint.dependsOnAgentId) || []) : [],
          isRemovable: blueprint.isRemovable,
          status: 'pending',
        },
      })
      result.push(step)
      idsByAgent.set(blueprint.agentId, [...(idsByAgent.get(blueprint.agentId) || []), step.id])
    }
    return result
  })

  const totalEstimatedSeconds = blueprints.reduce((acc, b) => acc + b.estimatedSeconds, 0)

  // Determine whether to require manual plan approval based on user options
  const options = runOptions
  const requireApproval = options.require_approval ?? true

  const nextStatus = requireApproval ? 'awaiting_plan_approval' : 'queued'

  await transitionRun(runId, run.userId, ['planning'], nextStatus, {
    estimatedSeconds: totalEstimatedSeconds,
    planApprovedAt: requireApproval ? null : new Date(),
  })

  await emitWorkflowEvent({
    runId,
    type: 'plan.ready',
    message: `Rencana siap ditinjau (${blueprints.length} langkah terstruktur).`,
  })

  if (!requireApproval) await enqueue('workflow.execute', { runId })
}
