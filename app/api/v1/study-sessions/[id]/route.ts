import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/planner/service'
import { UpdateStudySessionSchema } from '@/server/modules/planner/schemas'

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = UpdateStudySessionSchema.parse(body)
  const updated = await service.updateStudySession(
    ctx.user.id,
    id as string,
    parsed
  )
  return NextResponse.json({ data: updated })
})

export const DELETE = withUser(async (_req, ctx, { params }) => {
  const { id } = await params
  await service.deleteStudySession(ctx.user.id, id as string)
  return NextResponse.json({ data: { success: true } })
})

