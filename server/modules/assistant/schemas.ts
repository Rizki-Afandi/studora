import { z } from 'zod'
import { LIMITS } from '@/server/config/limits'

export const CreateThreadSchema = z.object({
  title: z.string().min(1).max(150).optional(),
  context_course_id: z.string().uuid().optional(),
})
export type CreateThreadInput = z.infer<typeof CreateThreadSchema>

export const UpdateThreadSchema = z.object({
  title: z.string().min(1).max(150).optional(),
  status: z.enum(['active', 'archived']).optional(),
})
export type UpdateThreadInput = z.infer<typeof UpdateThreadSchema>

export const ChatMessageInputSchema = z.object({
  thread_id: z.string().uuid(),
  message: z.string().min(1).max(LIMITS.assistant.maxMessageLength),
  app_context: z
    .object({
      route: z.string().optional(),
      course_id: z.string().uuid().optional(),
      active_tab: z.string().optional(),
    })
    .optional(),
  page_context: z.record(z.string(), z.unknown()).optional(),
  attachment_ids: z
    .array(z.string().uuid())
    .max(LIMITS.assistant.maxAttachmentsPerMessage)
    .optional(),
})
export type ChatMessageInput = z.infer<typeof ChatMessageInputSchema>

