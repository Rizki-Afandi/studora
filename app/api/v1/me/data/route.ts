import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import { AppError } from '@/server/http/errors'
import * as service from '@/server/modules/profile/service'
import { z } from 'zod'

const DeleteDataSchema = z.object({
  confirm: z.string(),
  scope: z.enum(['content', 'account']),
})

export const DELETE = withUser(async (req, ctx) => {
  const body = await req.json()
  const parsed = DeleteDataSchema.parse(body)

  if (parsed.confirm !== 'HAPUS') {
    throw new AppError('CONFIRMATION_REQUIRED', 400, 'Ketik HAPUS untuk mengonfirmasi.')
  }

  const result = await service.purgeUserData(ctx.user.id, parsed.scope)
  return NextResponse.json({ data: result }, { status: 202 })
})

