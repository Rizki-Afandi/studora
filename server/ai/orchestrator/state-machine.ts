import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'

export type RunStatus =
  | 'planning'
  | 'awaiting_plan_approval'
  | 'queued'
  | 'running'
  | 'paused'
  | 'awaiting_review'
  | 'completed'
  | 'failed'
  | 'cancelled'

export type StepStatus = 'pending' | 'running' | 'succeeded' | 'failed' | 'skipped' | 'removed'

/**
 * Atomic status transition per §9.2.
 * Uses updateMany to prevent race conditions.
 */
export async function transitionRun(
  runId: string,
  userId: string,
  from: RunStatus[],
  to: RunStatus,
  extraData: Record<string, unknown> = {}
): Promise<void> {
  const result = await prisma.workflowRun.updateMany({
    where: {
      id: runId,
      userId,
      status: { in: from },
    },
    data: {
      status: to,
      updatedAt: new Date(),
      ...extraData,
    },
  })

  if (result.count !== 1) {
    throw AppError.runInvalidState(`Transisi status ke '${to}' tidak valid untuk status alur kerja saat ini.`)
  }
}

export async function transitionStep(
  stepId: string,
  from: StepStatus[],
  to: StepStatus,
  extraData: Record<string, unknown> = {}
): Promise<void> {
  const result = await prisma.workflowStep.updateMany({
    where: {
      id: stepId,
      status: { in: from },
    },
    data: {
      status: to,
      ...extraData,
    },
  })

  if (result.count !== 1) {
    throw new Error(`Transisi status langkah alur kerja ke '${to}' gagal.`)
  }
}
