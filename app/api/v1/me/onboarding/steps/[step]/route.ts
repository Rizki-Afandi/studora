import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/profile/service'

export const PUT = withUser(async (req, ctx, { params }) => {
  const { step } = await params
  const stepNumber = parseInt(step as string, 10)
  const body = await req.json()

  const updated = await service.updateOnboardingStep(ctx.user.id, stepNumber, body)
  return NextResponse.json({ data: updated })
})

