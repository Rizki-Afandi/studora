import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/server/auth/session'
import * as service from '@/server/modules/planner/service'
import { withUser } from '@/server/http/handler'

export const DELETE = withUser(async (_req, ctx, { params }) => {
  const { id } = await params
  const result = await service.deleteStudyPlan(ctx.user.id, id as string)
  return NextResponse.json({ data: result })
})

export async function GET(
  req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireUser()
    const { id } = await props.params

    const plan = await service.getStudyPlanDetail(session.user.id, id)
    if (!plan) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Halaman atau data tidak ditemukan.' } },
        { status: 404 }
      )
    }

    return NextResponse.json({ data: plan })
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'UNAUTHENTICATED') {
      return NextResponse.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Sesi Anda berakhir. Silakan masuk kembali.' } },
        { status: 401 }
      )
    }
    return NextResponse.json(
      { error: { code: 'INTERNAL', message: 'Terjadi kesalahan di server kami.' } },
      { status: 500 }
    )
  }
}

