import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/profile/service'

export const POST = withUser(async (req, ctx) => {
  const result = await service.generateCalendarFeedToken(ctx.user.id)
  return NextResponse.json({ data: result })
})

export const DELETE = withUser(async (req, ctx) => {
  const result = await service.revokeCalendarFeedToken(ctx.user.id)
  return NextResponse.json({ data: result })
})

