import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/agents/service'

export const GET = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const executions = await service.listAgentExecutions(ctx.user.id, id as string)
  return NextResponse.json({ data: executions })
})

