import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/tasks/service'
import { z } from 'zod'

const CreateTaskSchema = z.object({
  title: z.string().min(1, 'Judul tugas tidak boleh kosong'),
  description: z.string().nullable().optional(),
  kind: z.enum(['assignment', 'quiz', 'exam', 'project', 'revision', 'other']).optional(),
  course_id: z.string().uuid().nullable().optional(),
  due_at: z.string().datetime().nullable().optional(),
  priority: z.enum(['high', 'medium', 'low']).nullable().optional(),
  estimated_minutes: z.number().int().positive().nullable().optional(),
  as_deadline: z.boolean().optional(),
})

export const GET = withUser(async (req, ctx) => {
  const { searchParams } = new URL(req.url)
  const filter = searchParams.get('filter') as 'all' | 'due_soon' | 'from_plan' | 'done' | undefined
  const courseId = searchParams.get('course_id') || undefined
  const q = searchParams.get('q') || undefined

  const data = await service.listTasks(ctx.user.id, filter, courseId, q)
  return NextResponse.json({ data })
})

export const POST = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = CreateTaskSchema.parse(body)
  const task = await service.createTask(ctx.user.id, parsed)
  return NextResponse.json({ data: task }, { status: 201 })
})

