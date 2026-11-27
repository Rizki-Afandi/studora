import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/workflows/service'
import { z } from 'zod'

const SaveResultsSchema = z.object({ force: z.boolean().optional().default(false) })

export const POST = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const { force } = SaveResultsSchema.parse(body)
  const result = await service.saveWorkflowResults(ctx.user.id, id as string, force)
  return NextResponse.json({ data: result })
})

