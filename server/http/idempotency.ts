import 'server-only'
import crypto from 'node:crypto'
import { prisma } from '@/server/db/client'
import { Prisma } from '@prisma/client'

export function computeRequestHash(body: unknown): string {
  const serialized = typeof body === 'string' ? body : JSON.stringify(body ?? {})
  return crypto.createHash('sha256').update(serialized).digest('hex')
}

export async function checkIdempotency(
  userId: string,
  key: string,
  route: string
): Promise<{ status: number; body: unknown } | null> {
  const record = await prisma.idempotencyKey.findUnique({
    where: {
      userId_key_route: {
        userId,
        key,
        route,
      },
    },
  })

  if (!record) return null

  // If expired, return null to re-execute
  if (record.expiresAt && record.expiresAt <= new Date()) {
    return null
  }

  if (record.responseStatus && record.responseBody !== null) {
    return {
      status: record.responseStatus,
      body: record.responseBody,
    }
  }

  return null
}

export async function saveIdempotencyResponse(
  userId: string,
  key: string,
  route: string,
  requestHash: string,
  responseStatus: number,
  responseBody: unknown
): Promise<void> {
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

  await prisma.idempotencyKey.upsert({
    where: {
      userId_key_route: {
        userId,
        key,
        route,
      },
    },
    update: {
      requestHash,
      responseStatus,
      responseBody: responseBody as Prisma.InputJsonValue,
      expiresAt,
    },
    create: {
      userId,
      key,
      route,
      requestHash,
      responseStatus,
      responseBody: responseBody as Prisma.InputJsonValue,
      expiresAt,
    },
  })
}
