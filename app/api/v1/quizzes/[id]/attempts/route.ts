import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/quizzes/service'

export const POST = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  let forceNew = false
  try {
    const body = await req.json()
    if (body?.restart === true || body?.forceNew === true) {
      forceNew = true
    }
  } catch {
    // Body bersifat opsional
  }

  const url = new URL(req.url)
  if (url.searchParams.get('restart') === 'true' || url.searchParams.get('forceNew') === 'true') {
    forceNew = true
  }

  const result = await service.startOrResumeAttempt(ctx.user.id, id as string, forceNew)
  return NextResponse.json({ data: result })
})

