import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/quizzes/service'

export const GET = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const result = await service.getAttemptSummary(ctx.user.id, id as string)
  return NextResponse.json({ data: result })
})

