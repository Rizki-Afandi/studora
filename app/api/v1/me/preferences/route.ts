import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/profile/service'
import { prisma } from '@/server/db/client'
import { z } from 'zod'

const PreferencesUpdateSchema = z.object({
  active_days: z.array(z.number().int().min(1).max(7)).optional(),
  session_minutes: z.number().int().min(15).max(240).optional(),
  daily_limit_minutes: z.number().int().min(15).max(720).optional(),
  preferred_time: z.enum(['morning', 'afternoon', 'evening']).optional(),
  primary_course_id: z.string().uuid().nullable().optional(),
})

export const GET = withUser(async (req, ctx) => {
  const prefs = await prisma.studyPreference.findUnique({
    where: { userId: ctx.user.id },
    include: { primaryCourse: true },
  })
  return NextResponse.json({ data: prefs })
})

export const PATCH = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = PreferencesUpdateSchema.parse(body)
  const updated = await service.updateStudyPreferences(ctx.user.id, parsed)
  return NextResponse.json({ data: updated })
})

