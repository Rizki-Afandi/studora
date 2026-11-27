import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/workflows/service'
import { z } from 'zod'

const CreateTemplateSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  goal_text: z.string().min(1),
  output_types: z.array(z.string()).min(1),
})

export const GET = withUser(async (req, ctx) => {
  const data = await service.listTemplates(ctx.user.id)
  return NextResponse.json({ data })
})

export const POST = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = CreateTemplateSchema.parse(body)
  const template = await service.createTemplate(ctx.user.id, parsed)
  return NextResponse.json({ data: template }, { status: 201 })
})

