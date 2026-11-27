import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'
import { LIMITS } from '@/server/config/limits'
import * as queries from './queries'
import { CreateThreadInput, UpdateThreadInput } from './schemas'

export async function listThreads(userId: string) {
  const threads = await queries.findThreads(userId)
  return threads.map((t) => ({
    id: t.id,
    title: t.title,
    summary: t.summary,
    status: t.status,
    context_course: t.contextCourse,
    messages_count: t._count.messages,
    created_at: t.createdAt.toISOString(),
    updated_at: t.updatedAt.toISOString(),
  }))
}

export async function createThread(userId: string, input: CreateThreadInput) {
  const activeCount = await queries.countActiveThreads(userId)
  if (activeCount >= LIMITS.assistant.maxThreadsPerUser) {
    throw AppError.validation('Batas jumlah percakapan aktif telah tercapai. Hapus atau arsipkan percakapan lama.')
  }

  const thread = await prisma.chatThread.create({
    data: {
      userId,
      title: input.title || 'Percakapan baru',
      contextCourseId: input.context_course_id,
      status: 'active',
      turnLocked: false,
    },
    include: {
      contextCourse: {
        select: { id: true, name: true, color: true },
      },
    },
  })

  return {
    id: thread.id,
    title: thread.title,
    summary: thread.summary,
    status: thread.status,
    context_course: thread.contextCourse,
    created_at: thread.createdAt.toISOString(),
    updated_at: thread.updatedAt.toISOString(),
  }
}

export async function getThreadDetail(userId: string, threadId: string) {
  const thread = await queries.findThreadById(userId, threadId)
  if (!thread) {
    throw AppError.notFound('Percakapan tidak ditemukan.')
  }

  return {
    id: thread.id,
    title: thread.title,
    summary: thread.summary,
    status: thread.status,
    turn_locked: thread.turnLocked,
    context_course: thread.contextCourse,
    messages: thread.messages.map((m) => ({
      id: m.id,
      role: m.role,
      position: m.position,
      content: m.content,
      parts: m.parts,
      status: m.status,
      attachments: m.attachments.map((a) => ({
        id: a.id,
        file_name: a.fileName,
        file_size: a.fileSize,
        mime_type: a.mimeType,
      })),
      actions: m.actions.map((act) => ({
        id: act.id,
        tool_name: act.toolName,
        risk: act.risk,
        status: act.status,
        preview: act.preview,
      })),
      created_at: m.createdAt.toISOString(),
    })),
    created_at: thread.createdAt.toISOString(),
    updated_at: thread.updatedAt.toISOString(),
  }
}

export async function updateThread(userId: string, threadId: string, input: UpdateThreadInput) {
  const thread = await prisma.chatThread.findFirst({
    where: { id: threadId, userId, deletedAt: null },
  })
  if (!thread) {
    throw AppError.notFound('Percakapan tidak ditemukan.')
  }

  const updated = await prisma.chatThread.update({
    where: { id: threadId },
    data: {
      title: input.title,
      status: input.status,
    },
  })

  return {
    id: updated.id,
    title: updated.title,
    status: updated.status,
    updated_at: updated.updatedAt.toISOString(),
  }
}

export async function deleteThread(userId: string, threadId: string) {
  const thread = await prisma.chatThread.findFirst({
    where: { id: threadId, userId, deletedAt: null },
  })
  if (!thread) {
    throw AppError.notFound('Percakapan tidak ditemukan.')
  }

  await prisma.chatThread.update({
    where: { id: threadId },
    data: {
      deletedAt: new Date(),
    },
  })

  return { success: true }
}

export async function lockThreadTurn(userId: string, threadId: string) {
  const thread = await prisma.chatThread.findFirst({
    where: { id: threadId, userId, deletedAt: null },
  })
  if (!thread) {
    throw AppError.notFound('Percakapan tidak ditemukan.')
  }

  if (thread.turnLocked) {
    throw AppError.conflict('RUN_INVALID_STATE', 'Asisten sedang memproses pesan sebelumnya.')
  }

  await prisma.chatThread.update({
    where: { id: threadId },
    data: { turnLocked: true },
  })
}

export async function unlockThreadTurn(userId: string, threadId: string) {
  await prisma.chatThread.updateMany({
    where: { id: threadId, userId },
    data: { turnLocked: false },
  })
}

export async function saveUserMessage(
  userId: string,
  threadId: string,
  content: string,
  attachmentIds?: string[]
) {
  const position = await queries.findNextMessagePosition(threadId)

  const msg = await prisma.chatMessage.create({
    data: {
      threadId,
      userId,
      role: 'user',
      position,
      content,
      status: 'completed',
    },
  })

  if (attachmentIds && attachmentIds.length > 0) {
    await prisma.chatMessageAttachment.updateMany({
      where: {
        id: { in: attachmentIds },
        userId,
      },
      data: {
        messageId: msg.id,
      },
    })
  }

  // Update updated_at of the thread
  await prisma.chatThread.update({
    where: { id: threadId },
    data: { updatedAt: new Date() },
  })

  return msg
}

export async function saveAssistantMessage(
  userId: string,
  threadId: string,
  content: string,
  parts: unknown = []
) {
  const position = await queries.findNextMessagePosition(threadId)

  const msg = await prisma.chatMessage.create({
    data: {
      threadId,
      userId,
      role: 'assistant',
      position,
      content,
      parts: (parts as object) || [],
      status: 'completed',
    },
  })

  // Record LLM usage with purpose = 'chat'
  const approxTokens = Math.max(1, Math.round((content.length || 10) / 4))
  await prisma.llmUsage.create({
    data: {
      userId,
      purpose: 'chat',
      provider: 'google',
      model: 'gemini-1.5-flash',
      inputTokens: 100,
      outputTokens: approxTokens,
    },
  })

  await prisma.chatThread.update({
    where: { id: threadId },
    data: { updatedAt: new Date() },
  })

  return msg
}

export async function generateThreadTitleAndSummary(threadId: string): Promise<void> {
  const thread = await prisma.chatThread.findUnique({
    where: { id: threadId },
    include: {
      messages: {
        orderBy: { position: 'asc' },
        take: 3,
      },
    },
  })

  if (!thread || thread.messages.length === 0) return

  // Hanya perbarui jika judul masih default "Percakapan baru"
  if (thread.title === 'Percakapan baru') {
    const firstUserMsg = thread.messages.find((m) => m.role === 'user')
    if (firstUserMsg) {
      const words = firstUserMsg.content.trim().split(/\s+/).slice(0, 6).join(' ')
      const newTitle = words.length > 50 ? words.slice(0, 47) + '...' : words
      await prisma.chatThread.update({
        where: { id: threadId },
        data: {
          title: newTitle || 'Percakapan Belajar',
          summary: firstUserMsg.content.slice(0, 150),
        },
      })
    }
  }
}
