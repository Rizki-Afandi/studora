import 'server-only'
import { prisma } from '@/server/db/client'
import { emitWorkflowEvent } from '@/server/ai/orchestrator/events'
import { transitionRun } from '@/server/ai/orchestrator/state-machine'

/**
 * Watchdog job per §9.7 & §11:
 * - Runs every minute.
 * - Recovers stuck workflow steps: status = 'running' where heartbeat_at < NOW() - 3 minutes
 *   (or heartbeat_at is NULL and started_at < NOW() - 3 minutes).
 * - Marks step as 'failed', errorCode = 'STEP_TIMEOUT', errorMessage = 'Langkah alur kerja melebihi batas waktu tanpa heartbeat'.
 * - Transitions parent workflowRun to 'failed' if still running.
 * - Logs warnings for runs in 'queued' status > 10 minutes.
 */
export async function handleRunsWatchdogJob(): Promise<{
  recoveredSteps: number
  warnedQueuedRuns: number
}> {
  const now = new Date()
  const threeMinutesAgo = new Date(now.getTime() - 3 * 60 * 1000)
  const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000)

  // 1. Scan stuck running steps
  const stuckSteps = await prisma.workflowStep.findMany({
    where: {
      status: 'running',
      OR: [
        { heartbeatAt: { lte: threeMinutesAgo } },
        { heartbeatAt: null, startedAt: { lte: threeMinutesAgo } },
      ],
    },
    include: {
      run: {
        select: {
          id: true,
          userId: true,
          status: true,
        },
      },
    },
  })

  let recoveredSteps = 0

  for (const step of stuckSteps) {
    try {
      // Mark step failed
      await prisma.workflowStep.update({
        where: { id: step.id },
        data: {
          status: 'failed',
          errorCode: 'STEP_TIMEOUT',
          errorMessage: 'Langkah alur kerja melebihi batas waktu tanpa heartbeat',
          finishedAt: now,
        },
      })

      // Emit step failed event
      await emitWorkflowEvent({
        runId: step.runId,
        stepId: step.id,
        agentId: step.agentId,
        type: 'step.failed',
        message: `Langkah '${step.title}' gagal: batas waktu terlampaui tanpa heartbeat.`,
        data: { errorCode: 'STEP_TIMEOUT' },
      })

      recoveredSteps++

      // If parent run is still running, transition it to failed
      if (step.run && step.run.status === 'running') {
        try {
          await transitionRun(step.run.id, step.run.userId, ['running'], 'failed', {
            failureCode: 'STEP_TIMEOUT',
            failureMessage: 'Langkah alur kerja melebihi batas waktu tanpa heartbeat',
            finishedAt: now,
          })

          await emitWorkflowEvent({
            runId: step.run.id,
            type: 'run.failed',
            message: 'Alur kerja dihentikan karena langkah melebihi batas waktu.',
          })
        } catch (runErr) {
          // Parent run status might have been transitioned concurrently
          console.warn(`[Watchdog] Warning transitioning parent run ${step.run.id}:`, runErr)
        }
      }
    } catch (stepErr) {
      console.error(`[Watchdog] Error recovering stuck step ${step.id}:`, stepErr)
    }
  }

  // 2. Warn on queued runs > 10 minutes
  const stuckQueuedRuns = await prisma.workflowRun.findMany({
    where: {
      status: 'queued',
      createdAt: { lte: tenMinutesAgo },
      deletedAt: null,
    },
    select: {
      id: true,
      userId: true,
      createdAt: true,
    },
    take: 50,
  })

  for (const qRun of stuckQueuedRuns) {
    console.warn(
      `[Watchdog] Peringatan: Alur kerja ${qRun.id} berada di status 'queued' lebih dari 10 menit (sejak ${qRun.createdAt.toISOString()}).`
    )
  }

  if (recoveredSteps > 0 || stuckQueuedRuns.length > 0) {
    console.log(
      `[Watchdog] Selesai: ${recoveredSteps} langkah dipulihkan, ${stuckQueuedRuns.length} alur kerja queued diperingatkan.`
    )
  }

  return {
    recoveredSteps,
    warnedQueuedRuns: stuckQueuedRuns.length,
  }
}
