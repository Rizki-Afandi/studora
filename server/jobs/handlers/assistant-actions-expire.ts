import 'server-only'
import { prisma } from '@/server/db/client'

/**
 * Assistant Action Expiration Job per assistant-runbook.md §4.3:
 * - Scans assistant actions in 'awaiting_confirmation'.
 * - If expires_at <= NOW() or (expires_at IS NULL and created_at <= NOW() - 10 minutes),
 *   transitions status to 'expired' and sets resolved_at = NOW().
 */
export async function handleExpireAssistantActionsJob(): Promise<{ expiredCount: number }> {
  const now = new Date()
  const tenMinutesAgo = new Date(now.getTime() - 10 * 60 * 1000)

  const result = await prisma.assistantAction.updateMany({
    where: {
      status: 'awaiting_confirmation',
      OR: [
        { expiresAt: { lte: now } },
        { expiresAt: null, createdAt: { lte: tenMinutesAgo } },
      ],
    },
    data: {
      status: 'expired',
      resolvedAt: now,
    },
  })

  if (result.count > 0) {
    console.log(`[AssistantActionsExpire] Kedaluwarsa: ${result.count} aksi asisten yang tidak dikonfirmasi dalam batas waktu.`)
  }

  return { expiredCount: result.count }
}
