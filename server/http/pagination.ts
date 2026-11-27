import 'server-only'

export interface DecodedCursor {
  createdAt: Date
  id: string
}

export function encodeCursor(createdAt: Date, id: string): string {
  const payload = `${createdAt.toISOString()}|${id}`
  return Buffer.from(payload, 'utf8').toString('base64url')
}

export function decodeCursor(cursor?: string | null): DecodedCursor | null {
  if (!cursor) return null
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8')
    const [isoDate, id] = raw.split('|')
    if (!isoDate || !id) return null
    const createdAt = new Date(isoDate)
    if (isNaN(createdAt.getTime())) return null
    return { createdAt, id }
  } catch {
    return null
  }
}

export function getPaginationMeta<T extends { createdAt: Date; id: string }>(
  items: T[],
  limit: number
): { data: T[]; nextCursor: string | null } {
  const hasMore = items.length > limit
  const data = hasMore ? items.slice(0, limit) : items
  const lastItem = data[data.length - 1]
  const nextCursor = hasMore && lastItem ? encodeCursor(lastItem.createdAt, lastItem.id) : null

  return { data, nextCursor }
}

