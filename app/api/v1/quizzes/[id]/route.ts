import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/quizzes/service'

export const GET = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const { searchParams } = new URL(req.url)
  const includeAnswers = searchParams.get('include_answers') === 'true'

  const data = await service.getQuizDetail(ctx.user.id, id as string, includeAnswers)
  return NextResponse.json({ data })
})

