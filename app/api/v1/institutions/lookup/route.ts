import { NextRequest, NextResponse } from 'next/server'
import { publicHandler } from '@/server/http/handler'
import { prisma } from '@/server/db/client'

export const GET = publicHandler(async (req: NextRequest) => {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const email = searchParams.get('email') || ''

  let domain = ''
  if (email && email.includes('@')) {
    domain = email.split('@')[1].toLowerCase()
  }

  const institutions = await prisma.institution.findMany({
    where: {
      isActive: true,
      OR: [
        q ? { name: { contains: q, mode: 'insensitive' } } : {},
        domain ? { emailDomains: { has: domain } } : {},
      ],
    },
    take: 10,
    orderBy: { name: 'asc' },
  })

  return NextResponse.json({
    data: institutions.map((inst) => ({
      id: inst.id,
      name: inst.name,
      sso_available: !!inst.ssoProviderId,
    })),
  })
})

