import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/workflows/service'

export const GET = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const run = await service.getRunDetail(ctx.user.id, id as string)
  return NextResponse.json({ data: run })
})

export const DELETE = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const deleted = await service.deleteRun(ctx.user.id, id as string)
  return NextResponse.json({ data: deleted })
})

