import 'server-only'
import { executeWorkflowRun } from '@/server/ai/orchestrator/run'

export async function handleWorkflowExecuteJob(payload: { runId: string }): Promise<void> {
  await executeWorkflowRun(payload.runId)
}

