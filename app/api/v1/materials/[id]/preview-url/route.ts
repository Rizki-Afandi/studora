import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/materials/service'

export const GET = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  await service.getMaterialDetail(ctx.user.id, id as string)
  return NextResponse.json({
    data: {
      url: `/api/v1/materials/${id}/content`,
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    },
  })
})

