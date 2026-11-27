import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/courses/service'
import { z } from 'zod'

const UpdateCourseSchema = z.object({
  name: z.string().min(1).optional(),
  code: z.string().nullable().optional(),
  color: z.enum(['blue', 'purple', 'green', 'amber', 'red', 'gray']).optional(),
})

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = UpdateCourseSchema.parse(body)
  const updated = await service.updateCourse(ctx.user.id, id as string, parsed)
  return NextResponse.json({ data: updated })
})

export const DELETE = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const archived = await service.archiveCourse(ctx.user.id, id as string)
  return NextResponse.json({ data: archived })
})

