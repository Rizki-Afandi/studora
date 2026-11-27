import { NextResponse } from 'next/server'
import { prisma } from '@/server/db/client'

export async function GET() {
  let dbStatus = 'ok'
  try {
    await prisma.$queryRaw`SELECT 1`
  } catch {
    dbStatus = 'error'
  }

  return NextResponse.json({
    status: dbStatus === 'ok' ? 'healthy' : 'degraded',
    db: dbStatus,
    queue: 'ready',
    storage: 'ready',
  })
}

