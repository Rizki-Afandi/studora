import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/materials/service'
import { z } from 'zod'

const UpdateMaterialSchema = z.object({
  title: z.string().min(1).optional(),
  course_id: z.string().uuid().nullable().optional(),
})

export const GET = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const material = await service.getMaterialDetail(ctx.user.id, id as string)
  return NextResponse.json({ data: material })
})

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = UpdateMaterialSchema.parse(body)
  const updated = await service.updateMaterial(ctx.user.id, id as string, parsed)
  return NextResponse.json({ data: updated })
})

export const DELETE = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const deleted = await service.deleteMaterial(ctx.user.id, id as string)
  return NextResponse.json({ data: deleted })
})

