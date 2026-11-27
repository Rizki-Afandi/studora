import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import { LIMITS } from '@/server/config/limits'
import * as service from '@/server/modules/materials/service'

export const PUT = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const contentLength = Number(req.headers.get('content-length') || 0)
  if (!contentLength || contentLength > LIMITS.upload.maxBytes) {
    return NextResponse.json(
      { error: { code: 'FILE_TOO_LARGE', message: 'Ukuran berkas kosong atau melebihi batas 25 MB.' } },
      { status: 413 }
    )
  }

  const buffer = Buffer.from(await req.arrayBuffer())
  const result = await service.uploadMaterialFile(
    ctx.user.id,
    id as string,
    buffer,
    req.headers.get('content-type') || ''
  )
  return NextResponse.json({ data: result })
})
