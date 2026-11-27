import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/profile/service'
import { z } from 'zod'

const ProfileUpdateSchema = z.object({
  full_name: z.string().min(1).optional(),
  institution_id: z.string().uuid().nullable().optional(),
  institution_name: z.string().nullable().optional(),
  major: z.string().nullable().optional(),
  study_year: z.number().int().min(1).max(10).nullable().optional(),
  goals: z.array(z.string()).optional(),
  language: z.enum(['id', 'en']).optional(),
  timezone: z.string().optional(),
})

export const PATCH = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = ProfileUpdateSchema.parse(body)
  const updated = await service.updateProfile(ctx.user.id, parsed)
  return NextResponse.json({ data: updated })
})

