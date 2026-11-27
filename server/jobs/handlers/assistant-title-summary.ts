import 'server-only'
import { generateThreadTitleAndSummary } from '@/server/modules/assistant/service'

export async function handleAssistantTitleSummaryJob(payload: { threadId: string }): Promise<void> {
  if (!payload.threadId) return
  await generateThreadTitleAndSummary(payload.threadId)
}

