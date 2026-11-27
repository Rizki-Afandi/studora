import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/materials/service'

export const GET = withUser(async (req, ctx) => {
  const { searchParams } = new URL(req.url)
  const courseId = searchParams.get('course_id') || undefined
  const status = searchParams.get('status') || undefined
  const q = searchParams.get('q') || undefined

  const materials = await service.listMaterials(ctx.user.id, { courseId, status, q })
  return NextResponse.json({
    data: materials,
    meta: { total: materials.length },
  })
})

