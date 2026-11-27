import 'server-only'
import { generateWorkflowPlan } from '@/server/ai/orchestrator/plan'

export async function handleWorkflowPlanJob(payload: { runId: string }): Promise<void> {
  await generateWorkflowPlan(payload.runId)
}

