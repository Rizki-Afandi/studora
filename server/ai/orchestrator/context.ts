import 'server-only'
import { prisma } from '@/server/db/client'
import { AgentContext, AgentId } from '../agents/types'
import { emitWorkflowEvent } from './events'
import { retrieveRagChunks } from '../rag/retrieve'
import { resolveAiModels } from '../models'

export async function buildAgentContext(
  runId: string,
  stepId: string,
  signal: AbortSignal
): Promise<AgentContext> {
  const [step, run] = await Promise.all([
    prisma.workflowStep.findUniqueOrThrow({ where: { id: stepId } }),
    prisma.workflowRun.findUniqueOrThrow({
      where: { id: runId },
      include: {
        materials: { include: { material: true } },
      },
    }),
  ])

  // Fetch preferences and settings
  const [prefs, settings] = await Promise.all([
    prisma.studyPreference.findUnique({ where: { userId: run.userId } }),
    prisma.userSetting.findUnique({ where: { userId: run.userId } }),
  ])

  // Fetch all previous step outputs
  const pastOutputs = await prisma.workflowStepOutput.findMany({
    where: { step: { runId, status: 'succeeded', position: { lt: step.position } } },
    include: { step: { select: { agentId: true, produces: true, position: true } } },
    orderBy: { step: { position: 'asc' } },
  })

  const inputs: Record<string, unknown> = {}
  for (const out of pastOutputs) {
    const agentId = out.step.agentId as AgentId
    inputs[agentId] = out.data
    if (out.step.produces) inputs[out.step.produces] = out.data
  }

  const materials = run.materials.map((m) => ({
    id: m.material.id,
    title: m.material.title,
  }))

  const models = resolveAiModels()

  return {
    runId,
    stepId,
    produces: step.produces,
    userId: run.userId,
    goalText: run.goalText,
    courseId: run.courseId,
    materials,
    settings: {
      useOnlyMyMaterials: settings?.useOnlyMyMaterials ?? true,
      language: 'id',
      preferences: (prefs as unknown as Record<string, unknown>) || undefined,
      customPreferences: run.customPreferences || undefined,
      options: (run.options || {}) as Record<string, unknown>,
    },
    inputs,
    async retrieve(query, opts) {
      return retrieveRagChunks(run.userId, query, opts)
    },
    models: {
      reasoning: models.reasoning,
      fast: models.fast,
    },
    async emit(message, data) {
      await emitWorkflowEvent({
        runId,
        stepId,
        agentId: step.agentId,
        type: 'step.progress',
        message,
        data,
      })
    },
    async heartbeat() {
      await prisma.workflowStep.update({
        where: { id: stepId },
        data: { heartbeatAt: new Date() },
      })
    },
    signal,
  }
}
