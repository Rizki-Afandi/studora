import 'server-only'
import { EventEmitter } from 'events'
import { prisma } from '@/server/db/client'
import { Prisma } from '@prisma/client'

export interface WorkflowEventPayload {
  id: number
  runId: string
  stepId?: string | null
  agentId?: string | null
  type: string
  message: string | null
  data: unknown
  createdAt: string
}

class WorkflowEventBus extends EventEmitter {
  constructor() {
    super()
    this.setMaxListeners(500)
  }
}

export const workflowEventBus = new WorkflowEventBus()

/**
 * OPT-D10: Publikasi event alur kerja ke basis data dan bus memori (in-memory fan-out).
 * Memungkinkan streaming SSE secara real-time tanpa polling berulang ke PostgreSQL.
 */
export async function emitWorkflowEvent(params: {
  runId: string
  type: string
  message: string
  stepId?: string
  agentId?: string
  data?: Record<string, unknown>
}): Promise<void> {
  const created = await prisma.workflowEvent.create({
    data: {
      runId: params.runId,
      stepId: params.stepId,
      agentId: params.agentId,
      type: params.type,
      message: params.message,
      data: (params.data || {}) as unknown as Prisma.InputJsonValue,
    },
  })

  const payload: WorkflowEventPayload = {
    id: Number(created.id),
    runId: created.runId,
    stepId: created.stepId,
    agentId: created.agentId,
    type: created.type,
    message: created.message,
    data: created.data,
    createdAt: created.createdAt.toISOString(),
  }

  // Publikasikan ke listener SSE aktif
  workflowEventBus.emit(`run:${params.runId}`, payload)
}
