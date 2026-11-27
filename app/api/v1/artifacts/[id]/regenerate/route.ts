import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/artifacts/service'
import { z } from 'zod'

const RegenerateSchema = z.object({
  instruction: z.string().optional(),
})

export const POST = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  let body = {}
  try {
    body = await req.json()
  } catch {
    // Body is optional
  }
  const parsed = RegenerateSchema.parse(body)
  const childRun = await service.regenerateArtifact(
    ctx.user.id,
    id as string,
    parsed
  )
  return NextResponse.json({ data: childRun }, { status: 202 })
})

