import 'server-only'
import { prisma } from '@/server/db/client'

export interface DashboardMetricsRaw {
  activeStudyPlansCount: number
  pendingTasksCount: number
  upcomingSessionsCount: number
  completedQuizzesCount: number
}

export async function getDashboardRawMetrics(userId: string): Promise<DashboardMetricsRaw> {
  const [plans, tasks, sessions, quizzes] = await Promise.all([
    prisma.studyPlan.count({ where: { userId, status: 'active' } }),
    prisma.task.count({ where: { userId, status: 'open', deletedAt: null } }),
    prisma.studySession.count({
      where: {
        userId,
        status: 'scheduled',
        startAt: { gte: new Date() },
      },
    }),
    prisma.quizAttempt.count({ where: { userId, status: 'completed' } }),
  ])

  return {
    activeStudyPlansCount: plans,
    pendingTasksCount: tasks,
    upcomingSessionsCount: sessions,
    completedQuizzesCount: quizzes,
  }
}
