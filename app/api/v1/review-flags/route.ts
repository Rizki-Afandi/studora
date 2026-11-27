import { NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import { prisma } from '@/server/db/client'

export const GET = withUser(async (req, ctx) => {
  const { searchParams } = new URL(req.url)
  const runId = searchParams.get('run_id') || undefined
  const artifactId = searchParams.get('artifact_id') || undefined

  const flags = await prisma.reviewFlag.findMany({
    where: {
      userId: ctx.user.id,
      status: 'open',
      ...(runId ? { runId } : {}),
      ...(artifactId ? { artifactId } : {}),
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json({ data: flags })
})

