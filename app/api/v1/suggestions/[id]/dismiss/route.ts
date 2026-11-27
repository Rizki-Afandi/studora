import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import { prisma } from '@/server/db/client'

export const POST = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const updated = await prisma.suggestion.updateMany({
    where: { id: id as string, userId: ctx.user.id },
    data: { status: 'dismissed' },
  })
  return NextResponse.json({ data: { success: updated.count > 0 } })
})

