import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/workflows/service'
import { z } from 'zod'

const CreateRunSchema = z.object({
  goal_text: z.string().min(1, 'Tujuan alur kerja harus diisi'),
  material_ids: z.array(z.string().uuid()).min(1, 'Pilih minimal satu materi'),
  course_id: z.string().uuid().nullable().optional(),
  requested_outputs: z.array(z.string()).min(1, 'Pilih minimal satu jenis keluaran'),
  agent_ids: z.array(z.string()).optional(),
  custom_preferences: z.string().nullable().optional(),
  options: z.record(z.string(), z.unknown()).optional(),
  template_id: z.string().uuid().nullable().optional(),
})

export const GET = withUser(async (req, ctx) => {
  const { searchParams } = new URL(req.url)
  const filter = (searchParams.get('filter') || 'all') as 'all' | 'completed' | 'needs_review' | 'cancelled' | 'failed'
  const data = await service.listRuns(ctx.user.id, filter)
  return NextResponse.json({ data })
})

export const POST = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = CreateRunSchema.parse(body)
  const run = await service.createWorkflowRun(ctx.user.id, parsed)
  return NextResponse.json({ data: run }, { status: 202 })
})

const PurgeRunsSchema = z.object({
  confirm: z.string(),
  before: z.string().datetime().optional(),
})

export const DELETE = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = PurgeRunsSchema.parse(body)
  const result = await service.purgeRunsHistory(ctx.user.id, parsed)
  return NextResponse.json({ data: result })
})

