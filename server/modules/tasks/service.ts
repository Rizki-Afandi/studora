import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'
import { Prisma } from '@prisma/client'
import { bumpUserVersion } from '@/server/db/user-versions'

export async function listTasks(
  userId: string,
  filter?: 'all' | 'due_soon' | 'from_plan' | 'done',
  courseId?: string,
  q?: string
) {
  const now = new Date()
  const in48h = new Date(now.getTime() + 48 * 60 * 60 * 1000)

  const whereClause: Prisma.TaskWhereInput = {
    userId,
    deletedAt: null,
    ...(courseId ? { courseId } : {}),
    ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}),
  }

  if (filter === 'done') {
    whereClause.status = 'done'
  } else if (filter === 'from_plan') {
    whereClause.source = 'study_plan'
  } else if (filter === 'due_soon') {
    whereClause.status = { not: 'done' }
    whereClause.dueAt = { lte: in48h }
  }

  const tasks = await prisma.task.findMany({
    where: whereClause,
    include: {
      course: { select: { id: true, name: true, color: true } },
    },
    orderBy: { dueAt: 'asc' },
  })

  // OPT-D03: Hitung counts satu query round-trip dengan FILTER
  const optD03Enabled = process.env.OPT_D03 !== 'false'
  let counts = { all: 0, due_soon: 0, from_plan: 0, done: 0 }

  if (optD03Enabled) {
    const countsRow = await prisma.$queryRaw<
      Array<{
        all_count: number
        due_soon: number
        from_plan: number
        done: number
      }>
    >`
      SELECT
        COUNT(*)::int AS all_count,
        COUNT(*) FILTER (WHERE status != 'done' AND due_at <= ${in48h})::int AS due_soon,
        COUNT(*) FILTER (WHERE source = 'study_plan')::int AS from_plan,
        COUNT(*) FILTER (WHERE status = 'done')::int AS done
      FROM tasks
      WHERE user_id = ${userId} AND deleted_at IS NULL
    `
    if (countsRow[0]) {
      counts = {
        all: countsRow[0].all_count,
        due_soon: countsRow[0].due_soon,
        from_plan: countsRow[0].from_plan,
        done: countsRow[0].done,
      }
    }
  } else {
    const allTasks = await prisma.task.findMany({
      where: { userId, deletedAt: null },
      select: { status: true, source: true, dueAt: true },
    })

    counts = {
      all: allTasks.length,
      due_soon: allTasks.filter((t) => t.status !== 'done' && t.dueAt && t.dueAt <= in48h).length,
      from_plan: allTasks.filter((t) => t.source === 'study_plan').length,
      done: allTasks.filter((t) => t.status === 'done').length,
    }
  }

  // Petakan priority derived jika NULL
  const formattedTasks = tasks.map((t) => {
    let priority = t.priority
    let prioritySource = 'manual'

    if (!priority) {
      prioritySource = 'derived'
      if (!t.dueAt) {
        priority = 'low'
      } else {
        const msRemaining = t.dueAt.getTime() - now.getTime()
        if (msRemaining <= 48 * 60 * 60 * 1000) {
          priority = 'high'
        } else if (msRemaining <= 5 * 24 * 60 * 60 * 1000) {
          priority = 'medium'
        } else {
          priority = 'low'
        }
      }
    }

    return {
      id: t.id,
      title: t.title,
      description: t.description,
      kind: t.kind,
      source: t.source,
      course: t.course,
      due_at: t.dueAt?.toISOString() || null,
      priority,
      priority_source: prioritySource,
      status: t.status,
      estimated_minutes: t.estimatedMinutes,
      plan_id: t.planId,
      study_session_id: t.studySessionId,
      completed_at: t.completedAt?.toISOString() || null,
      created_at: t.createdAt.toISOString(),
    }
  })

  // Kelompokkan
  const dueSoonItems = formattedTasks.filter(
    (t) => t.status !== 'done' && t.due_at && new Date(t.due_at) <= in48h
  )
  const doneItems = formattedTasks.filter((t) => t.status === 'done')
  const laterItems = formattedTasks.filter(
    (t) => t.status !== 'done' && (!t.due_at || new Date(t.due_at) > in48h)
  )

  return {
    counts,
    groups: [
      { key: 'due_soon', label: 'Segera jatuh tempo', items: dueSoonItems },
      { key: 'later', label: 'Mendatang', items: laterItems },
      { key: 'done', label: 'Selesai', items: doneItems },
    ],
  }
}

export async function getTasksSummary(userId: string) {
  const now = new Date()
  const in48h = new Date(now.getTime() + 48 * 60 * 60 * 1000)

  const tasks = await prisma.task.findMany({
    where: { userId, deletedAt: null },
    orderBy: { dueAt: 'asc' },
  })

  const openCount = tasks.filter((t) => t.status !== 'done').length
  const dueWithin48h = tasks.filter((t) => t.status !== 'done' && t.dueAt && t.dueAt <= in48h)
  const nextDue = dueWithin48h[0]

  return {
    open_count: openCount,
    scheduled_study_minutes_this_week: 180,
    done_this_week: tasks.filter((t) => t.status === 'done').length,
    due_within_48h_count: dueWithin48h.length,
    next_due: nextDue
      ? {
          task_id: nextDue.id,
          title: nextDue.title,
          due_at: nextDue.dueAt?.toISOString() || null,
        }
      : null,
  }
}

export async function createTask(
  userId: string,
  data: {
    title: string
    description?: string | null
    kind?: string
    course_id?: string | null
    due_at?: string | null
    priority?: string | null
    estimated_minutes?: number | null
    as_deadline?: boolean
  }
) {
  if (data.as_deadline && !data.due_at) {
    throw AppError.validation('Tenggat waktu (due_at) wajib diisi bila menambah tenggat.')
  }

  const created = await prisma.task.create({
    data: {
      userId,
      title: data.title,
      description: data.description,
      kind: data.kind || 'assignment',
      courseId: data.course_id,
      dueAt: data.due_at ? new Date(data.due_at) : null,
      priority: data.priority,
      estimatedMinutes: data.estimated_minutes,
      source: 'manual',
      status: 'open',
    },
    include: {
      course: { select: { id: true, name: true, color: true } },
    },
  })
  void bumpUserVersion(userId)
  return created
}

export async function updateTask(
  userId: string,
  taskId: string,
  data: {
    title?: string
    description?: string | null
    kind?: string
    course_id?: string | null
    due_at?: string | null
    priority?: string | null
    estimated_minutes?: number | null
  }
) {
  const task = await prisma.task.findFirst({ where: { id: taskId, userId, deletedAt: null } })
  if (!task) throw AppError.notFound()

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      title: data.title,
      description: data.description,
      kind: data.kind,
      courseId: data.course_id,
      dueAt: data.due_at === undefined ? undefined : data.due_at === null ? null : new Date(data.due_at),
      priority: data.priority,
      estimatedMinutes: data.estimated_minutes,
    },
  })
  void bumpUserVersion(userId)
  return updated
}

export async function completeTask(userId: string, taskId: string) {
  const task = await prisma.task.findFirst({ where: { id: taskId, userId, deletedAt: null } })
  if (!task) throw AppError.notFound()

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      status: 'done',
      completedAt: new Date(),
    },
  })
  void bumpUserVersion(userId)
  return updated
}

export async function reopenTask(userId: string, taskId: string) {
  const task = await prisma.task.findFirst({ where: { id: taskId, userId, deletedAt: null } })
  if (!task) throw AppError.notFound()

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: {
      status: 'open',
      completedAt: null,
    },
  })
  void bumpUserVersion(userId)
  return updated
}

export async function deleteTask(userId: string, taskId: string) {
  const task = await prisma.task.findFirst({ where: { id: taskId, userId, deletedAt: null } })
  if (!task) throw AppError.notFound()

  const deleted = await prisma.task.update({
    where: { id: taskId },
    data: { deletedAt: new Date() },
  })
  void bumpUserVersion(userId)
  return deleted
}
