import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/assistant/service'
import { CreateThreadSchema } from '@/server/modules/assistant/schemas'

export const GET = withUser(async (_req, ctx) => {
  const threads = await service.listThreads(ctx.user.id)
  return NextResponse.json({ data: threads })
})

export const POST = withUser(async (req, ctx) => {
  let body = {}
  try {
    body = await req.json()
  } catch {
    // Body is optional for thread creation
  }
  const parsed = CreateThreadSchema.parse(body)
  const thread = await service.createThread(ctx.user.id, parsed)
  return NextResponse.json({ data: thread }, { status: 201 })
})

