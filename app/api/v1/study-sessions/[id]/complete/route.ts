import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/server/auth/session'
import * as service from '@/server/modules/planner/service'
import { CompleteSessionSchema } from '@/server/modules/planner/schemas'

export async function POST(
  req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireUser()
    const { id } = await props.params

    let body = {}
    try {
      body = await req.json()
    } catch {
      // Body opsional
    }

    const parseResult = CompleteSessionSchema.safeParse(body)
    const actualMinutes = parseResult.success ? parseResult.data.actual_minutes : undefined

    const updated = await service.completeSession(session.user.id, id, actualMinutes)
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

