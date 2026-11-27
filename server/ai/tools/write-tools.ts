import 'server-only'
import { z } from 'zod'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'
import { gateway } from '../gateway'
import { ToolExecutionContext } from './types'
import { resolveIdFromAliasOrRaw, getOrCreateAlias } from '../context/alias-resolver'

// Helper format date local
function parseDueOrLocal(due_at?: string, due_local?: string): Date | null {
  if (due_at) return new Date(due_at)
  if (due_local) {
    // Parsing YYYY-MM-DD HH:mm atau YYYY-MM-DD
    const isoString = due_local.includes('T') ? due_local : due_local.replace(' ', 'T')
    const parsed = new Date(isoString)
    if (!isNaN(parsed.getTime())) return parsed
  }
  return null
}

// 1. Tool: create_task
export const createTaskSchema = z.object({
  title: z.string().min(1).max(200).describe('Task title'),
  due_at: z.string().optional().describe('Due date ISO 8601'),
  due_local: z.string().optional().describe('Local due date format YYYY-MM-DD HH:mm'),
  priority: z.enum(['low', 'medium', 'high']).default('medium').optional().describe('Task priority'),
  course_id: z.string().uuid().optional().describe('Course ID filter'),
})

export async function executeCreateTask(
  args: z.infer<typeof createTaskSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'create_task',
    riskClass: 'create',
    args,
    schema: createTaskSchema,
    resolveTargets: async () => [],
    buildPreview: async (a) => ({
      summary: `Membuat tugas baru: "${a.title}"`,
      targetCount: 1,
      items: [{ id: 'new', label: a.title, details: a.due_at || a.due_local ? `Tenggat: ${a.due_at || a.due_local}` : undefined }],
    }),
    executeDirect: async (a, userId) => {
      const task = await prisma.task.create({
        data: {
          userId,
          title: a.title,
          priority: a.priority || 'medium',
          dueAt: parseDueOrLocal(a.due_at, a.due_local),
          courseId: a.course_id || null,
          source: 'manual',
        },
      })
      let alias: string | undefined
      if (ctx.threadId) {
        try {
          alias = await getOrCreateAlias(ctx.threadId, userId, 'task', task.id)
        } catch {
          // Abaikan jika gagal membuat alias
        }
      }
      return {
        result: {
          success: true,
          task: { id: alias || task.id, alias, title: task.title, due_at: task.dueAt?.toISOString() },
        },
        rollbackData: {
          type: 'delete_task',
          taskId: task.id,
        },
      }
    },
  })
}

// 2. Tool: update_task
export const updateTaskSchema = z.object({
  task_id: z.string().describe('ID atau alias tugas (mis. "T1") yang ingin diubah'),
  title: z.string().min(1).max(200).optional().describe('Judul baru'),
  status: z.enum(['open', 'in_progress', 'completed', 'cancelled']).optional().describe('Status baru tugas'),
  priority: z.enum(['low', 'medium', 'high']).optional().describe('Prioritas baru'),
  due_at: z.string().optional().describe('Batas waktu baru format ISO 8601'),
  due_local: z.string().optional().describe('Batas waktu lokal baru format YYYY-MM-DD HH:mm'),
})

export async function executeUpdateTask(
  args: z.infer<typeof updateTaskSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'update_task',
    riskClass: 'update',
    args,
    schema: updateTaskSchema,
    resolveTargets: async (a, userId) => {
      const realId = ctx.threadId
        ? await resolveIdFromAliasOrRaw(ctx.threadId, userId, a.task_id, 'task')
        : a.task_id
      const task = await prisma.task.findFirst({
        where: { id: realId, userId, deletedAt: null },
      })
      if (!task) {
        throw new AppError('NOT_FOUND', 404, 'Tugas tidak ditemukan atau Anda tidak memiliki akses.')
      }
      return [{ entityType: 'task', id: task.id, title: task.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Memperbarui tugas: "${targets[0]?.title || a.task_id}"`,
      targetCount: 1,
      items: [{ id: a.task_id, label: targets[0]?.title || a.task_id, details: a.status ? `Status: ${a.status}` : undefined }],
    }),
    executeDirect: async (a, userId, targets) => {
      const realId = targets[0]?.id || (ctx.threadId ? await resolveIdFromAliasOrRaw(ctx.threadId, userId, a.task_id, 'task') : a.task_id)
      const existing = await prisma.task.findUniqueOrThrow({ where: { id: realId } })
      const previousData = {
        title: existing.title,
        status: existing.status,
        priority: existing.priority,
        dueAt: existing.dueAt,
      }

      const dueAtVal = a.due_at !== undefined || a.due_local !== undefined
        ? parseDueOrLocal(a.due_at, a.due_local)
        : undefined

      const updated = await prisma.task.update({
        where: { id: realId },
        data: {
          ...(a.title ? { title: a.title } : {}),
          ...(a.status ? { status: a.status } : {}),
          ...(a.priority ? { priority: a.priority } : {}),
          ...(dueAtVal !== undefined ? { dueAt: dueAtVal } : {}),
        },
      })

      return {
        result: {
          success: true,
          task: { id: a.task_id, title: updated.title, status: updated.status },
        },
        rollbackData: {
          type: 'restore_task',
          taskId: updated.id,
          previousData,
        },
      }
    },
  })
}

// 3. Tool: delete_task (Destructive -> WAJIB Konfirmasi D1)
export const deleteTaskSchema = z.object({
  task_id: z.string().describe('ID atau alias tugas (mis. "T1") yang ingin dihapus'),
})

export async function executeDeleteTask(
  args: z.infer<typeof deleteTaskSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'delete_task',
    riskClass: 'delete',
    args,
    schema: deleteTaskSchema,
    resolveTargets: async (a, userId) => {
      const realId = ctx.threadId
        ? await resolveIdFromAliasOrRaw(ctx.threadId, userId, a.task_id, 'task')
        : a.task_id
      const task = await prisma.task.findFirst({
        where: { id: realId, userId, deletedAt: null },
      })
      if (!task) {
        throw new AppError('NOT_FOUND', 404, 'Tugas tidak ditemukan atau Anda tidak memiliki akses.')
      }
      return [{ entityType: 'task', id: task.id, title: task.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Hapus 1 tugas: "${targets[0]?.title || a.task_id}"`,
      targetCount: 1,
      items: [{ id: a.task_id, label: targets[0]?.title || a.task_id }],
    }),
    executeDirect: async (a, userId, targets) => {
      const realId = targets[0]?.id || (ctx.threadId ? await resolveIdFromAliasOrRaw(ctx.threadId, userId, a.task_id, 'task') : a.task_id)
      await prisma.task.update({
        where: { id: realId },
        data: { deletedAt: new Date() },
      })
      return {
        result: { success: true, deleted_id: a.task_id },
        rollbackData: { type: 'undelete_task', taskId: realId },
      }
    },
  })
}

// 4. Tool: delete_tasks_bulk (Bulk Destructive -> WAJIB Konfirmasi D1)
export const deleteTasksBulkSchema = z.object({
  task_ids: z.array(z.string()).min(1).describe('Daftar ID atau alias tugas yang ingin dihapus'),
})

export async function executeDeleteTasksBulk(
  args: z.infer<typeof deleteTasksBulkSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'delete_tasks_bulk',
    riskClass: 'bulk',
    args,
    schema: deleteTasksBulkSchema,
    resolveTargets: async (a, userId) => {
      const realIds = await Promise.all(
        a.task_ids.map((id) =>
          ctx.threadId ? resolveIdFromAliasOrRaw(ctx.threadId, userId, id, 'task') : Promise.resolve(id)
        )
      )
      const tasks = await prisma.task.findMany({
        where: { id: { in: realIds }, userId, deletedAt: null },
      })
      if (tasks.length === 0) {
        throw new AppError('NOT_FOUND', 404, 'Tidak ditemukan tugas yang valid untuk dihapus.')
      }
      return tasks.map((t) => ({ entityType: 'task' as const, id: t.id, title: t.title }))
    },
    buildPreview: async (a, targets) => ({
      summary: `Hapus ${targets.length} tugas yang dipilih`,
      targetCount: targets.length,
      items: targets.map((t) => ({ id: t.id, label: t.title || t.id })),
    }),
    executeDirect: async (a, userId, targets) => {
      const idsToDelete = targets.map((t) => t.id)
      await prisma.task.updateMany({
        where: { id: { in: idsToDelete }, userId },
        data: { deletedAt: new Date() },
      })
      return {
        result: { success: true, deleted_count: idsToDelete.length, deleted_ids: idsToDelete },
        rollbackData: { type: 'undelete_tasks', taskIds: idsToDelete },
      }
    },
  })
}

// 5. Tool: create_study_session
export const createStudySessionSchema = z.object({
  title: z.string().min(1).max(200).describe('Judul sesi belajar'),
  start_at: z.string().describe('Waktu mulai sesi format ISO 8601'),
  duration_minutes: z.number().int().min(15).max(360).default(60).describe('Durasi belajar dalam menit'),
  course_id: z.string().uuid().optional().describe('ID mata kuliah (opsional)'),
  notes: z.string().optional().describe('Catatan sesi belajar'),
})

export async function executeCreateStudySession(
  args: z.infer<typeof createStudySessionSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'create_study_session',
    riskClass: 'create',
    args,
    schema: createStudySessionSchema,
    resolveTargets: async () => [],
    buildPreview: async (a) => ({
      summary: `Jadwalkan sesi belajar: "${a.title}"`,
      targetCount: 1,
      items: [{ id: 'new', label: a.title, details: `${a.start_at} (${a.duration_minutes} menit)` }],
    }),
    executeDirect: async (a, userId) => {
      const session = await prisma.studySession.create({
        data: {
          userId,
          title: a.title,
          startAt: new Date(a.start_at),
          durationMinutes: a.duration_minutes,
          kind: 'custom',
          courseId: a.course_id || null,
          notes: a.notes || null,
          status: 'planned',
        },
      })
      let alias: string | undefined
      if (ctx.threadId) {
        try {
          alias = await getOrCreateAlias(ctx.threadId, userId, 'study_session', session.id)
        } catch {
          // Abaikan
        }
      }
      return {
        result: { success: true, session: { id: alias || session.id, alias, title: session.title, start_at: session.startAt.toISOString() } },
        rollbackData: { type: 'delete_session', sessionId: session.id },
      }
    },
  })
}

// 6. Tool: delete_material (Destructive -> WAJIB Konfirmasi D1)
export const deleteMaterialSchema = z.object({
  material_id: z.string().describe('ID atau alias materi (mis. "M1") yang ingin dihapus'),
})

export async function executeDeleteMaterial(
  args: z.infer<typeof deleteMaterialSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'delete_material',
    riskClass: 'delete',
    args,
    schema: deleteMaterialSchema,
    resolveTargets: async (a, userId) => {
      const realId = ctx.threadId
        ? await resolveIdFromAliasOrRaw(ctx.threadId, userId, a.material_id, 'material')
        : a.material_id
      const material = await prisma.material.findFirst({
        where: { id: realId, userId, deletedAt: null },
      })
      if (!material) {
        throw new AppError('NOT_FOUND', 404, 'Materi tidak ditemukan atau Anda tidak memiliki akses.')
      }
      return [{ entityType: 'material', id: material.id, title: material.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Hapus materi dokumen: "${targets[0]?.title || a.material_id}"`,
      targetCount: 1,
      items: [{ id: a.material_id, label: targets[0]?.title || a.material_id }],
    }),
    executeDirect: async (a, userId, targets) => {
      const realId = targets[0]?.id || (ctx.threadId ? await resolveIdFromAliasOrRaw(ctx.threadId, userId, a.material_id, 'material') : a.material_id)
      await prisma.material.update({
        where: { id: realId },
        data: { deletedAt: new Date() },
      })
      return {
        result: { success: true, deleted_material_id: a.material_id },
        rollbackData: { type: 'undelete_material', materialId: realId },
      }
    },
  })
}

export const WRITE_TOOLS_REGISTRY = {
  create_task: { schema: createTaskSchema, execute: executeCreateTask },
  update_task: { schema: updateTaskSchema, execute: executeUpdateTask },
  delete_task: { schema: deleteTaskSchema, execute: executeDeleteTask },
  delete_tasks_bulk: { schema: deleteTasksBulkSchema, execute: executeDeleteTasksBulk },
  create_study_session: { schema: createStudySessionSchema, execute: executeCreateStudySession },
  delete_material: { schema: deleteMaterialSchema, execute: executeDeleteMaterial },
}
