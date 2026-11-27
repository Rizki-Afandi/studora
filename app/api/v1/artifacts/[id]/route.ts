import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/artifacts/service'
import { z } from 'zod'

const UpdateArtifactSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.record(z.string(), z.unknown()).optional(),
})

export const GET = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const detail = await service.getArtifactDetail(ctx.user.id, id as string)
  return NextResponse.json({ data: detail })
})

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = UpdateArtifactSchema.parse(body)
  const updated = await service.updateArtifact(ctx.user.id, id as string, parsed)
  return NextResponse.json({ data: updated })
})

export const DELETE = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const deleted = await service.deleteArtifact(ctx.user.id, id as string)
  return NextResponse.json({ data: deleted })
})

