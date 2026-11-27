import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/quizzes/service'
import { z } from 'zod'

const AnswerSchema = z.object({
  answer: z.unknown().refine((answer) => answer !== undefined && answer !== null, 'Jawaban wajib dipilih.'),
})

export const PUT = withUser(async (req, ctx, { params }) => {
  const { id, questionId } = await params
  const body = await req.json()
  const parsed = AnswerSchema.parse(body)

  const result = await service.submitQuestionAnswer(
    ctx.user.id,
    id as string,
    questionId as string,
    parsed.answer
  )
  return NextResponse.json({ data: result })
})

