import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from './errors'

interface RateLimitConfig {
  maxRequests: number
  windowSeconds: number
}

// OPT-D05: Lapis 1 in-memory token bucket per proses untuk batas request tinggi
interface MemoryBucket {
  count: number
  resetAtMs: number
}
const memoryBuckets = new Map<string, MemoryBucket>()
let lastSweepMs = Date.now()

function sweepStaleBuckets(nowMs: number) {
  if (nowMs - lastSweepMs > 60_000) {
    lastSweepMs = nowMs
    for (const [k, v] of memoryBuckets.entries()) {
      if (v.resetAtMs <= nowMs) {
        memoryBuckets.delete(k)
      }
    }
  }
}

export const RATE_LIMIT_RULES: Record<string, RateLimitConfig> = {
  'materials:upload': { maxRequests: 30, windowSeconds: 3600 }, // 30/jam
  'workflows:run': { maxRequests: 10, windowSeconds: 3600 }, // 10/jam
  'search:query': { maxRequests: 60, windowSeconds: 60 }, // 60/menit
  default: { maxRequests: 300, windowSeconds: 60 }, // 300/menit
}

export async function checkRateLimit(
  identifier: string,
  actionKey: keyof typeof RATE_LIMIT_RULES | 'default' = 'default'
): Promise<void> {
  const rule = RATE_LIMIT_RULES[actionKey] || RATE_LIMIT_RULES.default
  const now = new Date()
  const key = `${actionKey}:${identifier}`

  // OPT-D05: Jalur cepat memori (0 DB queries) untuk aksi non-kritis/default
  const optD05Enabled = process.env.OPT_D05 !== 'false'
  if (optD05Enabled && (actionKey === 'default' || actionKey === 'search:query')) {
    const nowMs = now.getTime()
    sweepStaleBuckets(nowMs)
    let b = memoryBuckets.get(key)
    if (!b || b.resetAtMs <= nowMs) {
      b = { count: 1, resetAtMs: nowMs + rule.windowSeconds * 1000 }
      memoryBuckets.set(key, b)
      return
    }
    if (b.count >= rule.maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((b.resetAtMs - nowMs) / 1000))
      throw AppError.rateLimited(retryAfter)
    }
    b.count++
    return
  }

  // Lapis 2: Query database untuk aksi ketat (materials:upload, workflows:run)
  const existing = await prisma.rateLimit.findUnique({
    where: { key },
  })

  if (!existing || existing.resetAt <= now) {
    // Window expired or new key: initialize window
    const resetAt = new Date(now.getTime() + rule.windowSeconds * 1000)
    await prisma.rateLimit.upsert({
      where: { key },
      update: { count: 1, resetAt },
      create: { key, count: 1, resetAt },
    })
    return
  }

  if (existing.count >= rule.maxRequests) {
    const retryAfter = Math.max(1, Math.ceil((existing.resetAt.getTime() - now.getTime()) / 1000))
    throw AppError.rateLimited(retryAfter)
  }

  // Increment counter
  await prisma.rateLimit.update({
    where: { key },
    data: { count: { increment: 1 } },
  })
}

