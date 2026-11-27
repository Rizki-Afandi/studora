import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'

export async function listCourses(userId: string) {
  const courses = await prisma.course.findMany({
    where: { userId, archivedAt: null },
    include: {
      _count: {
        select: { materials: { where: { deletedAt: null } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  return courses.map((c) => ({
    id: c.id,
    name: c.name,
    code: c.code,
    color: c.color,
    material_count: c._count.materials,
    created_at: c.createdAt.toISOString(),
  }))
}

export async function createCourse(
  userId: string,
  data: { name: string; code?: string | null; color?: string }
) {
  const existing = await prisma.course.findFirst({
    where: { userId, name: data.name, archivedAt: null },
  })
  if (existing) {
    throw AppError.validation('Mata kuliah dengan nama tersebut sudah ada.')
  }

  return prisma.course.create({
    data: {
      userId,
      name: data.name,
      code: data.code,
      color: data.color || 'blue',
    },
  })
}

export async function updateCourse(
  userId: string,
  id: string,
  data: { name?: string; code?: string | null; color?: string }
) {
  const course = await prisma.course.findFirst({ where: { id, userId } })
  if (!course) throw AppError.notFound()

  return prisma.course.update({
    where: { id },
    data: {
      name: data.name,
      code: data.code,
      color: data.color,
    },
  })
}

export async function archiveCourse(userId: string, id: string) {
  const course = await prisma.course.findFirst({ where: { id, userId } })
  if (!course) throw AppError.notFound()

  return prisma.course.update({
    where: { id },
    data: { archivedAt: new Date() },
  })
}

