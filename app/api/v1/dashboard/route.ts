import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/dashboard/service'
import { getUserVersion } from '@/server/db/user-versions'

/**
 * OPT-X02: API ringan dengan ETag/304 berbasis user_data_version.
 * Jika data pengguna tidak berubah, kembalikan 304 Not Modified untuk menghemat bandwidth & latensi.
 */
export const GET = withUser(async (req, ctx) => {
  const userVersion = await getUserVersion(ctx.user.id)
  const etag = `"v${userVersion}"`
  const ifNoneMatch = req.headers.get('if-none-match')

  if (ifNoneMatch && ifNoneMatch === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        'Cache-Control': 'private, no-cache',
      },
    })
  }

  const data = await service.getDashboardData(ctx.user.id)
  return NextResponse.json(
    { data },
    {
      headers: {
        ETag: etag,
        'Cache-Control': 'private, no-cache',
      },
    }
  )
})
