import 'server-only'
import { prisma } from '@/server/db/client'

export async function findThreads(userId: string) {
  return prisma.chatThread.findMany({
    where: {
      userId,
      deletedAt: null,
    },
    include: {
      contextCourse: {
        select: { id: true, name: true, color: true },
      },
      _count: {
        select: { messages: true },
      },
    },
    orderBy: { updatedAt: 'desc' },
  })
}

export async function findThreadById(userId: string, threadId: string) {
  return prisma.chatThread.findFirst({
    where: {
      id: threadId,
      userId,
      deletedAt: null,
    },
    include: {
      contextCourse: {
        select: { id: true, name: true, color: true },
      },
      messages: {
        orderBy: { position: 'asc' },
        include: {
          attachments: true,
          actions: true,
        },
      },
    },
  })
}

export async function countActiveThreads(userId: string) {
  return prisma.chatThread.count({
    where: {
      userId,
      deletedAt: null,
      status: 'active',
    },
  })
}

export async function findNextMessagePosition(threadId: string): Promise<number> {
  const last = await prisma.chatMessage.findFirst({
    where: { threadId },
    orderBy: { position: 'desc' },
    select: { position: true },
  })
  return (last?.position || 0) + 1
}

