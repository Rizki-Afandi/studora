import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/workflows/service'
import { z } from 'zod'

const UpdatePlanSchema = z.object({
  remove_step_ids: z.array(z.string().uuid()).optional(),
  step_order: z.array(z.string().uuid()).optional(),
  requested_outputs: z.array(z.string()).optional(),
})

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = UpdatePlanSchema.parse(body)
  const result = await service.updateRunPlan(ctx.user.id, id as string, parsed)
  return NextResponse.json({ data: result })
})

