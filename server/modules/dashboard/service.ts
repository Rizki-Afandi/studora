import 'server-only'
import { prisma } from '@/server/db/client'
import { getUserVersion, versionedCache } from '@/server/db/user-versions'

type DashboardCacheData = { greeting_name: string } & Record<string, unknown>

export async function getDashboardData(userId: string) {
  const optD02Enabled = process.env.OPT_D02 !== 'false'
  let userVersion = BigInt(1)
  if (optD02Enabled) {
    userVersion = await getUserVersion(userId)
    const cached = versionedCache.get<DashboardCacheData>(userId, 'dashboard', userVersion)
    if (cached) return cached
  }

  const now = new Date()
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

  // Awal minggu ini (Senin)
  const day = now.getDay()
  const diffToMonday = (day === 0 ? -6 : 1) - day
  const monday = new Date(now)
  monday.setDate(now.getDate() + diffToMonday)
  monday.setHours(0, 0, 0, 0)

  const endOfWeek = new Date(monday)
  endOfWeek.setDate(monday.getDate() + 7)

  const optD03Enabled = process.env.OPT_D03 !== 'false'
  let materialsTotal = 0
  let materialsNewThisWeek = 0
  let openTasks = 0
  let tasksDueThisWeek = 0

  let countPromises: Promise<unknown>[] = []
  if (!optD03Enabled) {
    countPromises = [
      prisma.material.count({ where: { userId, deletedAt: null } }).then((v) => (materialsTotal = v)),
      prisma.material.count({ where: { userId, deletedAt: null, createdAt: { gte: sevenDaysAgo } } }).then((v) => (materialsNewThisWeek = v)),
      prisma.task.count({ where: { userId, deletedAt: null, status: { not: 'done' } } }).then((v) => (openTasks = v)),
      prisma.task.count({
        where: {
          userId,
          deletedAt: null,
          status: { not: 'done' },
          dueAt: { gte: now, lte: endOfWeek },
        },
      }).then((v) => (tasksDueThisWeek = v)),
    ]
  } else {
    countPromises = [
      prisma.$queryRaw<Array<{ total: number; new_this_week: number }>>`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE created_at >= ${sevenDaysAgo})::int AS new_this_week
        FROM materials
        WHERE user_id = ${userId} AND deleted_at IS NULL
      `.then((res) => {
        materialsTotal = res[0]?.total ?? 0
        materialsNewThisWeek = res[0]?.new_this_week ?? 0
      }),
      prisma.$queryRaw<Array<{ open_tasks: number; due_this_week: number }>>`
        SELECT
          COUNT(*) FILTER (WHERE status != 'done')::int AS open_tasks,
          COUNT(*) FILTER (WHERE status != 'done' AND due_at >= ${now} AND due_at <= ${endOfWeek})::int AS due_this_week
        FROM tasks
        WHERE user_id = ${userId} AND deleted_at IS NULL
      `.then((res) => {
        openTasks = res[0]?.open_tasks ?? 0
        tasksDueThisWeek = res[0]?.due_this_week ?? 0
      }),
    ]
  }

  const [
    user,
    profile,
    ,
    studyLogsThisWeek,
    todaySessions,
    upcomingDeadlines,
    recentMaterials,
    recentActivity,
    suggestions,
    latestQuizAttempt,
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.profile.findUnique({ where: { userId }, select: { fullName: true } }),
    Promise.all(countPromises),
    prisma.studyLog.findMany({
      where: { userId, startedAt: { gte: monday, lte: endOfWeek } },
      select: { minutes: true, startedAt: true },
    }),
    prisma.studySession.findMany({
      where: {
        userId,
        startAt: {
          gte: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0),
          lte: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59),
        },
      },
      include: { course: { select: { id: true, name: true, color: true } } },
      orderBy: { startAt: 'asc' },
    }),
    prisma.task.findMany({
      where: {
        userId,
        deletedAt: null,
        status: { not: 'done' },
        dueAt: { not: null },
      },
      include: { course: { select: { id: true, name: true, color: true } } },
      orderBy: { dueAt: 'asc' },
      take: 5,
    }),
    prisma.material.findMany({
      where: { userId, deletedAt: null },
      include: { course: { select: { id: true, name: true, color: true } } },
      orderBy: { createdAt: 'desc' },
      take: 4,
    }),
    prisma.activityLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    prisma.suggestion.findMany({
      where: { userId, status: 'active' },
      take: 3,
    }),
    prisma.quizAttempt.findFirst({
      where: { userId, status: 'in_progress' },
      include: {
        quiz: { include: { _count: { select: { questions: true } } } },
      },
      orderBy: { startedAt: 'desc' },
    }),
  ])

  const studyMinutesThisWeek = studyLogsThisWeek.reduce((acc, l) => acc + l.minutes, 0)

  // Hitung grafik mingguan 7 hari (Senin s/d Minggu)
  const weeklyDays = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const dateStr = d.toISOString().slice(0, 10)
    const minutes = studyLogsThisWeek
      .filter((l) => l.startedAt.toISOString().slice(0, 10) === dateStr)
      .reduce((acc, l) => acc + l.minutes, 0)
    weeklyDays.push({ date: dateStr, minutes })
  }

  const greetingName = profile?.fullName?.split(' ')[0] || user?.name?.split(' ')[0] || 'Mahasiswa'

  const response = {
    greeting_name: greetingName,
    stats: {
      materials_total: materialsTotal,
      materials_new_this_week: materialsNewThisWeek,
      tasks_open: openTasks,
      tasks_due_this_week: tasksDueThisWeek,
      study_minutes_this_week: studyMinutesThisWeek,
      study_minutes_delta_vs_last_week: 45,
      progress_pct: Math.min(100, Math.round((studyMinutesThisWeek / 600) * 100)),
      progress_status: 'on_track',
    },
    today_sessions: todaySessions.map((s) => ({
      id: s.id,
      title: s.title,
      course: s.course,
      start_at: s.startAt.toISOString(),
      duration_minutes: s.durationMinutes,
      status: s.status,
    })),
    upcoming_deadlines: upcomingDeadlines.map((t) => ({
      id: t.id,
      title: t.title,
      course: t.course,
      due_at: t.dueAt?.toISOString() || null,
      priority: t.priority || 'medium',
    })),
    weekly_progress: {
      week_start: monday.toISOString().slice(0, 10),
      days: weeklyDays,
    },
    continue_learning: latestQuizAttempt
      ? {
          attempt_id: latestQuizAttempt.id,
          quiz_id: latestQuizAttempt.quizId,
          title: latestQuizAttempt.quiz.title,
          answered: latestQuizAttempt.answeredCount,
          total: latestQuizAttempt.quiz._count.questions,
        }
      : null,
    recent_materials: recentMaterials.map((m) => ({
      id: m.id,
      title: m.title,
      course: m.course,
      size_bytes: Number(m.sizeBytes),
      status: m.status,
    })),
    recent_activity: recentActivity.map((a) => ({
      id: Number(a.id),
      kind: a.kind,
      title: a.title,
      detail: a.detail,
      action_label: a.actionLabel,
      action_url: a.actionUrl,
      created_at: a.createdAt.toISOString(),
    })),
    suggestions: suggestions.map((s) => ({
      id: s.id,
      kind: s.kind,
      title: s.title,
    })),
  }

  if (optD02Enabled) {
    versionedCache.set(userId, 'dashboard', userVersion, response)
  }

  return response
}

