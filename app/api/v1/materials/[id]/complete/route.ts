import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/materials/service'

export const POST = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const result = await service.completeMaterialUpload(ctx.user.id, id as string)
  return NextResponse.json({ data: result }, { status: 202 })
})

