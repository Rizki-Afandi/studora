import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { requireUser } from '@/server/auth/session'
import { prisma } from '@/server/db/client'

const ResolveActionSchema = z.object({
  resolution: z.enum(['confirm', 'reject']),
  excluded_ids: z.array(z.string()).default([]),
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
      { error: { code: 'UNAUTHENTICATED', message: 'Sesi Anda berakhir. Silakan masuk kembali.' } },
      { status: 401 }
    )
  }

  const { id: actionId } = await params
  const userId = session.user.id

  let parsedBody
  try {
    const body = await req.json()
    parsedBody = ResolveActionSchema.parse(body)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Format input resolusi aksi tidak valid.'
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: msg } },
      { status: 422 }
    )
  }

  const { resolution, excluded_ids } = parsedBody

  // 1. Ambil Aksi dari Database
  const action = await prisma.assistantAction.findFirst({
    where: { id: actionId, userId },
  })

  if (!action) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'Aksi asisten tidak ditemukan atau Anda tidak memiliki akses.' } },
      { status: 404 }
    )
  }

  // 2. Cek Status Aksi
  if (action.status !== 'awaiting_confirmation') {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_ACTION_STATE',
          message: `Aksi ini sudah diproses sebelumnya dengan status '${action.status}'.`,
        },
      },
      { status: 409 }
    )
  }

  // 3. Cek Kedaluwarsa (10 Menit)
  if (action.expiresAt && new Date() > action.expiresAt) {
    await prisma.assistantAction.update({
      where: { id: actionId },
      data: { status: 'expired' },
    })
    return NextResponse.json(
      {
        error: {
          code: 'ACTION_EXPIRED',
          message: 'Aksi ini telah kedaluwarsa (melebihi batas waktu 10 menit). Silakan ajukan kembali.',
        },
      },
      { status: 410 }
    )
  }

  // 4. Proses Reject
  if (resolution === 'reject') {
    const updated = await prisma.assistantAction.update({
      where: { id: actionId },
      data: {
        status: 'rejected',
        resolvedAt: new Date(),
        excludedIds: excluded_ids,
      },
    })
    return NextResponse.json({
      success: true,
      action: {
        id: updated.id,
        status: updated.status,
        tool_name: updated.toolName,
        resolved_at: updated.resolvedAt?.toISOString(),
      },
    })
  }

  // 5. Proses Confirm (Eksekusi dari Arguments TERSIMPAN di Server)
  const args = (action.arguments as Record<string, unknown>) || {}
  let rollbackData: unknown = null
  let executionResult: unknown = null

  try {
    if (action.toolName === 'delete_tasks_bulk') {
      const allIds = (args.task_ids as string[]) || []
      const effectiveIds = allIds.filter((id) => !excluded_ids.includes(id))

      if (effectiveIds.length === 0) {
        // Semua item dicentang batal oleh user
        const rejected = await prisma.assistantAction.update({
          where: { id: actionId },
          data: {
            status: 'rejected',
            resolvedAt: new Date(),
            excludedIds: excluded_ids,
          },
        })
        return NextResponse.json({
          success: true,
          action: {
            id: rejected.id,
            status: 'rejected',
            message: 'Semua item dikecualikan oleh pengguna.',
          },
        })
      }

      // Staleness Check: Pastikan target belum terhapus
      const existingTasks = await prisma.task.findMany({
        where: { id: { in: effectiveIds }, userId, deletedAt: null },
      })
      if (existingTasks.length === 0) {
        return NextResponse.json(
          { error: { code: 'STALE_ENTITY', message: 'Entitas tugas telah dihapus atau diubah di sesi lain.' } },
          { status: 409 }
        )
      }

      await prisma.task.updateMany({
        where: { id: { in: effectiveIds }, userId },
        data: { deletedAt: new Date() },
      })

      rollbackData = { type: 'undelete_tasks', taskIds: effectiveIds }
      executionResult = { deleted_count: effectiveIds.length, deleted_ids: effectiveIds }
    } else if (action.toolName === 'delete_task') {
      const taskId = args.task_id as string
      if (excluded_ids.includes(taskId)) {
        const rejected = await prisma.assistantAction.update({
          where: { id: actionId },
          data: { status: 'rejected', resolvedAt: new Date(), excludedIds: excluded_ids },
        })
        return NextResponse.json({ success: true, action: { id: rejected.id, status: 'rejected' } })
      }

      // Staleness Check
      const existing = await prisma.task.findFirst({
        where: { id: taskId, userId, deletedAt: null },
      })
      if (!existing) {
        return NextResponse.json(
          { error: { code: 'STALE_ENTITY', message: 'Tugas telah dihapus atau diubah di sesi lain.' } },
          { status: 409 }
        )
      }

      await prisma.task.update({
        where: { id: taskId },
        data: { deletedAt: new Date() },
      })

      rollbackData = { type: 'undelete_task', taskId }
      executionResult = { deleted_id: taskId }
    } else if (action.toolName === 'delete_material') {
      const materialId = args.material_id as string
      if (excluded_ids.includes(materialId)) {
        const rejected = await prisma.assistantAction.update({
          where: { id: actionId },
          data: { status: 'rejected', resolvedAt: new Date(), excludedIds: excluded_ids },
        })
        return NextResponse.json({ success: true, action: { id: rejected.id, status: 'rejected' } })
      }

      // Staleness Check
      const existing = await prisma.material.findFirst({
        where: { id: materialId, userId, deletedAt: null },
      })
      if (!existing) {
        return NextResponse.json(
          { error: { code: 'STALE_ENTITY', message: 'Materi telah dihapus atau diubah di sesi lain.' } },
          { status: 409 }
        )
      }

      await prisma.material.update({
        where: { id: materialId },
        data: { deletedAt: new Date() },
      })

      rollbackData = { type: 'undelete_material', materialId }
      executionResult = { deleted_material_id: materialId }
    } else if (action.toolName === 'create_task') {
      // Kasus konfirmasi karena assistant_confirm_all aktif
      const task = await prisma.task.create({
        data: {
          userId,
          title: args.title as string,
          priority: (args.priority as string) || 'medium',
          dueAt: args.due_at ? new Date(args.due_at as string) : null,
          courseId: (args.course_id as string) || null,
          source: 'manual',
        },
      })
      rollbackData = { type: 'delete_task', taskId: task.id }
      executionResult = { task: { id: task.id, title: task.title } }
    }

    const executed = await prisma.assistantAction.update({
      where: { id: actionId },
      data: {
        status: 'executed',
        excludedIds: excluded_ids,
        rollbackData: (rollbackData as object) || null,
        executedAt: new Date(),
        resolvedAt: new Date(),
      },
    })

    return NextResponse.json({
      success: true,
      action: {
        id: executed.id,
        status: 'executed',
        tool_name: executed.toolName,
        executed_at: executed.executedAt?.toISOString(),
        result: executionResult,
      },
    })
  } catch (err: unknown) {
    console.error('[ActionResolve] Execution error:', err)
    return NextResponse.json(
      { error: { code: 'EXECUTION_FAILED', message: 'Gagal mengeksekusi aksi yang telah disetujui.' } },
      { status: 500 }
    )
  }
}

