import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import { prisma } from '@/server/db/client'

export const POST = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  await prisma.notification.updateMany({
    where: { id: id as string, userId: ctx.user.id },
    data: { readAt: new Date() },
  })
  return NextResponse.json({ data: { success: true } })
})

