import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/materials/service'

export const GET = withUser(async (req, ctx) => {
  const summary = await service.getMaterialsSummary(ctx.user.id)
  return NextResponse.json({ data: summary })
})

