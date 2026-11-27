import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/profile/service'
import { prisma } from '@/server/db/client'
import { z } from 'zod'

const NotificationPreferencesSchema = z.object({
  workflow_done: z.boolean().optional(),
  review_needed: z.boolean().optional(),
  task_due: z.boolean().optional(),
  study_reminder: z.boolean().optional(),
  email_enabled: z.boolean().optional(),
})

export const GET = withUser(async (req, ctx) => {
  const notif = await prisma.notificationPreference.findUnique({
    where: { userId: ctx.user.id },
  })
  return NextResponse.json({ data: notif })
})

export const PATCH = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = NotificationPreferencesSchema.parse(body)
  const updated = await service.updateNotificationPreferences(ctx.user.id, parsed)
  return NextResponse.json({ data: updated })
})

