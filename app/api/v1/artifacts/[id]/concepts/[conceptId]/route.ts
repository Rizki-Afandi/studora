import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/artifacts/service'
import { z } from 'zod'

const UpdateConceptSchema = z.object({
  term: z.string().min(1).optional(),
  definition: z.string().min(1).optional(),
  example: z.string().optional(),
})

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id, conceptId } = await params
  const body = await req.json()
  const parsed = UpdateConceptSchema.parse(body)
  const updated = await service.updateConcept(
    ctx.user.id,
    id as string,
    conceptId as string,
    parsed
  )
  return NextResponse.json({ data: updated })
})

export const DELETE = withUser(async (req, ctx, { params }) => {
  const { id, conceptId } = await params
  await service.deleteConcept(ctx.user.id, id as string, conceptId as string)
  return NextResponse.json({ data: { success: true } })
})

