import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/agents/service'
import { z } from 'zod'

const SettingsSchema = z.object({
  enabled: z.boolean(),
})

export const PATCH = withUser(async (req, ctx, { params }) => {
  const { id } = await params
  const body = await req.json()
  const parsed = SettingsSchema.parse(body)
  const updated = await service.updateAgentSettings(ctx.user.id, id as string, parsed.enabled)
  return NextResponse.json({ data: updated })
})

