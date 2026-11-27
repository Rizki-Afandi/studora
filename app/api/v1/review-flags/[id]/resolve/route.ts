import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/artifacts/service'
import { z } from 'zod'

const ResolveSchema = z.object({
  action: z.enum(['accept', 'edit', 'dismiss']),
  note: z.string().optional(),
})

export const POST = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = ResolveSchema.parse(body)
  const result = await service.resolveReviewFlag(ctx.user.id, id as string, parsed)
  return NextResponse.json({ data: result })
})

