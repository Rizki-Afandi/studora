import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/artifacts/service'

export const GET = withUser(async (req, ctx) => {
  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type') || undefined
  const courseId = searchParams.get('course_id') || undefined
  const savedOnly = searchParams.get('saved') === 'true'
  const q = searchParams.get('q') || undefined

  const artifacts = await service.listArtifacts(ctx.user.id, { type, courseId, savedOnly, q })
  return NextResponse.json({ data: artifacts })
})

