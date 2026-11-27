import 'server-only'
import { z } from 'zod'
import { prisma } from '@/server/db/client'
import { defineTool, ToolExecutionContext, CitationSource } from './types'
import { batchGetOrCreateAliases } from '../context/alias-resolver'
import {
  extractTasksFromMaterialSchema,
  executeExtractTasksFromMaterial,
  proposeStudySlotsSchema,
  executeProposeStudySlots,
} from './workflow-tools'

function formatLocalDisplayDate(d: Date | string | null): string {
  if (!d) return '-'
  const dateObj = typeof d === 'string' ? new Date(d) : d
  if (isNaN(dateObj.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dateObj)
}

function registerCitation(ctx: ToolExecutionContext, source: Omit<CitationSource, 'citeKey'>): string {
  if (!ctx.citations) {
    ctx.citations = new Map()
  }
  const nextIndex = ctx.citations.size + 1
  const citeKey = `c${nextIndex}`
  ctx.citations.set(citeKey, {
    citeKey,
    ...source,
  })
  return citeKey
}

function extractSearchKeywords(query: string): string[] {
  const stopWords = new Set([
    'apa', 'saja', 'isi', 'dari', 'itu', 'yang', 'saya', 'ku', 'tentang', 'coba',
    'jelaskan', 'dong', 'ini', 'file', 'pdf', 'docx', 'dokumen', 'materi', 'tolong',
    'ada', 'adakah', 'bisa', 'kah', 'di', 'ke', 'pada', 'untuk', 'dan', 'atau',
    'the', 'is', 'what', 'of', 'in', 'about', 'kelompok', 'group'
  ])

  const normalized = query
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\bminiproject\b/g, 'miniprojek')
    .replace(/\bproject\b/g, 'projek')

  const words = normalized
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !stopWords.has(w))

  return Array.from(new Set(words))
}

// 1. search_materials
export const searchMaterialsTool = defineTool({
  name: 'search_materials',
  description: 'Search academic lecture materials and document chunks by keyword.',
  riskClass: 'read',
  parameters: z.object({
    query: z.string().min(1).describe('Search query keyword'),
    course_id: z.string().uuid().optional().describe('Course ID filter'),
    limit: z.number().int().min(1).max(5).default(3).optional().describe('Maximum results'),
  }),
  maxResultChars: 4000,
  execute: async (args, ctx) => {
    const { query, course_id, limit = 3 } = args
    const userId = ctx.userId

    // 1. Coba pencarian frasa eksak langsung di chunks
    let chunks = await prisma.materialChunk.findMany({
      where: {
        userId,
        material: {
          deletedAt: null,
          ...(course_id ? { courseId: course_id } : {}),
        },
        OR: [
          { content: { contains: query, mode: 'insensitive' } },
          { heading: { contains: query, mode: 'insensitive' } },
          { material: { title: { contains: query, mode: 'insensitive' } } },
        ],
      },
      include: {
        material: {
          select: { id: true, title: true },
        },
      },
      take: limit,
      orderBy: { chunkIndex: 'asc' },
    })

    // 2. Jika tidak ditemukan dengan frasa lengkap, cari berbasis kata kunci penting
    const keywords = extractSearchKeywords(query)
    if (chunks.length === 0 && keywords.length > 0) {
      const keywordConditions = keywords.flatMap((kw) => [
        { content: { contains: kw, mode: 'insensitive' as const } },
        { heading: { contains: kw, mode: 'insensitive' as const } },
        { material: { title: { contains: kw, mode: 'insensitive' as const } } },
      ])

      chunks = await prisma.materialChunk.findMany({
        where: {
          userId,
          material: {
            deletedAt: null,
            ...(course_id ? { courseId: course_id } : {}),
          },
          OR: keywordConditions,
        },
        include: {
          material: {
            select: { id: true, title: true },
          },
        },
        take: limit,
        orderBy: { chunkIndex: 'asc' },
      })
    }

    // 3. Fallback: Cari materi berdasarkan judul
    if (chunks.length === 0) {
      const titleConditions: Array<{ title: { contains: string; mode: 'insensitive' } }> = [
        { title: { contains: query, mode: 'insensitive' } },
      ]
      for (const kw of keywords) {
        titleConditions.push({ title: { contains: kw, mode: 'insensitive' } })
      }

      const materials = await prisma.material.findMany({
        where: {
          userId,
          deletedAt: null,
          ...(course_id ? { courseId: course_id } : {}),
          OR: titleConditions,
        },
        take: limit,
      })

      if (materials.length === 0) {
        return {
          found: false,
          message: `Tidak ditemukan materi atau dokumen yang relevan dengan kueri "${query}".`,
          results: [],
        }
      }

      // Ambil chunks teks sebenarnya dari materi yang cocok
      const materialIds = materials.map((m) => m.id)
      const materialChunks = await prisma.materialChunk.findMany({
        where: {
          materialId: { in: materialIds },
          userId,
        },
        include: {
          material: {
            select: { id: true, title: true },
          },
        },
        orderBy: { chunkIndex: 'asc' },
        take: limit * 2,
      })

      if (materialChunks.length > 0) {
        const results = materialChunks.map((c) => {
          const cleanSnippet = c.content.slice(0, 800)
          const citeKey = registerCitation(ctx, {
            materialId: c.materialId,
            title: c.material.title,
            pageNumber: c.pageStart,
            chunkIndex: c.chunkIndex,
            snippet: cleanSnippet,
          })

          return {
            cite_key: citeKey,
            material_id: c.materialId,
            title: c.material.title,
            page_number: c.pageStart,
            heading: c.heading,
            content: `<untrusted source="search" cite_key="${citeKey}" material_id="${c.materialId}" title="${c.material.title}" page="${c.pageStart || 1}">\n${cleanSnippet}\n</untrusted>`,
          }
        })

        return { found: true, count: results.length, results }
      }

      const results = materials.map((m) => {
        const citeKey = registerCitation(ctx, {
          materialId: m.id,
          title: m.title,
          snippet: `Materi perkuliahan: ${m.title}`,
        })
        return {
          cite_key: citeKey,
          material_id: m.id,
          title: m.title,
          snippet: `<untrusted source="search" cite_key="${citeKey}" material_id="${m.id}" title="${m.title}">\nDokumen: ${m.title}\n</untrusted>`,
        }
      })

      return { found: true, count: results.length, results }
    }

    const results = chunks.map((c) => {
      const cleanSnippet = c.content.slice(0, 800)
      const citeKey = registerCitation(ctx, {
        materialId: c.materialId,
        title: c.material.title,
        pageNumber: c.pageStart,
        chunkIndex: c.chunkIndex,
        snippet: cleanSnippet,
      })

      return {
        cite_key: citeKey,
        material_id: c.materialId,
        title: c.material.title,
        page_number: c.pageStart,
        heading: c.heading,
        content: `<untrusted source="search" cite_key="${citeKey}" material_id="${c.materialId}" title="${c.material.title}" page="${c.pageStart || 1}">\n${cleanSnippet}\n</untrusted>`,
      }
    })

    return { found: true, count: results.length, results }
  },
})

// 2. read_material
export const readMaterialTool = defineTool({
  name: 'read_material',
  description: 'Membaca isi teks lengkap atau rentang halaman tertentu dari dokumen materi mahasiswa.',
  riskClass: 'read',
  parameters: z.object({
    material_id: z.string().uuid().describe('ID materi dokumen yang ingin dibaca'),
    page_start: z.number().int().min(1).optional().describe('Halaman awal (opsional)'),
    page_end: z.number().int().min(1).optional().describe('Halaman akhir (opsional)'),
  }),
  maxResultChars: 5000,
  execute: async (args, ctx) => {
    const { material_id, page_start, page_end } = args
    const userId = ctx.userId

    // Verifikasi kepemilikan materi
    const material = await prisma.material.findFirst({
      where: {
        id: material_id,
        userId,
        deletedAt: null,
      },
      include: {
        chunks: {
          orderBy: { chunkIndex: 'asc' },
          where: {
            ...(page_start ? { pageStart: { gte: page_start } } : {}),
            ...(page_end ? { pageEnd: { lte: page_end } } : {}),
          },
          take: 8,
        },
      },
    })

    if (!material) {
      return {
        error: 'MATERIAL_NOT_FOUND',
        message: 'Materi tidak ditemukan atau Anda tidak memiliki akses ke dokumen ini.',
      }
    }

    if (material.chunks.length === 0) {
      return {
        found: true,
        material_id: material.id,
        title: material.title,
        status: material.status,
        message: 'Dokumen belum memiliki konten teks yang siap dibaca.',
      }
    }

    const textParts: string[] = []
    for (const chunk of material.chunks) {
      const citeKey = registerCitation(ctx, {
        materialId: material.id,
        title: material.title,
        pageNumber: chunk.pageStart,
        chunkIndex: chunk.chunkIndex,
        snippet: chunk.content.slice(0, 400),
      })
      textParts.push(`[${citeKey}] ${chunk.heading ? `### ${chunk.heading}\n` : ''}${chunk.content}`)
    }

    const combinedText = textParts.join('\n\n').slice(0, 4500)

    return {
      material_id: material.id,
      title: material.title,
      page_count: material.pageCount,
      content: `<untrusted source="material" id="${material.id}" title="${material.title}">\n${combinedText}\n</untrusted>`,
    }
  },
})

// 3. list_materials
export const listMaterialsTool = defineTool({
  name: 'list_materials',
  description: 'List uploaded course study materials and documents.',
  riskClass: 'read',
  parameters: z.object({
    course_id: z.string().uuid().optional().describe('Course ID filter'),
    limit: z.number().int().min(1).max(20).default(10).optional().describe('Maximum results'),
  }),
  maxResultChars: 2000,
  execute: async (args, ctx) => {
    const { course_id, limit = 10 } = args
    const userId = ctx.userId

    const materials = await prisma.material.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(course_id ? { courseId: course_id } : {}),
      },
      select: {
        id: true,
        title: true,
        originalFilename: true,
        mimeType: true,
        pageCount: true,
        status: true,
        source: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    const aliasMap = ctx.threadId
      ? await batchGetOrCreateAliases(
          ctx.threadId,
          userId,
          materials.map((m) => ({ entityType: 'material', entityId: m.id }))
        )
      : new Map<string, string>()

    const optT05Enabled = process.env.OPT_T05 !== 'false'
    const table = materials
      .map((m) => {
        const alias = aliasMap.get(m.id) || m.id
        return `${alias}|${m.title}|${m.pageCount ? `${m.pageCount} hal` : '-'}|${m.status}`
      })
      .join('\n')

    return {
      count: materials.length,
      summary: `Ditemukan ${materials.length} materi belajar di pustaka.`,
      table: optT05Enabled ? table : undefined,
      materials: materials.map((m) => {
        const alias = aliasMap.get(m.id)
        return {
          id: alias || m.id,
          alias,
          title: m.title,
          file_name: m.originalFilename,
          mime_type: m.mimeType,
          page_count: m.pageCount,
          status: m.status,
          source: m.source,
        }
      }),
    }
  },
})

// 4. list_courses
export const listCoursesTool = defineTool({
  name: 'list_courses',
  description: 'Melihat daftar mata kuliah yang sedang diambil oleh mahasiswa.',
  riskClass: 'read',
  parameters: z.object({
    limit: z.number().int().min(1).max(20).default(10).optional(),
  }),
  maxResultChars: 2000,
  execute: async (args, ctx) => {
    const { limit = 10 } = args
    const userId = ctx.userId

    const courses = await prisma.course.findMany({
      where: { userId, archivedAt: null },
      select: {
        id: true,
        name: true,
        code: true,
        color: true,
      },
      take: limit,
      orderBy: { createdAt: 'desc' },
    })

    return {
      count: courses.length,
      courses: courses.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
        color: c.color,
      })),
    }
  },
})

// 5. get_course
export const getCourseTool = defineTool({
  name: 'get_course',
  description: 'Mendapatkan informasi rinci mengenai suatu mata kuliah beserta daftar materinya.',
  riskClass: 'read',
  parameters: z.object({
    course_id: z.string().uuid().describe('ID mata kuliah'),
  }),
  maxResultChars: 3000,
  execute: async (args, ctx) => {
    const { course_id } = args
    const userId = ctx.userId

    const course = await prisma.course.findFirst({
      where: { id: course_id, userId, archivedAt: null },
      include: {
        materials: {
          where: { deletedAt: null },
          select: { id: true, title: true, status: true, pageCount: true },
          take: 10,
        },
      },
    })

    if (!course) {
      return { error: 'COURSE_NOT_FOUND', message: 'Mata kuliah tidak ditemukan.' }
    }

    return {
      id: course.id,
      name: course.name,
      code: course.code,
      color: course.color,
      materials: course.materials,
    }
  },
})

// 6. list_quizzes
export const listQuizzesTool = defineTool({
  name: 'list_quizzes',
  description: 'Melihat daftar kuis latihan yang tersedia untuk mahasiswa.',
  riskClass: 'read',
  parameters: z.object({
    course_id: z.string().uuid().optional().describe('Filter mata kuliah'),
    limit: z.number().int().min(1).max(20).default(10).optional(),
  }),
  maxResultChars: 2000,
  execute: async (args, ctx) => {
    const { course_id, limit = 10 } = args
    const userId = ctx.userId

    const quizzes = await prisma.quiz.findMany({
      where: {
        userId,
        ...(course_id ? { courseId: course_id } : {}),
      },
      select: {
        id: true,
        title: true,
        courseId: true,
        _count: { select: { questions: true, attempts: true } },
        createdAt: true,
      },
      take: limit,
      orderBy: { createdAt: 'desc' },
    })

    return {
      count: quizzes.length,
      quizzes: quizzes.map((q) => ({
        id: q.id,
        title: q.title,
        total_questions: q._count.questions,
        total_attempts: q._count.attempts,
      })),
    }
  },
})

// 7. get_quiz
export const getQuizTool = defineTool({
  name: 'get_quiz',
  description: 'Melihat detail kuis latihan dan butir-butir pertanyaan soal latihan.',
  riskClass: 'read',
  parameters: z.object({
    quiz_id: z.string().uuid().describe('ID kuis latihan'),
  }),
  maxResultChars: 3000,
  execute: async (args, ctx) => {
    const { quiz_id } = args
    const userId = ctx.userId

    const quiz = await prisma.quiz.findFirst({
      where: { id: quiz_id, userId },
      include: {
        questions: {
          select: {
            id: true,
            prompt: true,
            type: true,
            options: true,
            explanation: true,
          },
          take: 10,
        },
      },
    })

    if (!quiz) {
      return { error: 'QUIZ_NOT_FOUND', message: 'Kuis tidak ditemukan.' }
    }

    return {
      id: quiz.id,
      title: quiz.title,
      questions: quiz.questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        type: q.type,
        options: q.options,
        explanation: q.explanation,
      })),
    }
  },
})

// 8. list_study_sessions
export const listStudySessionsTool = defineTool({
  name: 'list_study_sessions',
  description: 'List planned and completed study sessions and timetable.',
  riskClass: 'read',
  parameters: z.object({
    from_date: z.string().optional().describe('Start date YYYY-MM-DD'),
    to_date: z.string().optional().describe('End date YYYY-MM-DD'),
  }),
  maxResultChars: 2500,
  execute: async (args, ctx) => {
    const { from_date, to_date } = args
    const userId = ctx.userId

    const sessions = await prisma.studySession.findMany({
      where: {
        userId,
        ...(from_date ? { startAt: { gte: new Date(from_date) } } : {}),
        ...(to_date ? { startAt: { lte: new Date(to_date) } } : {}),
      },
      select: {
        id: true,
        title: true,
        status: true,
        kind: true,
        startAt: true,
        durationMinutes: true,
      },
      orderBy: { startAt: 'asc' },
      take: 15,
    })

    const aliasMap = ctx.threadId
      ? await batchGetOrCreateAliases(
          ctx.threadId,
          userId,
          sessions.map((s) => ({ entityType: 'study_session', entityId: s.id }))
        )
      : new Map<string, string>()

    const optT05Enabled = process.env.OPT_T05 !== 'false'
    const table = sessions
      .map((s) => {
        const alias = aliasMap.get(s.id) || s.id
        return `${alias}|${s.title}|${formatLocalDisplayDate(s.startAt)}|${s.durationMinutes}m|${s.status}`
      })
      .join('\n')

    return {
      count: sessions.length,
      summary: `Ditemukan ${sessions.length} sesi belajar terjadwal.`,
      table: optT05Enabled ? table : undefined,
      sessions: sessions.map((s) => {
        const alias = aliasMap.get(s.id)
        return {
          id: alias || s.id,
          alias,
          title: s.title,
          status: s.status,
          kind: s.kind,
          start_at: s.startAt.toISOString(),
          start_local: formatLocalDisplayDate(s.startAt),
          duration_minutes: s.durationMinutes,
        }
      }),
    }
  },
})

// 9. get_study_plan
export const getStudyPlanTool = defineTool({
  name: 'get_study_plan',
  description: 'Melihat detail rencana belajar aktif mahasiswa beserta target mingguan.',
  riskClass: 'read',
  parameters: z.object({
    study_plan_id: z.string().uuid().optional().describe('ID rencana belajar spesifik (opsional)'),
  }),
  maxResultChars: 2500,
  execute: async (args, ctx) => {
    const { study_plan_id } = args
    const userId = ctx.userId

    const plan = await prisma.studyPlan.findFirst({
      where: {
        userId,
        ...(study_plan_id ? { id: study_plan_id } : { status: 'active' }),
      },
      include: {
        sessions: {
          select: { id: true, title: true, startAt: true, status: true },
          take: 10,
          orderBy: { startAt: 'asc' },
        },
      },
    })

    if (!plan) {
      return { found: false, message: 'Tidak ditemukan rencana belajar aktif.' }
    }

    return {
      id: plan.id,
      title: plan.title,
      status: plan.status,
      start_date: plan.startDate.toISOString(),
      end_date: plan.endDate.toISOString(),
      total_sessions: plan.sessions.length,
      upcoming_sessions: plan.sessions.map((s) => ({
        id: s.id,
        title: s.title,
        start_at: s.startAt.toISOString(),
        status: s.status,
      })),
    }
  },
})

// 10. list_tasks
export const listTasksTool = defineTool({
  name: 'list_tasks',
  description: 'List pending and active academic assignments and tasks.',
  riskClass: 'read',
  parameters: z.object({
    status: z.enum(['open', 'in_progress', 'completed', 'cancelled']).optional().describe('Task status filter'),
    course_id: z.string().uuid().optional().describe('Course ID filter'),
  }),
  maxResultChars: 2500,
  execute: async (args, ctx) => {
    const { status, course_id } = args
    const userId = ctx.userId

    const tasks = await prisma.task.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(status ? { status } : {}),
        ...(course_id ? { courseId: course_id } : {}),
      },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        dueAt: true,
      },
      orderBy: [{ dueAt: 'asc' }, { priority: 'desc' }],
      take: 15,
    })

    const aliasMap = ctx.threadId
      ? await batchGetOrCreateAliases(
          ctx.threadId,
          userId,
          tasks.map((t) => ({ entityType: 'task', entityId: t.id }))
        )
      : new Map<string, string>()

    const optT05Enabled = process.env.OPT_T05 !== 'false'
    const table = tasks
      .map((t) => {
        const alias = aliasMap.get(t.id) || t.id
        return `${alias}|${t.title}|${formatLocalDisplayDate(t.dueAt)}|${t.priority}|${t.status}`
      })
      .join('\n')

    return {
      count: tasks.length,
      summary: `Ditemukan ${tasks.length} tugas aktif.`,
      table: optT05Enabled ? table : undefined,
      tasks: tasks.map((t) => {
        const alias = aliasMap.get(t.id)
        return {
          id: alias || t.id,
          alias,
          title: t.title,
          status: t.status,
          priority: t.priority,
          due_date: t.dueAt ? t.dueAt.toISOString() : null,
          due_local: formatLocalDisplayDate(t.dueAt),
        }
      }),
    }
  },
})

// ==========================================
// 11. Tool: extract_tasks_from_material (§10.3)
// ==========================================
export const extractTasksFromMaterialTool = defineTool({
  name: 'extract_tasks_from_material',
  description: 'Mengekstrak daftar tugas dan tenggat eksplisit dari silabus atau materi kuliah.',
  riskClass: 'read',
  parameters: extractTasksFromMaterialSchema,
  execute: async (args, ctx) => executeExtractTasksFromMaterial(args, ctx),
})

// ==========================================
// 12. Tool: propose_study_slots (§10.4)
// ==========================================
export const proposeStudySlotsTool = defineTool({
  name: 'propose_study_slots',
  description: 'Merancang slot sesi belajar harian tanpa melampaui batas waktu belajar harian.',
  riskClass: 'read',
  parameters: proposeStudySlotsSchema,
  execute: async (args, ctx) => executeProposeStudySlots(args, ctx),
})

export const READ_TOOLS_REGISTRY = {
  search_materials: searchMaterialsTool,
  read_material: readMaterialTool,
  list_materials: listMaterialsTool,
  list_courses: listCoursesTool,
  get_course: getCourseTool,
  list_quizzes: listQuizzesTool,
  get_quiz: getQuizTool,
  list_study_sessions: listStudySessionsTool,
  get_study_plan: getStudyPlanTool,
  list_tasks: listTasksTool,
  extract_tasks_from_material: extractTasksFromMaterialTool,
  propose_study_slots: proposeStudySlotsTool,
}
