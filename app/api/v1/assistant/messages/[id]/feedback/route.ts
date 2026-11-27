import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { prisma } from '@/server/db/client'
import { requireUser } from '@/server/auth/session'

const FeedbackSchema = z.object({
  rating: z.enum(['thumbs_up', 'thumbs_down']),
  comment: z.string().max(500).optional(),
})

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let session
  try {
    session = await requireUser()
  } catch {
    return NextResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Sesi Anda telah berakhir.' } },
      { status: 401 }
    )
  }

  const { id } = await params
  const userId = session.user.id

  let parsed
  try {
    const body = await req.json()
    parsed = FeedbackSchema.parse(body)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Format tanggapan tidak valid.'
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: msg } },
      { status: 422 }
    )
  }

  const message = await prisma.chatMessage.findUnique({
    where: { id },
  })

  if (!message || message.userId !== userId) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'Pesan tidak ditemukan.' } },
      { status: 404 }
    )
  }

  // Simpan atau perbarui feedback di dalam parts JSON
  const currentParts = Array.isArray(message.parts)
    ? (message.parts as Array<Record<string, unknown>>)
    : []

  const filteredParts = currentParts.filter((p) => p.type !== 'feedback')
  filteredParts.push({
    type: 'feedback',
    rating: parsed.rating,
    comment: parsed.comment || null,
    created_at: new Date().toISOString(),
  })

  await prisma.chatMessage.update({
    where: { id },
    data: { parts: filteredParts as unknown as Prisma.InputJsonValue },
  })

  return NextResponse.json({
    data: {
      success: true,
      message_id: id,
      rating: parsed.rating,
      message: 'Terima kasih atas tanggapan Anda untuk asisten AI.',
    },
  })
}
