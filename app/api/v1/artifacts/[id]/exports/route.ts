import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/artifacts/service'
import { z } from 'zod'

const ExportSchema = z.object({
  format: z.enum(['markdown', 'pdf', 'docx', 'csv']),
})

export const POST = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = ExportSchema.parse(body)
  const result = await service.createExport(ctx.user.id, id as string, parsed.format)
  return NextResponse.json({ data: result }, { status: 202 })
})

