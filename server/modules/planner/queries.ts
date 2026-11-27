import 'server-only'
import { prisma } from '@/server/db/client'

export async function findStudyPlans(userId: string, status?: string) {
  return prisma.studyPlan.findMany({
    where: {
      userId,
      ...(status ? { status } : {}),
    },
    include: {
      course: {
        select: { id: true, name: true, color: true },
      },
      sessions: {
        orderBy: { startAt: 'asc' },
      },
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function findStudyPlanById(userId: string, planId: string) {
  return prisma.studyPlan.findFirst({
    where: {
      id: planId,
      userId,
    },
    include: {
      course: {
        select: { id: true, name: true, color: true },
      },
      sessions: {
        orderBy: { startAt: 'asc' },
      },
      artifact: {
        include: {
          reviewFlags: {
            where: { status: 'open' },
          },
        },
      },
    },
  })
}

export async function findStudySessions(userId: string, from?: Date, to?: Date) {
  return prisma.studySession.findMany({
    where: {
      userId,
      ...(from || to
        ? {
            startAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    },
    include: {
      course: {
        select: { id: true, name: true, color: true },
      },
      material: {
        select: { id: true, title: true },
      },
      quiz: {
        select: { id: true, title: true },
      },
    },
    orderBy: { startAt: 'asc' },
  })
}

export async function findStudySessionById(userId: string, sessionId: string) {
  return prisma.studySession.findFirst({
    where: {
      id: sessionId,
      userId,
    },
    include: {
      course: true,
      plan: true,
    },
  })
}

export async function getUserStudyPreferences(userId: string) {
  return prisma.studyPreference.findUnique({
    where: { userId },
  })
}

