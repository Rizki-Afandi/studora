import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import { prisma } from '@/server/db/client'

export const GET = withUser(async (req, ctx) => {
  const count = await prisma.notification.count({
    where: { userId: ctx.user.id, readAt: null },
  })
  return NextResponse.json({ data: { unread_count: count } })
})

