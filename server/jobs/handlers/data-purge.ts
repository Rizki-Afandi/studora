import 'server-only'
import { prisma } from '@/server/db/client'

export async function handleDataPurgeJob(): Promise<void> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

  // Hard delete soft deleted materials older than 30 days
  await prisma.material.deleteMany({
    where: {
      deletedAt: { lte: thirtyDaysAgo },
    },
  })

  // Hard delete soft deleted workflow runs older than 30 days
  await prisma.workflowRun.deleteMany({
    where: {
      deletedAt: { lte: thirtyDaysAgo },
    },
  })

  // Delete expired rate limits
  await prisma.rateLimit.deleteMany({
    where: {
      resetAt: { lte: new Date() },
    },
  })

  // Delete expired idempotency keys
  await prisma.idempotencyKey.deleteMany({
    where: {
      expiresAt: { lte: new Date() },
    },
  })
}

