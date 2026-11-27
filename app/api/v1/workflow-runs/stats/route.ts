import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/workflows/service'

export const GET = withUser(async (req, ctx) => {
  const data = await service.getRunStats(ctx.user.id)
  return NextResponse.json({ data })
})

