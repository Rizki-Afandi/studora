import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/server/auth/session'
import * as service from '@/server/modules/planner/service'
import { ApproveStudyPlanSchema } from '@/server/modules/planner/schemas'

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
      // Body opsional jika tidak ada payload
    }

    const parseResult = ApproveStudyPlanSchema.safeParse(body)
    const force = parseResult.success ? parseResult.data.force : false

    const result = await service.approveStudyPlan(session.user.id, id, force)
    return NextResponse.json({ data: result })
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
      if (err.message === 'REVIEW_REQUIRED') {
        return NextResponse.json(
          { error: { code: 'REVIEW_REQUIRED', message: 'Masih ada item yang perlu ditinjau sebelum menyetujui.' } },
          { status: 409 }
        )
      }
    }
    return NextResponse.json(
      { error: { code: 'INTERNAL', message: 'Terjadi kesalahan di server kami.' } },
      { status: 500 }
    )
  }
}

