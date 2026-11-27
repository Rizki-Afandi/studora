import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/server/auth/session'
import * as service from '@/server/modules/planner/service'
import { CreateStudyPlanSchema } from '@/server/modules/planner/schemas'

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser()
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status') || undefined

    const plans = await service.listStudyPlans(session.user.id, status)
    return NextResponse.json({ data: plans })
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

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser()
    const body = await req.json()

    const parseResult = CreateStudyPlanSchema.safeParse(body)
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Periksa kembali isian Anda.',
            details: parseResult.error.flatten(),
          },
        },
        { status: 422 }
      )
    }

    const plan = await service.createStudyPlan(session.user.id, parseResult.data)
    return NextResponse.json({ data: plan }, { status: 201 })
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

