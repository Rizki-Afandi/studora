import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/profile/service'
import { prisma } from '@/server/db/client'
import { z } from 'zod'

const SettingsUpdateSchema = z.object({
  require_approval: z.boolean().optional(),
  use_only_my_materials: z.boolean().optional(),
  show_agent_log: z.boolean().optional(),
  default_output_note: z.string().nullable().optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
  keep_history: z.boolean().optional(),
  share_anonymous_usage: z.boolean().optional(),
  assistant_enabled: z.boolean().optional(),
  assistant_confirm_all: z.boolean().optional(),
  assistant_ui_control: z.boolean().optional(),
})

export const GET = withUser(async (req, ctx) => {
  const settings = await prisma.userSetting.findUnique({
    where: { userId: ctx.user.id },
  })
  return NextResponse.json({ data: settings })
})

export const PATCH = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = SettingsUpdateSchema.parse(body)
  const updated = await service.updateUserSettings(ctx.user.id, parsed)
  return NextResponse.json({ data: updated })
})

