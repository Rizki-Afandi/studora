import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/profile/service'

export const GET = withUser(async (req, ctx) => {
  const usage = await service.getUserUsage(ctx.user.id)
  return NextResponse.json({ data: usage })
})

