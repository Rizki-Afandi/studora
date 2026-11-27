import { NextRequest, NextResponse } from 'next/server'
import { publicHandler } from '@/server/http/handler'
import { prisma } from '@/server/db/client'
import crypto from 'node:crypto'

export const GET = publicHandler(async (req: NextRequest) => {
  const { searchParams } = new URL(req.url)
  const token = searchParams.get('token')

  if (!token) {
    return new NextResponse('Unauthorized: Token required', { status: 401 })
  }

  const hash = crypto.createHash('sha256').update(token).digest('hex')
  const userSetting = await prisma.userSetting.findFirst({
    where: { calendarFeedTokenHash: hash },
  })

  if (!userSetting) {
    return new NextResponse('Unauthorized: Invalid feed token', { status: 401 })
  }

  const userId = userSetting.userId
  const now = new Date()
  const past30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const next90Days = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000)

  const [sessions, tasks] = await Promise.all([
    prisma.studySession.findMany({
      where: {
        userId,
        status: { in: ['scheduled', 'in_progress', 'completed'] },
        startAt: { gte: past30Days, lte: next90Days },
      },
    }),
    prisma.task.findMany({
      where: {
        userId,
        deletedAt: null,
        dueAt: { gte: past30Days, lte: next90Days },
      },
    }),
  ])

  const formatICSDate = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AI Study Partner//NONSGML v1.0//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:AI Study Partner - Jadwal Belajar',
  ]

  for (const s of sessions) {
    const end = new Date(s.startAt.getTime() + s.durationMinutes * 60 * 1000)
    ics.push(
      'BEGIN:VEVENT',
      `UID:${s.id}@aistudypartner`,
      `DTSTAMP:${formatICSDate(now)}`,
      `DTSTART:${formatICSDate(s.startAt)}`,
      `DTEND:${formatICSDate(end)}`,
      `SUMMARY:${s.title}`,
      `DESCRIPTION:${s.notes || 'Sesi belajar AI Study Partner'}`,
      `STATUS:${s.status === 'completed' ? 'CONFIRMED' : 'TENTATIVE'}`,
      'END:VEVENT'
    )
  }

  for (const t of tasks) {
    if (t.dueAt) {
      ics.push(
        'BEGIN:VTODO',
        `UID:${t.id}@aistudypartner`,
        `DTSTAMP:${formatICSDate(now)}`,
        `DUE:${formatICSDate(t.dueAt)}`,
        `SUMMARY:${t.title}`,
        `DESCRIPTION:${t.description || ''}`,
        `STATUS:${t.status === 'done' ? 'COMPLETED' : 'NEEDS-ACTION'}`,
        'END:VTODO'
      )
    }
  }

  ics.push('END:VCALENDAR')

  return new Response(ics.join('\r\n'), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="calendar.ics"',
      'Cache-Control': 'no-cache',
    },
  })
})

