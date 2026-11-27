import 'server-only'
import { prisma } from '@/server/db/client'

export async function handleAssistantRunCompletedJob(payload: {
  runId: string
  threadId: string
  userId: string
}): Promise<void> {
  const { runId, threadId, userId } = payload

  const run = await prisma.workflowRun.findFirst({
    where: { id: runId, userId, deletedAt: null },
    include: {
      artifacts: {
        where: { deletedAt: null },
        include: { reviewFlags: { where: { status: 'open' } } },
      },
      reviewFlags: { where: { status: 'open' } },
    },
  })

  if (!run) return

  const artifactSummaries = run.artifacts.map((a) => ({
    id: a.id,
    title: a.title,
    type: a.type,
    is_saved: a.isSaved,
  }))

  const openFlagCount = run.reviewFlags.length
  let text = `Alur kerja **${run.title}** telah selesai dijalankan.`
  if (openFlagCount > 0) {
    text += ` Terdapat ${openFlagCount} catatan tinjauan kualitas yang perlu diperiksa.`
  } else {
    text += ` Semua hasil telah siap ditinjau dan disimpan ke pustaka Anda.`
  }

  const lastMsg = await prisma.chatMessage.findFirst({
    where: { threadId },
    orderBy: { position: 'desc' },
    select: { position: true },
  })
  const position = (lastMsg?.position ?? 0) + 1

  await prisma.chatMessage.create({
    data: {
      threadId,
      userId,
      role: 'assistant',
      content: text,
      position,
      parts: [
        {
          type: 'results_card',
          run_id: run.id,
          title: run.title,
          status: run.status,
          open_review_count: openFlagCount,
          artifacts: artifactSummaries,
        },
        ...(openFlagCount > 0
          ? [
              {
                type: 'flag_card',
                run_id: run.id,
                flags: run.reviewFlags.map((f) => ({
                  id: f.id,
                  severity: f.code.startsWith('CRIT') ? 'high' : 'medium',
                  target_type: f.targetType,
                  issue: f.message,
                  suggested_fix: f.resolution || null,
                })),
              },
            ]
          : []),
      ],
    },
  })
}
