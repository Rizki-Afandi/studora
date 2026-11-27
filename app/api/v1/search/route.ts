import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import { prisma } from '@/server/db/client'

export const GET = withUser(async (req, ctx) => {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const entityType = searchParams.get('entity_type') || undefined

  if (!q) {
    return NextResponse.json({ data: [] })
  }

  const results = await prisma.searchIndex.findMany({
    where: {
      userId: ctx.user.id,
      ...(entityType ? { entityType } : {}),
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { body: { contains: q, mode: 'insensitive' } },
      ],
    },
    include: {
      course: { select: { id: true, name: true, color: true } },
    },
    take: 20,
  })

  return NextResponse.json({
    data: results.map((r) => ({
      id: r.id,
      entity_type: r.entityType,
      entity_id: r.entityId,
      title: r.title,
      course: r.course,
      updated_at: r.updatedAt.toISOString(),
    })),
  })
})

