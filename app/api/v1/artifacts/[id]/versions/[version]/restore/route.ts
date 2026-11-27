import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/artifacts/service'
import { AppError } from '@/server/http/errors'

export const POST = withUser(async (_req, ctx, { params }) => {
  const { id, version } = await params
  const versionNum = parseInt(version as string, 10)
  if (isNaN(versionNum)) {
    throw AppError.validation('Nomor versi tidak valid.')
  }

  const restored = await service.restoreArtifactVersion(
    ctx.user.id,
    id as string,
    versionNum
  )
  return NextResponse.json({ data: restored })
})
