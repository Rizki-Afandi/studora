import { NextResponse } from 'next/server'
import { requireUser } from '@/server/auth/session'
import { getAssistantMetrics } from '@/server/modules/assistant/metrics'

export async function GET() {
  let session
  try {
    session = await requireUser()
  } catch {
    return NextResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Sesi Anda telah berakhir.' } },
      { status: 401 }
    )
  }

  try {
    const metrics = await getAssistantMetrics(session.user.id)
    return NextResponse.json({
      data: metrics,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil metrik asisten.'
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: msg } },
      { status: 500 }
    )
  }
}

