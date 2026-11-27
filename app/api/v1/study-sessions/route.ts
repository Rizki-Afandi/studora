import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as queries from '@/server/modules/planner/queries'
import * as service from '@/server/modules/planner/service'
import { CreateManualStudySessionSchema } from '@/server/modules/planner/schemas'

export const GET = withUser(async (req, ctx) => {
  const { searchParams } = new URL(req.url)
  const fromStr = searchParams.get('from')
  const toStr = searchParams.get('to')

  const from = fromStr ? new Date(fromStr) : undefined
  const to = toStr ? new Date(toStr) : undefined

  const sessions = await queries.findStudySessions(ctx.user.id, from, to)
  return NextResponse.json({ data: sessions })
})

export const POST = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = CreateManualStudySessionSchema.parse(body)
  const session = await service.createManualStudySession(ctx.user.id, parsed)
  return NextResponse.json({ data: session }, { status: 201 })
})
