import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/server/auth/session'
import * as service from '@/server/modules/planner/service'

export async function POST(
  req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireUser()
    const { id } = await props.params

    const updated = await service.startSession(session.user.id, id)
    return NextResponse.json({ data: updated })
  } catch (err: unknown) {
    if (err instanceof Error) {
      if (err.message === 'UNAUTHENTICATED') {
        return NextResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Sesi Anda berakhir. Silakan masuk kembali.' } },
          { status: 401 }
        )
      }
      if (err.message === 'NOT_FOUND') {
        return NextResponse.json(
          { error: { code: 'NOT_FOUND', message: 'Halaman atau data tidak ditemukan.' } },
          { status: 404 }
        )
      }
    }
    return NextResponse.json(
      { error: { code: 'INTERNAL', message: 'Terjadi kesalahan di server kami.' } },
      { status: 500 }
    )
  }
}

