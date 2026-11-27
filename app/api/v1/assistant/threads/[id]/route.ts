import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/assistant/service'
import { UpdateThreadSchema } from '@/server/modules/assistant/schemas'

export const GET = withUser(async (_req, ctx, { params }) => {
  const { id } = await params
  const thread = await service.getThreadDetail(ctx.user.id, id as string)
  return NextResponse.json({ data: thread })
})

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = UpdateThreadSchema.parse(body)
  const updated = await service.updateThread(ctx.user.id, id as string, parsed)
  return NextResponse.json({ data: updated })
})

export const DELETE = withUser(async (_req, ctx, { params }) => {
  const { id } = await params
  await service.deleteThread(ctx.user.id, id as string)
  return NextResponse.json({ data: { success: true } })
})

