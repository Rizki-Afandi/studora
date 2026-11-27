import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/workflows/service'
import { z } from 'zod'

const ReplanSchema = z.object({
  note: z.string().optional(),
})

export const POST = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  let note: string | undefined
  try {
    const body = await req.json()
    const parsed = ReplanSchema.parse(body)
    note = parsed.note
  } catch {
    // Note is optional
  }
  const result = await service.replanWorkflowRun(ctx.user.id, id as string, note)
  return NextResponse.json({ data: result }, { status: 202 })
})

