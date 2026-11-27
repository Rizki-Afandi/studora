import 'server-only'
import { prisma } from '@/server/db/client'

/**
 * Marks expired scheduled study sessions as 'missed' per §11:
 * - Scans study_sessions with status = 'scheduled'
 * - Condition: (start_at + duration_minutes) < NOW() - 2 hours
 * - Transitions status to 'missed'.
 */
export async function handleSessionsMarkMissedJob(): Promise<{ markedCount: number }> {
  const nowMs = Date.now()
  const twoHoursAgo = new Date(nowMs - 2 * 60 * 60 * 1000)

  // Find candidate scheduled sessions that started before 2 hours ago
  const candidates = await prisma.studySession.findMany({
    where: {
      status: 'scheduled',
      startAt: { lte: twoHoursAgo },
    },
    select: {
      id: true,
      startAt: true,
      durationMinutes: true,
    },
    take: 500,
  })

  const missedIds: string[] = []
  const twoHoursMs = 2 * 60 * 60 * 1000

  for (const session of candidates) {
    const endAtMs = session.startAt.getTime() + session.durationMinutes * 60 * 1000
    if (nowMs - endAtMs > twoHoursMs) {
      missedIds.push(session.id)
    }
  }

  if (missedIds.length > 0) {
    await prisma.studySession.updateMany({
      where: { id: { in: missedIds } },
      data: {
        status: 'missed',
        updatedAt: new Date(),
      },
    })
    console.log(`[SessionsCleanup] Ditandai ${missedIds.length} sesi belajar kedaluwarsa sebagai 'missed'.`)
  }

  return { markedCount: missedIds.length }
}
