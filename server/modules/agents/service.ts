import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'

export async function listAgents(userId: string) {
  const agents = await prisma.agent.findMany({
    orderBy: { sortOrder: 'asc' },
    include: {
      userSettings: { where: { userId } },
    },
  })

  // Hitung run_count & last_run_at per agen untuk user ini
  const userSteps = await prisma.workflowStep.findMany({
    where: {
      run: { userId },
      status: 'succeeded',
    },
    select: {
      agentId: true,
      finishedAt: true,
    },
    orderBy: { finishedAt: 'desc' },
  })

  const statsMap: Record<string, { count: number; last_run_at: string | null }> = {}
  for (const s of userSteps) {
    if (!statsMap[s.agentId]) {
      statsMap[s.agentId] = { count: 0, last_run_at: s.finishedAt?.toISOString() || null }
    }
    statsMap[s.agentId].count++
  }

  return agents.map((a) => {
    const userSetting = a.userSettings[0]
    const enabled = a.isRequired ? true : userSetting ? userSetting.enabled : true
    const stats = statsMap[a.id] || { count: 0, last_run_at: null }

    return {
      id: a.id,
      name: a.name,
      description: a.description,
      badge: a.isRequired ? 'Wajib' : null,
      enabled,
      run_count: stats.count,
      last_run_at: stats.last_run_at,
    }
  })
}

export async function getAgentDetail(userId: string, agentId: string) {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    include: { userSettings: { where: { userId } } },
  })
  if (!agent) throw AppError.notFound()

  const enabled = agent.isRequired ? true : agent.userSettings[0] ? agent.userSettings[0].enabled : true

  return {
    id: agent.id,
    name: agent.name,
    description: agent.description,
    accepts: agent.accepts,
    hands_over: agent.handsOver,
    can_access: agent.canAccess,
    before_run: agent.beforeRun,
    is_required: agent.isRequired,
    status: enabled ? 'active' : 'disabled',
    enabled,
  }
}

export async function updateAgentSettings(userId: string, agentId: string, enabled: boolean) {
  const agent = await prisma.agent.findUnique({ where: { id: agentId } })
  if (!agent) throw AppError.notFound()

  if (agent.isRequired && !enabled) {
    throw new AppError('AGENT_REQUIRED', 409, 'Agen ini wajib dan tidak bisa dinonaktifkan.')
  }

  return prisma.userAgentSetting.upsert({
    where: {
      userId_agentId: { userId, agentId },
    },
    update: { enabled },
    create: { userId, agentId, enabled },
  })
}

export async function listAgentExecutions(userId: string, agentId: string) {
  const steps = await prisma.workflowStep.findMany({
    where: {
      agentId,
      run: { userId },
    },
    include: {
      run: { select: { id: true, title: true } },
    },
    orderBy: { finishedAt: 'desc' },
    take: 50,
  })

  return steps.map((s) => ({
    step_id: s.id,
    run_id: s.run.id,
    run_title: s.run.title,
    status: s.status,
    started_at: s.startedAt?.toISOString() || null,
    finished_at: s.finishedAt?.toISOString() || null,
    duration_seconds:
      s.startedAt && s.finishedAt
        ? Math.round((s.finishedAt.getTime() - s.startedAt.getTime()) / 1000)
        : null,
    error_code: s.errorCode,
  }))
}

