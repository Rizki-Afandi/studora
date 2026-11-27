import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/quizzes/service'

export const GET = withUser(async (req, ctx) => {
  const { searchParams } = new URL(req.url)
  const courseId = searchParams.get('course_id') || undefined
  const savedOnly = searchParams.get('saved') === 'true'
  const data = await service.listQuizzes(ctx.user.id, courseId, savedOnly)
  return NextResponse.json({ data })
})

