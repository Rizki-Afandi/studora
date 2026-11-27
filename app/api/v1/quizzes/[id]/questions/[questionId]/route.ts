import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/quizzes/service'
import { z } from 'zod'

const UpdateQuestionSchema = z.object({
  prompt: z.string().min(1).optional(),
  options: z.any().optional(),
  correct_answer: z.any().optional(),
  explanation: z.string().optional(),
})

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id, questionId } = await params
  const body = await req.json()
  const parsed = UpdateQuestionSchema.parse(body)
  const updated = await service.updateQuestion(
    ctx.user.id,
    id as string,
    questionId as string,
    parsed
  )
  return NextResponse.json({ data: updated })
})

