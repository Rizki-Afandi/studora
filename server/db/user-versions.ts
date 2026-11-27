import 'server-only'
import { prisma } from '@/server/db/client'
import { Prisma } from '@prisma/client'

interface CacheEntry<T> {
  v: bigint
  data: T
  cachedAt: number
}

/**
 * OPT-D02: Cache in-memory berbasis user_versions.
 * Kunci cache = (userId, key). Nilai hanya valid jika v sama dengan versi terbaru pengguna.
 * Tidak pernah lintas-pengguna (I1 aman).
 */
class VersionedCache {
  private cache = new Map<string, CacheEntry<unknown>>()
  private maxEntries = 500

  get<T>(userId: string, key: string, currentVersion: bigint): T | undefined {
    const cacheKey = `${userId}:${key}`
    const entry = this.cache.get(cacheKey)
    if (entry && entry.v === currentVersion) {
      return entry.data as T
    }
    return undefined
  }

  set<T>(userId: string, key: string, currentVersion: bigint, data: T): void {
    const cacheKey = `${userId}:${key}`
    if (this.cache.size >= this.maxEntries) {
      const firstKey = this.cache.keys().next().value
      if (firstKey) this.cache.delete(firstKey)
    }
    this.cache.set(cacheKey, { v: currentVersion, data, cachedAt: Date.now() })
  }

  invalidate(userId: string, key?: string): void {
    if (key) {
      this.cache.delete(`${userId}:${key}`)
    } else {
      for (const k of this.cache.keys()) {
        if (k.startsWith(`${userId}:`)) this.cache.delete(k)
      }
    }
  }
}

export const versionedCache = new VersionedCache()

/**
 * Mendapatkan versi data terkini milik pengguna.
 */
export async function getUserVersion(
  userId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<bigint> {
  try {
    const rows = await client.$queryRaw<Array<{ v: bigint | number | string }>>`
      SELECT v FROM user_versions WHERE user_id = ${userId}
    `
    if (rows && rows[0]) {
      return BigInt(rows[0].v)
    }
    // Jika belum ada, inisialisasi dengan versi 1
    const initRows = await client.$queryRaw<Array<{ v: bigint | number | string }>>`
      INSERT INTO user_versions (user_id, v) VALUES (${userId}, 1)
      ON CONFLICT (user_id) DO UPDATE SET v = user_versions.v
      RETURNING v
    `
    return BigInt(initRows[0]?.v || 1)
  } catch (err) {
    console.warn('[UserVersions] Gagal membaca user_version:', err)
    return BigInt(1)
  }
}

/**
 * Menaikkan versi pengguna secara atomik di dalam transaksi yang sama dengan mutasi data.
 * Menginvaliasi cache in-memory untuk pengguna tersebut.
 */
export async function bumpUserVersion(
  userId: string,
  client: Prisma.TransactionClient | typeof prisma = prisma
): Promise<bigint> {
  versionedCache.invalidate(userId)
  try {
    const rows = await client.$queryRaw<Array<{ v: bigint | number | string }>>`
      INSERT INTO user_versions (user_id, v) VALUES (${userId}, 1)
      ON CONFLICT (user_id) DO UPDATE SET v = user_versions.v + 1, updated_at = now()
      RETURNING v
    `
    return BigInt(rows[0]?.v || 1)
  } catch (err) {
    console.warn('[UserVersions] Gagal bump user_version:', err)
    return BigInt(1)
  }
}
