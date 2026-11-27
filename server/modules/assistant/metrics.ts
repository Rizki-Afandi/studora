import 'server-only'
import { prisma } from '@/server/db/client'

export interface AssistantMetricsSummary {
  threads: {
    total: number
    activeToday: number
  }
  messages: {
    total: number
    userMessages: number
    assistantMessages: number
    systemEvents: number
  }
  guardEvents: {
    total: number
    inScope: number
    outOfScope: number
    clarify: number
    jailbreaksBlocked: number
  }
  actions: {
    total: number
    executed: number
    awaitingConfirmation: number
    rejected: number
    expired: number
    undone: number
  }
  feedback: {
    total: number
    thumbsUp: number
    thumbsDown: number
    satisfactionRate: number // percentage 0-100
  }
  limits: {
    dailyTurnLimit: number
    averageDailyTurnsUsed: number
  }
}

export async function getAssistantMetrics(userId?: string): Promise<AssistantMetricsSummary> {
  const whereUser = userId ? { userId } : {}
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)

  // 1. Thread Metrics
  const totalThreads = await prisma.chatThread.count({ where: whereUser })
  const activeTodayThreads = await prisma.chatThread.count({
    where: {
      ...whereUser,
      updatedAt: { gte: todayStart },
    },
  })

  // 2. Message Metrics
  const totalMessages = await prisma.chatMessage.count({ where: whereUser })
  const userMessages = await prisma.chatMessage.count({
    where: { ...whereUser, role: 'user' },
  })
  const assistantMessages = await prisma.chatMessage.count({
    where: { ...whereUser, role: 'assistant' },
  })
  const systemEvents = await prisma.chatMessage.count({
    where: { ...whereUser, role: 'system' },
  })

  // 3. Guard Events Metrics
  const guardEventsTotal = await prisma.assistantGuardEvent.count({ where: whereUser })
  const inScopeCount = await prisma.assistantGuardEvent.count({
    where: { ...whereUser, decision: 'in_scope' },
  })
  const outOfScopeCount = await prisma.assistantGuardEvent.count({
    where: { ...whereUser, decision: 'out_of_scope' },
  })
  const clarifyCount = await prisma.assistantGuardEvent.count({
    where: { ...whereUser, decision: 'clarify' },
  })
  const jailbreakCount = await prisma.assistantGuardEvent.count({
    where: {
      ...whereUser,
      decision: 'out_of_scope',
      reason: { contains: 'jailbreak' },
    },
  })

  // 4. Action Gateway Metrics
  const totalActions = await prisma.assistantAction.count({ where: whereUser })
  const executedActions = await prisma.assistantAction.count({
    where: { ...whereUser, status: 'executed' },
  })
  const awaitingActions = await prisma.assistantAction.count({
    where: { ...whereUser, status: 'awaiting_confirmation' },
  })
  const rejectedActions = await prisma.assistantAction.count({
    where: { ...whereUser, status: 'rejected' },
  })
  const expiredActions = await prisma.assistantAction.count({
    where: { ...whereUser, status: 'expired' },
  })
  const undoneActions = await prisma.assistantAction.count({
    where: { ...whereUser, status: 'undone' },
  })

  // 5. User Feedback Metrics (dihitung dari ChatMessage.parts type='feedback')
  const messagesWithParts = await prisma.chatMessage.findMany({
    where: {
      ...whereUser,
      role: 'assistant',
    },
    select: { parts: true },
  })

  let thumbsUp = 0
  let thumbsDown = 0

  for (const m of messagesWithParts) {
    if (Array.isArray(m.parts)) {
      for (const p of m.parts as Array<Record<string, unknown>>) {
        if (p.type === 'feedback') {
          if (p.rating === 'thumbs_up') thumbsUp++
          if (p.rating === 'thumbs_down') thumbsDown++
        }
      }
    }
  }

  const feedbackTotal = thumbsUp + thumbsDown
  const satisfactionRate = feedbackTotal > 0 ? Math.round((thumbsUp / feedbackTotal) * 100) : 100

  return {
    threads: {
      total: totalThreads,
      activeToday: activeTodayThreads,
    },
    messages: {
      total: totalMessages,
      userMessages,
      assistantMessages,
      systemEvents,
    },
    guardEvents: {
      total: guardEventsTotal,
      inScope: inScopeCount,
      outOfScope: outOfScopeCount,
      clarify: clarifyCount,
      jailbreaksBlocked: jailbreakCount,
    },
    actions: {
      total: totalActions,
      executed: executedActions,
      awaitingConfirmation: awaitingActions,
      rejected: rejectedActions,
      expired: expiredActions,
      undone: undoneActions,
    },
    feedback: {
      total: feedbackTotal,
      thumbsUp,
      thumbsDown,
      satisfactionRate,
    },
    limits: {
      dailyTurnLimit: 50,
      averageDailyTurnsUsed: Math.min(50, userMessages),
    },
  }
}

