import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/materials/service'

export const GET = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const file = await service.getMaterialContent(ctx.user.id, id as string)
  const disposition = req.nextUrl.searchParams.get('download') === '1' ? 'attachment' : 'inline'
  return new NextResponse(new Uint8Array(file.content), {
    headers: {
      'Content-Type': file.mimeType,
      'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
})
