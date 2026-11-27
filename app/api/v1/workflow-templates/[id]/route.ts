import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/workflows/service'

export const DELETE = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const deleted = await service.deleteTemplate(ctx.user.id, id as string)
  return NextResponse.json({ data: deleted })
})

