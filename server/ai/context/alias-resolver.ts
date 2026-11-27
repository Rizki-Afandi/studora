import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'

export type EntityType =
  | 'task'
  | 'study_session'
  | 'study_plan'
  | 'material'
  | 'artifact'
  | 'quiz'
  | 'course'
  | 'notification'
  | 'workflow_run'
  | 'review_flag'
  | 'key_concept'

export const ENTITY_PREFIX_MAP: Record<EntityType, string> = {
  task: 'T',
  study_session: 'S',
  study_plan: 'P',
  material: 'M',
  artifact: 'A',
  quiz: 'Q',
  course: 'C',
  notification: 'N',
  workflow_run: 'R',
  review_flag: 'F',
  key_concept: 'K',
}

export const PREFIX_ENTITY_MAP: Record<string, EntityType> = Object.entries(
  ENTITY_PREFIX_MAP
).reduce(
  (acc, [entity, prefix]) => {
    acc[prefix] = entity as EntityType
    return acc
  },
  {} as Record<string, EntityType>
)

const ALIAS_REGEX = /^[TSPMACQNRFK]\d+$/

/**
 * Mendapatkan atau membuat alias pendek baru (T1, S2, M3, dst.) untuk suatu entitas dalam suatu thread.
 * Scoped strictly to (threadId, userId) sesuai Invarian I1 (Isolasi Tenant).
 */
export async function getOrCreateAlias(
  threadId: string,
  userId: string,
  entityType: EntityType,
  entityId: string
): Promise<string> {
  // Cek apakah alias sudah ada untuk entitas ini di thread tersebut
  const existing = await prisma.chatThreadRef.findUnique({
    where: {
      threadId_entityType_entityId: {
        threadId,
        entityType,
        entityId,
      },
    },
  })

  if (existing) {
    // Perbarui lastSeenAt
    void prisma.chatThreadRef.update({
      where: {
        threadId_alias: {
          threadId,
          alias: existing.alias,
        },
      },
      data: { lastSeenAt: new Date() },
    }).catch(() => {})
    return existing.alias
  }

  const prefix = ENTITY_PREFIX_MAP[entityType] || 'E'

  // Hitung jumlah referensi dengan prefix yang sama di thread ini untuk menentukan counter berikutnya
  const existingRefs = await prisma.chatThreadRef.findMany({
    where: {
      threadId,
      alias: { startsWith: prefix },
    },
    select: { alias: true },
  })

  let maxNum = 0
  for (const r of existingRefs) {
    const numPart = parseInt(r.alias.slice(prefix.length), 10)
    if (!isNaN(numPart) && numPart > maxNum) {
      maxNum = numPart
    }
  }

  const nextNum = maxNum + 1
  const newAlias = `${prefix}${nextNum}`

  try {
    const created = await prisma.chatThreadRef.create({
      data: {
        threadId,
        userId,
        alias: newAlias,
        entityType,
        entityId,
        lastSeenAt: new Date(),
      },
    })
    return created.alias
  } catch (err) {
    // Tangani kemungkinan race condition
    const retry = await prisma.chatThreadRef.findUnique({
      where: {
        threadId_entityType_entityId: {
          threadId,
          entityType,
          entityId,
        },
      },
    })
    if (retry) return retry.alias
    throw err
  }
}

/**
 * Mendaftarkan banyak entitas sekaligus dalam satu batch dan mengembalikan peta Map<entityId, alias>.
 */
export async function batchGetOrCreateAliases(
  threadId: string,
  userId: string,
  items: Array<{ entityType: EntityType; entityId: string }>
): Promise<Map<string, string>> {
  const result = new Map<string, string>()
  if (items.length === 0) return result

  // 1. Ambil yang sudah terdaftar
  const entityIds = items.map((i) => i.entityId)
  const existingRefs = await prisma.chatThreadRef.findMany({
    where: {
      threadId,
      entityId: { in: entityIds },
    },
  })

  for (const ref of existingRefs) {
    result.set(ref.entityId, ref.alias)
  }

  // 2. Untuk yang belum ada, daftarkan berurutan
  for (const item of items) {
    if (!result.has(item.entityId)) {
      const alias = await getOrCreateAlias(threadId, userId, item.entityType, item.entityId)
      result.set(item.entityId, alias)
    }
  }

  return result
}

/**
 * Menyelesaikan alias ke UUID entitas asli.
 * Memastikan alias HANYA valid jika dimiliki oleh threadId dan userId yang bersangkutan (Invarian I1).
 */
export async function resolveAliasToId(
  threadId: string,
  userId: string,
  alias: string
): Promise<{ entityType: EntityType; entityId: string } | null> {
  const ref = await prisma.chatThreadRef.findFirst({
    where: {
      threadId,
      userId,
      alias,
    },
  })

  if (!ref) return null
  return {
    entityType: ref.entityType as EntityType,
    entityId: ref.entityId,
  }
}

/**
 * Menyelesaikan input (bisa alias atau raw UUID sesuai flag OPT_T04) ke UUID nyata.
 * Jika OPT_T04 aktif, UUID mentah ditolak (RAW_UUID_REJECTED) dan hanya alias pendek yang diterima.
 */
export async function resolveIdFromAliasOrRaw(
  threadId: string,
  userId: string,
  input: string,
  expectedType?: EntityType
): Promise<string> {
  const optT04Enabled = process.env.OPT_T04 !== 'false'

  const trimmed = input.trim()

  if (ALIAS_REGEX.test(trimmed)) {
    const resolved = await resolveAliasToId(threadId, userId, trimmed)
    if (!resolved) {
      throw AppError.notFound(`Entitas referensi "${trimmed}" tidak ditemukan pada sesi percakapan Anda.`)
    }
    if (expectedType && resolved.entityType !== expectedType) {
      throw AppError.validation(`Alias "${trimmed}" merujuk ke ${resolved.entityType}, bukan ${expectedType}.`)
    }
    return resolved.entityId
  }

  // Jika input adalah UUID
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)
  if (isUuid) {
    if (optT04Enabled) {
      throw AppError.validation(
        `Penggunaan UUID mentah ("${trimmed}") tidak diizinkan. Gunakan alias pendek seperti T1, S2, atau M3.`
      )
    }
    return trimmed
  }

  throw AppError.validation(`Format pengenal entitas tidak valid: "${trimmed}". Gunakan alias pendek seperti T1.`)
}

/**
 * Membersihkan alias usang yang lebih tua dari N hari (GC harian).
 */
export async function cleanupStaleThreadRefs(olderThanDays = 30): Promise<number> {
  const threshold = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000)
  const deleted = await prisma.chatThreadRef.deleteMany({
    where: {
      lastSeenAt: { lt: threshold },
    },
  })
  return deleted.count
}
