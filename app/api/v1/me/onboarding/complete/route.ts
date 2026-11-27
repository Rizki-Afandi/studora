import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/profile/service'

export const POST = withUser(async (req, ctx) => {
  const profile = await service.completeOnboarding(ctx.user.id)
  return NextResponse.json({ data: profile })
})

