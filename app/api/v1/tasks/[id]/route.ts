import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/tasks/service'
import { z } from 'zod'

const UpdateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  kind: z.enum(['assignment', 'quiz', 'exam', 'project', 'revision', 'other']).optional(),
  course_id: z.string().uuid().nullable().optional(),
  due_at: z.string().datetime().nullable().optional(),
  priority: z.enum(['high', 'medium', 'low']).nullable().optional(),
  estimated_minutes: z.number().int().positive().nullable().optional(),
})

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = UpdateTaskSchema.parse(body)
  const updated = await service.updateTask(ctx.user.id, id as string, parsed)
  return NextResponse.json({ data: updated })
})

export const DELETE = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const deleted = await service.deleteTask(ctx.user.id, id as string)
  return NextResponse.json({ data: deleted })
})

