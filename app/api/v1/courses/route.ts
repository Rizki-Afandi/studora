import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/courses/service'
import { z } from 'zod'

const CreateCourseSchema = z.object({
  name: z.string().min(1, 'Nama mata kuliah tidak boleh kosong'),
  code: z.string().nullable().optional(),
  color: z.enum(['blue', 'purple', 'green', 'amber', 'red', 'gray']).optional(),
})

export const GET = withUser(async (req, ctx) => {
  const data = await service.listCourses(ctx.user.id)
  return NextResponse.json({ data })
})

export const POST = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = CreateCourseSchema.parse(body)
  const course = await service.createCourse(ctx.user.id, parsed)
  return NextResponse.json({ data: course }, { status: 201 })
})

