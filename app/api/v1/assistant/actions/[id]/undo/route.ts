import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/server/auth/session'
import { prisma } from '@/server/db/client'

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

  const action = await prisma.assistantAction.findFirst({
    where: { id: actionId, userId },
  })

  if (!action) {
    return NextResponse.json(
      { error: { code: 'NOT_FOUND', message: 'Aksi tidak ditemukan.' } },
      { status: 404 }
    )
  }

  if (action.status !== 'executed') {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_ACTION_STATE',
          message: `Hanya aksi berstatus 'executed' yang dapat dibatalkan (status saat ini: '${action.status}').`,
        },
      },
      { status: 409 }
    )
  }

  if (!action.rollbackData) {
    return NextResponse.json(
      { error: { code: 'CANNOT_UNDO', message: 'Aksi ini tidak memiliki data pemulihan (undo).' } },
      { status: 422 }
    )
  }

  const rollback = action.rollbackData as Record<string, unknown>

  try {
    if (rollback.type === 'delete_task' && rollback.taskId) {
      await prisma.task.update({
        where: { id: rollback.taskId as string },
        data: { deletedAt: new Date() },
      })
    } else if (rollback.type === 'undelete_task' && rollback.taskId) {
      await prisma.task.update({
        where: { id: rollback.taskId as string },
        data: { deletedAt: null },
      })
    } else if (rollback.type === 'undelete_tasks' && Array.isArray(rollback.taskIds)) {
      await prisma.task.updateMany({
        where: { id: { in: rollback.taskIds as string[] }, userId },
        data: { deletedAt: null },
      })
    } else if (rollback.type === 'restore_task' && rollback.taskId && rollback.previousData) {
      const prev = rollback.previousData as Record<string, unknown>
      await prisma.task.update({
        where: { id: rollback.taskId as string },
        data: {
          title: prev.title as string,
          status: prev.status as string,
          priority: prev.priority as string,
          dueAt: prev.dueAt ? new Date(prev.dueAt as string) : null,
        },
      })
    } else if (rollback.type === 'undelete_material' && rollback.materialId) {
      await prisma.material.update({
        where: { id: rollback.materialId as string },
        data: { deletedAt: null },
      })
    } else if (rollback.type === 'delete_session' && rollback.sessionId) {
      await prisma.studySession.delete({
        where: { id: rollback.sessionId as string },
      })
    }

    const updated = await prisma.assistantAction.update({
      where: { id: actionId },
      data: { status: 'undone' },
    })

    return NextResponse.json({
      success: true,
      action: {
        id: updated.id,
        status: 'undone',
        tool_name: updated.toolName,
      },
    })
  } catch (err: unknown) {
    console.error('[ActionUndo] Error:', err)
    return NextResponse.json(
      { error: { code: 'UNDO_FAILED', message: 'Gagal membatalkan aksi.' } },
      { status: 500 }
    )
  }
}

