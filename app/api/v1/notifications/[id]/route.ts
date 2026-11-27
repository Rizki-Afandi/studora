import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'

export const DELETE = withUser(async (_req, ctx, { params }) => {
  const { id } = await params
  const result = await prisma.notification.deleteMany({
    where: { id: id as string, userId: ctx.user.id },
  })
  if (result.count === 0) throw AppError.notFound('Notifikasi tidak ditemukan')
  return NextResponse.json({ data: { success: true } })
})
