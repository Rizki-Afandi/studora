import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'
import * as queries from './queries'
import { CreateStudyPlanSchema } from './schemas'
import { z } from 'zod'

export async function listStudyPlans(userId: string, status?: string) {
  const plans = await queries.findStudyPlans(userId, status)
  return plans.map((p) => {
    const totalMinutes = p.sessions.reduce((acc, s) => acc + s.durationMinutes, 0)
    return {
      id: p.id,
      title: p.title,
      status: p.status,
      course: p.course,
      start_date: p.startDate.toISOString().slice(0, 10),
      end_date: p.endDate.toISOString().slice(0, 10),
      daily_limit_minutes: p.dailyLimitMinutes,
      sessions_count: p.sessions.length,
      total_minutes: totalMinutes,
      created_at: p.createdAt.toISOString(),
    }
  })
}

export async function deleteStudyPlan(userId: string, planId: string) {
  const plan = await prisma.studyPlan.findFirst({
    where: { id: planId, userId },
    select: { id: true, sessions: { select: { id: true } } },
  })
  if (!plan) throw AppError.notFound('Rencana belajar tidak ditemukan')

  await prisma.$transaction(async (tx) => {
    await tx.reviewFlag.deleteMany({
      where: {
        OR: [
          { targetType: 'study_plan', targetId: planId },
          { targetType: 'study_session', targetId: { in: plan.sessions.map((session) => session.id) } },
        ],
      },
    })
    await tx.studyPlan.delete({ where: { id: planId } })
  })

  return { success: true }
}

export async function getStudyPlanDetail(userId: string, planId: string) {
  const plan = await queries.findStudyPlanById(userId, planId)
  if (!plan) {
    return null
  }

  // Hitung total dan kelompokkan hari
  const totalMinutes = plan.sessions.reduce((acc, s) => acc + s.durationMinutes, 0)

  // Kelompokkan sesi berdasarkan tanggal (YYYY-MM-DD)
  const sessionsByDate: Record<string, typeof plan.sessions> = {}
  for (const session of plan.sessions) {
    const dateKey = session.startAt.toISOString().slice(0, 10)
    if (!sessionsByDate[dateKey]) {
      sessionsByDate[dateKey] = []
    }
    sessionsByDate[dateKey].push(session)
  }

  // Hitung rentang hari dari startDate sampai endDate
  const startDate = new Date(plan.startDate)
  const endDate = new Date(plan.endDate)
  const days: Array<{
    date: string
    day_index: number
    total_minutes: number
    over_limit: boolean
    sessions: Array<{
      id: string
      title: string
      notes: string | null
      kind: string
      start_at: string
      duration_minutes: number
      status: string
      as_task: boolean
      over_daily_limit: boolean
    }>
  }> = []

  const currentDate = new Date(startDate)
  let dayIndex = 1
  while (currentDate <= endDate) {
    const dateKey = currentDate.toISOString().slice(0, 10)
    const daySessions = sessionsByDate[dateKey] || []
    const dayMinutes = daySessions.reduce((acc, s) => acc + s.durationMinutes, 0)
    const isOverLimit = dayMinutes > plan.dailyLimitMinutes

    days.push({
      date: dateKey,
      day_index: dayIndex,
      total_minutes: dayMinutes,
      over_limit: isOverLimit,
      sessions: daySessions.map((s) => ({
        id: s.id,
        title: s.title,
        notes: s.notes,
        kind: s.kind,
        start_at: s.startAt.toISOString(),
        duration_minutes: s.durationMinutes,
        status: s.status,
        as_task: s.asTask,
        over_daily_limit: s.overDailyLimit,
      })),
    })

    currentDate.setDate(currentDate.getDate() + 1)
    dayIndex++
  }

  // Ambil review flags terbuka jika ada artifact yang terkait
  const flags = plan.artifact?.reviewFlags.map((f) => ({
    id: f.id,
    code: f.code,
    message: f.message,
    status: f.status,
  })) || []

  return {
    id: plan.id,
    title: plan.title,
    status: plan.status,
    course: plan.course,
    start_date: plan.startDate.toISOString().slice(0, 10),
    end_date: plan.endDate.toISOString().slice(0, 10),
    summary: {
      sessions_count: plan.sessions.length,
      total_minutes: totalMinutes,
      daily_limit_minutes: plan.dailyLimitMinutes,
    },
    days,
    flags,
  }
}

export async function createStudyPlan(
  userId: string,
  input: z.infer<typeof CreateStudyPlanSchema>
) {
  // Ambil preferensi user untuk dailyLimitMinutes default
  const prefs = await queries.getUserStudyPreferences(userId)
  const dailyLimitMinutes = input.daily_limit_minutes || prefs?.dailyLimitMinutes || 120

  return prisma.$transaction(async (tx) => {
    const plan = await tx.studyPlan.create({
      data: {
        userId,
        title: input.title,
        courseId: input.course_id,
        startDate: new Date(input.start_date),
        endDate: new Date(input.end_date),
        dailyLimitMinutes,
        status: 'draft',
      },
    })

    // Hitung total menit per hari untuk mendeteksi over_daily_limit
    const dayMinutesMap: Record<string, number> = {}
    for (const session of input.sessions) {
      const dateKey = session.start_at.slice(0, 10)
      dayMinutesMap[dateKey] = (dayMinutesMap[dateKey] || 0) + session.duration_minutes
    }

    if (input.sessions.length > 0) {
      await tx.studySession.createMany({
        data: input.sessions.map((session) => {
          const dateKey = session.start_at.slice(0, 10)
          const isOver = (dayMinutesMap[dateKey] || 0) > dailyLimitMinutes
          return {
            userId,
            planId: plan.id,
            courseId: session.course_id || input.course_id,
            materialId: session.material_id,
            quizId: session.quiz_id,
            title: session.title,
            notes: session.notes,
            kind: session.kind,
            startAt: new Date(session.start_at),
            durationMinutes: session.duration_minutes,
            status: 'proposed',
            asTask: session.as_task,
            overDailyLimit: isOver,
          }
        }),
      })
    }

    return plan
  })
}

export async function approveStudyPlan(userId: string, planId: string, force = false) {
  const plan = await queries.findStudyPlanById(userId, planId)
  if (!plan) {
    throw new Error('NOT_FOUND')
  }

  // Cek apakah ada review flag 'exceeds_daily_limit' yang berstatus 'open'
  const openFlags = plan.artifact?.reviewFlags.filter(
    (f) => f.code === 'exceeds_daily_limit' && f.status === 'open'
  ) || []

  if (openFlags.length > 0 && !force) {
    const error = new Error('REVIEW_REQUIRED')
    ;(error as unknown as { code: string; status: number }).code = 'REVIEW_REQUIRED'
    ;(error as unknown as { code: string; status: number }).status = 409
    throw error
  }

  return prisma.$transaction(async (tx) => {
    // 1. Ubah status plan ke approved
    const updatedPlan = await tx.studyPlan.update({
      where: { id: plan.id },
      data: {
        status: 'approved',
        approvedAt: new Date(),
      },
    })

    // 2. Ubah seluruh sesi yang 'proposed' menjadi 'scheduled'
    await tx.studySession.updateMany({
      where: {
        planId: plan.id,
        status: 'proposed',
      },
      data: {
        status: 'scheduled',
      },
    })

    // 3. Buat entitas tasks untuk setiap sesi yang memiliki as_task = true secara idempoten
    let tasksCreatedCount = 0
    for (const session of plan.sessions) {
      if (session.asTask) {
        const existingTask = await tx.task.findFirst({
          where: {
            studySessionId: session.id,
          },
        })

        if (!existingTask) {
          await tx.task.create({
            data: {
              userId,
              courseId: session.courseId || plan.courseId,
              planId: plan.id,
              studySessionId: session.id,
              title: session.title,
              description: session.notes,
              kind: session.kind === 'quiz' ? 'quiz' : 'revision',
              source: 'study_plan',
              dueAt: session.startAt,
              status: 'open',
              estimatedMinutes: session.durationMinutes,
            },
          })
          tasksCreatedCount++
        }
      }
    }

    return {
      plan: {
        id: updatedPlan.id,
        title: updatedPlan.title,
        status: updatedPlan.status,
        approved_at: updatedPlan.approvedAt?.toISOString(),
      },
      tasks_created: tasksCreatedCount,
      calendar_feed: {
        available: true,
      },
    }
  })
}

export async function startSession(userId: string, sessionId: string) {
  const session = await queries.findStudySessionById(userId, sessionId)
  if (!session) {
    throw new Error('NOT_FOUND')
  }

  return prisma.studySession.update({
    where: { id: sessionId },
    data: {
      status: 'in_progress',
      actualStartedAt: new Date(),
    },
  })
}

export async function completeSession(
  userId: string,
  sessionId: string,
  actualMinutes?: number
) {
  const session = await queries.findStudySessionById(userId, sessionId)
  if (!session) {
    throw new Error('NOT_FOUND')
  }

  const minutes = actualMinutes || session.durationMinutes

  return prisma.$transaction(async (tx) => {
    const updated = await tx.studySession.update({
      where: { id: sessionId },
      data: {
        status: 'completed',
        completedAt: new Date(),
      },
    })

    await tx.studyLog.create({
      data: {
        userId,
        sessionId: session.id,
        courseId: session.courseId,
        source: 'session',
        startedAt: session.actualStartedAt || session.startAt,
        minutes,
      },
    })

    return updated
  })
}

export async function skipSession(userId: string, sessionId: string) {
  const session = await queries.findStudySessionById(userId, sessionId)
  if (!session) {
    throw new Error('NOT_FOUND')
  }

  return prisma.studySession.update({
    where: { id: sessionId },
    data: {
      status: 'skipped',
    },
  })
}

interface DaySessionRecord {
  id: string
  durationMinutes: number
}

interface ReviewFlagRecord {
  id: string
  artifactId: string | null
}

async function recalculateDayLimit(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  userId: string,
  date: Date,
  dailyLimitMinutes: number,
  planId?: string | null
) {
  const startOfDay = new Date(date)
  startOfDay.setUTCHours(0, 0, 0, 0)
  const endOfDay = new Date(date)
  endOfDay.setUTCHours(23, 59, 59, 999)

  const daySessions: DaySessionRecord[] = await tx.studySession.findMany({
    where: {
      userId,
      startAt: { gte: startOfDay, lte: endOfDay },
      status: { not: 'skipped' },
    },
    select: {
      id: true,
      durationMinutes: true,
    },
  })

  const totalDayMinutes = daySessions.reduce((acc: number, s: DaySessionRecord) => acc + s.durationMinutes, 0)
  const isOver = totalDayMinutes > dailyLimitMinutes

  if (daySessions.length > 0) {
    await tx.studySession.updateMany({
      where: {
        id: { in: daySessions.map((s: DaySessionRecord) => s.id) },
      },
      data: {
        overDailyLimit: isOver,
      },
    })
  }

  if (!isOver) {
    const sessionIds = daySessions.map((s: DaySessionRecord) => s.id)
    const openFlags: ReviewFlagRecord[] = await tx.reviewFlag.findMany({
      where: {
        code: 'exceeds_daily_limit',
        status: 'open',
        OR: [
          { targetType: 'study_session', targetId: { in: sessionIds } },
          ...(planId ? [{ targetType: 'study_plan', targetId: planId }] : []),
        ],
      },
      select: {
        id: true,
        artifactId: true,
      },
    })

    if (openFlags.length > 0) {
      await tx.reviewFlag.updateMany({
        where: { id: { in: openFlags.map((f: ReviewFlagRecord) => f.id) } },
        data: {
          status: 'resolved',
          resolution: 'Durasi hari ini tidak lagi melebihi batas.',
          resolvedAt: new Date(),
        },
      })

      for (const flag of openFlags) {
        if (flag.artifactId) {
          const openCount = await tx.reviewFlag.count({
            where: { artifactId: flag.artifactId, status: 'open' },
          })
          if (openCount === 0) {
            await tx.artifact.update({
              where: { id: flag.artifactId },
              data: { status: 'ready' },
            })
          }
        }
      }
    }
  }
}

export async function createManualStudySession(
  userId: string,
  input: {
    title: string
    kind?: 'review' | 'quiz' | 'recall' | 'reading' | 'other'
    start_at: string
    duration_minutes: number
    course_id?: string
    material_id?: string
    notes?: string
  }
) {
  const prefs = await queries.getUserStudyPreferences(userId)
  const dailyLimitMinutes = prefs?.dailyLimitMinutes || 120
  const sessionDate = new Date(input.start_at)

  return prisma.$transaction(async (tx) => {
    const startOfDay = new Date(sessionDate)
    startOfDay.setUTCHours(0, 0, 0, 0)
    const endOfDay = new Date(sessionDate)
    endOfDay.setUTCHours(23, 59, 59, 999)

    const existingSessions: DaySessionRecord[] = await tx.studySession.findMany({
      where: {
        userId,
        startAt: { gte: startOfDay, lte: endOfDay },
        status: { not: 'skipped' },
      },
      select: {
        id: true,
        durationMinutes: true,
      },
    })

    const totalMinutes =
      existingSessions.reduce((acc: number, s: DaySessionRecord) => acc + s.durationMinutes, 0) +
      input.duration_minutes
    const isOver = totalMinutes > dailyLimitMinutes

    const session = await tx.studySession.create({
      data: {
        userId,
        title: input.title,
        kind: input.kind || 'review',
        startAt: sessionDate,
        durationMinutes: input.duration_minutes,
        courseId: input.course_id,
        materialId: input.material_id,
        notes: input.notes,
        status: 'scheduled',
        asTask: false,
        overDailyLimit: isOver,
      },
    })

    if (isOver) {
      if (existingSessions.length > 0) {
        await tx.studySession.updateMany({
          where: {
            id: { in: existingSessions.map((s: DaySessionRecord) => s.id) },
          },
          data: {
            overDailyLimit: true,
          },
        })
      }

      await tx.reviewFlag.create({
        data: {
          userId,
          targetType: 'study_session',
          targetId: session.id,
          code: 'exceeds_daily_limit',
          message: `Sesi melebihi batas harian ${Math.round(dailyLimitMinutes / 60)} jam Anda.`,
          status: 'open',
        },
      })
    }

    return session
  })
}

export async function updateStudySession(
  userId: string,
  sessionId: string,
  input: {
    title?: string
    notes?: string
    kind?: 'review' | 'quiz' | 'recall' | 'reading' | 'other'
    start_at?: string
    duration_minutes?: number
  }
) {
  const session = await queries.findStudySessionById(userId, sessionId)
  if (!session) {
    throw AppError.notFound('Sesi belajar tidak ditemukan')
  }

  const prefs = await queries.getUserStudyPreferences(userId)
  const dailyLimitMinutes = session.plan?.dailyLimitMinutes || prefs?.dailyLimitMinutes || 120

  const oldDate = session.startAt
  const newDate = input.start_at ? new Date(input.start_at) : oldDate

  return prisma.$transaction(async (tx) => {
    const updated = await tx.studySession.update({
      where: { id: sessionId },
      data: {
        title: input.title,
        notes: input.notes,
        kind: input.kind,
        startAt: input.start_at ? new Date(input.start_at) : undefined,
        durationMinutes: input.duration_minutes,
      },
    })

    // Keep tasks created from approved plan sessions aligned with later edits.
    await tx.task.updateMany({
      where: { studySessionId: sessionId, deletedAt: null },
      data: {
        title: input.title,
        description: input.notes,
        dueAt: newDate,
        estimatedMinutes: input.duration_minutes,
      },
    })

    await recalculateDayLimit(tx, userId, oldDate, dailyLimitMinutes, session.planId)

    if (oldDate.toISOString().slice(0, 10) !== newDate.toISOString().slice(0, 10)) {
      await recalculateDayLimit(tx, userId, newDate, dailyLimitMinutes, session.planId)
    }

    return updated
  })
}

export async function deleteStudySession(userId: string, sessionId: string) {
  const session = await queries.findStudySessionById(userId, sessionId)
  if (!session) {
    throw AppError.notFound('Sesi belajar tidak ditemukan')
  }

  const prefs = await queries.getUserStudyPreferences(userId)
  const dailyLimitMinutes = session.plan?.dailyLimitMinutes || prefs?.dailyLimitMinutes || 120
  const sessionDate = session.startAt

  return prisma.$transaction(async (tx) => {
    await tx.task.deleteMany({
      where: { studySessionId: sessionId },
    })

    await tx.reviewFlag.deleteMany({
      where: { targetType: 'study_session', targetId: sessionId },
    })

    await tx.studySession.delete({
      where: { id: sessionId },
    })

    await recalculateDayLimit(tx, userId, sessionDate, dailyLimitMinutes, session.planId)

    return { success: true }
  })
}
