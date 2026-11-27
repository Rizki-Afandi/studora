import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import { prisma } from '@/server/db/client'

export const GET = withUser(async (req, ctx) => {
  const notifs = await prisma.notification.findMany({
    where: { userId: ctx.user.id },
    orderBy: { createdAt: 'desc' },
    take: 30,
  })

  return NextResponse.json({
    data: notifs.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      action_label: n.actionLabel,
      action_url: n.actionUrl,
      data: n.data,
      read: !!n.readAt,
      created_at: n.createdAt.toISOString(),
    })),
  })
})

