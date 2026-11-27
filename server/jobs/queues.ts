import 'server-only'
import { ingestMaterial } from '@/server/ingestion/pipeline'
import { generateWorkflowPlan } from '@/server/ai/orchestrator/plan'
import { executeWorkflowRun } from '@/server/ai/orchestrator/run'
import { handleAssistantTitleSummaryJob } from './handlers/assistant-title-summary'
import { handleAssistantRunCompletedJob } from './handlers/assistant-run-completed'
import { handleExportRenderJob } from './handlers/export-render'
import { handleRunsWatchdogJob } from './handlers/watchdog'
import { handleDueSoonScanJob, handleSessionReminderScanJob } from './handlers/notifications'
import { handleSessionsMarkMissedJob } from './handlers/sessions-cleanup'
import { handleSuggestionsRefreshJob } from './handlers/suggestions'
import { handleUploadsCleanupJob } from './handlers/uploads-cleanup'
import { handleExpireAssistantActionsJob } from './handlers/assistant-actions-expire'
import { handleDataPurgeJob } from './handlers/data-purge'

export interface EnqueueOptions {
  retryLimit?: number
  retryDelay?: number
  expireInSeconds?: number
}

/**
 * Thin job queue interface per §11.
 * Dispatches asynchronously so Route Handlers reply immediately with 202.
 */
export async function enqueue(
  jobName: string,
  payload: Record<string, unknown>
): Promise<string> {
  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  console.log(`[JobQueue] Enqueued '${jobName}' (${jobId}):`, payload)

  // Asynchronous background execution (or via pg-boss in production worker)
  setImmediate(async () => {
    try {
      if (jobName === 'ingest.material') {
        await ingestMaterial(payload.materialId as string)
      } else if (jobName === 'workflow.plan') {
        await generateWorkflowPlan(payload.runId as string)
      } else if (jobName === 'workflow.execute') {
        await executeWorkflowRun(payload.runId as string)
      } else if (jobName === 'assistant.title_summary') {
        await handleAssistantTitleSummaryJob({ threadId: payload.threadId as string })
      } else if (jobName === 'assistant.run_completed') {
        await handleAssistantRunCompletedJob({
          runId: payload.runId as string,
          threadId: payload.threadId as string,
          userId: payload.userId as string,
        })
      } else if (jobName === 'export.render') {
        await handleExportRenderJob({ exportId: payload.exportId as string })
      } else if (jobName === 'runs.watchdog') {
        await handleRunsWatchdogJob()
      } else if (jobName === 'tasks.due_soon_scan') {
        await handleDueSoonScanJob()
      } else if (jobName === 'sessions.reminder_scan') {
        await handleSessionReminderScanJob()
      } else if (jobName === 'sessions.mark_missed') {
        await handleSessionsMarkMissedJob()
      } else if (jobName === 'suggestions.refresh') {
        await handleSuggestionsRefreshJob({ userId: payload?.userId as string | undefined })
      } else if (jobName === 'uploads.cleanup') {
        await handleUploadsCleanupJob()
      } else if (jobName === 'assistant.expire_actions') {
        await handleExpireAssistantActionsJob()
      } else if (jobName === 'data.purge') {
        await handleDataPurgeJob()
      } else {
        console.log(`[JobQueue] Dispatched ${jobName} with payload`, payload)
      }
    } catch (err) {
      console.error(`[JobQueue] Error executing job '${jobName}' (${jobId}):`, err)
    }
  })

  return jobId
}

export function schedule(jobName: string, cronExpression: string): void {
  console.log(`[JobQueue] Registered scheduled job '${jobName}' with cron: ${cronExpression}`)
}
