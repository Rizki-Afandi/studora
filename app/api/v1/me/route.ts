import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/profile/service'

export const GET = withUser(async (req, ctx) => {
  const data = await service.getFullUserProfile(ctx.user.id)
  return NextResponse.json({ data })
})

