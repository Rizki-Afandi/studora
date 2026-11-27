import 'server-only'
import { prisma } from '@/server/db/client'

export async function handleDueSoonScanJob(): Promise<void> {
  const now = new Date()
  const in48h = new Date(now.getTime() + 48 * 60 * 60 * 1000)

  const tasksDue = await prisma.task.findMany({
    where: {
      status: { not: 'done' },
      dueAt: { lte: in48h, gte: now },
      deletedAt: null,
    },
    take: 50,
  })

  for (const task of tasksDue) {
    // Check if notification already exists
    const existing = await prisma.notification.findFirst({
      where: {
        userId: task.userId,
        type: 'task_due',
        actionUrl: `/tasks?taskId=${task.id}`,
      },
    })

    if (!existing) {
      await prisma.notification.create({
        data: {
          userId: task.userId,
          type: 'task_due',
          title: 'Pengingat Tenggat Waktu',
          body: `Tugas "${task.title}" akan jatuh tempo dalam kurang dari 48 jam.`,
          actionUrl: `/tasks?taskId=${task.id}`,
        },
      })
    }
  }
}

export async function handleSessionReminderScanJob(): Promise<void> {
  const now = new Date()
  const in15m = new Date(now.getTime() + 15 * 60 * 1000)

  const upcomingSessions = await prisma.studySession.findMany({
    where: {
      status: 'scheduled',
      startAt: { gte: now, lte: in15m },
    },
    take: 50,
  })

  for (const session of upcomingSessions) {
    const existing = await prisma.notification.findFirst({
      where: {
        userId: session.userId,
        type: 'study_reminder',
        actionUrl: `/study-plans?sessionId=${session.id}`,
      },
    })

    if (!existing) {
      await prisma.notification.create({
        data: {
          userId: session.userId,
          type: 'study_reminder',
          title: 'Waktunya Sesi Belajar!',
          body: `Sesi "${session.title}" akan dimulai dalam 15 menit.`,
          actionUrl: `/study-plans?sessionId=${session.id}`,
        },
      })
    }
  }
}

