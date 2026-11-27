import { z } from 'zod'
import {
  ArtifactTypeSchema,
  StudySessionKindSchema,
  TaskPrioritySchema,
  TaskKindSchema,
  TaskStatusSchema,
  PreferredTimeSchema,
  AgentIdSchema,
  ExportFormatSchema,
} from './enums'

/**
 * =====================================================================
 * Standard API Envelope (§8.0)
 * =====================================================================
 */
export interface ApiErrorPayload {
  code: string
  message: string
  details?: Record<string, unknown>
}

export interface ApiResponse<T = unknown> {
  data?: T
  meta?: {
    cursor?: string | null
    total_count?: number
    page?: number
    page_size?: number
    has_more?: boolean
    [key: string]: unknown
  }
  error?: ApiErrorPayload
}

/**
 * =====================================================================
 * Profil & Preferensi
 * =====================================================================
 */
export const UpdateProfileSchema = z.object({
  name: z.string().min(1).optional(),
  institution_name: z.string().optional(),
  major: z.string().optional(),
  current_term: z.number().int().min(1).max(14).optional(),
})
export type UpdateProfileDto = z.infer<typeof UpdateProfileSchema>

export const UpdatePreferencesSchema = z.object({
  daily_limit_minutes: z.number().int().min(15).max(720).optional(),
  session_minutes: z.number().int().min(15).max(180).optional(),
  preferred_time: PreferredTimeSchema.optional(),
  active_days: z.array(z.number().int().min(1).max(7)).optional(),
  language: z.enum(['id', 'en']).optional(),
  theme: z.enum(['light', 'dark', 'system']).optional(),
})
export type UpdatePreferencesDto = z.infer<typeof UpdatePreferencesSchema>

/**
 * =====================================================================
 * Mata Kuliah & Materi
 * =====================================================================
 */
export const CreateCourseSchema = z.object({
  name: z.string().min(1, 'Nama mata kuliah tidak boleh kosong'),
  code: z.string().optional(),
  color: z.string().optional(),
  term: z.string().optional(),
})
export type CreateCourseDto = z.infer<typeof CreateCourseSchema>

export const RequestUploadUrlSchema = z.object({
  filename: z.string().min(1),
  mime_type: z.enum([
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/markdown',
  ]),
  size_bytes: z.number().int().positive().max(50 * 1024 * 1024), // max 50 MB
  course_id: z.string().uuid().optional(),
})
export type RequestUploadUrlDto = z.infer<typeof RequestUploadUrlSchema>

export const CompleteUploadSchema = z.object({
  upload_id: z.string(),
  storage_key: z.string(),
})
export type CompleteUploadDto = z.infer<typeof CompleteUploadSchema>

/**
 * =====================================================================
 * Alur Kerja (Workflows)
 * =====================================================================
 */
export const CreateWorkflowRunSchema = z.object({
  goal_text: z.string().min(1, 'Tujuan alur kerja harus diisi'),
  material_ids: z.array(z.string().uuid()).min(1, 'Pilih minimal satu materi'),
  course_id: z.string().uuid().optional(),
  requested_outputs: z.array(ArtifactTypeSchema).min(1, 'Pilih minimal satu hasil yang diinginkan'),
  agent_ids: z.array(AgentIdSchema).optional(),
  custom_preferences: z.string().optional(),
  options: z
    .object({
      require_approval: z.boolean().default(true),
      use_only_my_materials: z.boolean().default(true),
      quiz_count: z.number().int().min(3).max(30).default(10),
      plan_days: z.number().int().min(1).max(14).default(3),
    })
    .default({
      require_approval: true,
      use_only_my_materials: true,
      quiz_count: 10,
      plan_days: 3,
    }),
})
export type CreateWorkflowRunDto = z.infer<typeof CreateWorkflowRunSchema>

export const UpdatePlanStepSchema = z.object({
  id: z.string().uuid(),
  position: z.number().int().positive(),
})

export const UpdatePlanSchema = z.object({
  step_order: z.array(UpdatePlanStepSchema).optional(),
  remove_step_ids: z.array(z.string().uuid()).optional(),
})
export type UpdatePlanDto = z.infer<typeof UpdatePlanSchema>

export const ReplanRunSchema = z.object({
  note: z.string().optional(),
})
export type ReplanRunDto = z.infer<typeof ReplanRunSchema>

export const PurgeRunsSchema = z.object({
  confirm: z.literal('HAPUS', {
    message: 'Konfirmasi harus bertuliskan "HAPUS"',
  }),
  before: z.string().datetime().optional(),
})
export type PurgeRunsDto = z.infer<typeof PurgeRunsSchema>

/**
 * =====================================================================
 * Dokumen Hasil (Artifacts)
 * =====================================================================
 */
export const UpdateArtifactSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.record(z.string(), z.unknown()).optional(),
})
export type UpdateArtifactDto = z.infer<typeof UpdateArtifactSchema>

export const UpdateConceptSchema = z.object({
  term: z.string().min(1).optional(),
  definition: z.string().min(1).optional(),
  example: z.string().optional(),
})
export type UpdateConceptDto = z.infer<typeof UpdateConceptSchema>

export const RegenerateArtifactSchema = z.object({
  instruction: z.string().optional(),
})
export type RegenerateArtifactDto = z.infer<typeof RegenerateArtifactSchema>

export const CreateExportSchema = z.object({
  format: ExportFormatSchema,
})
export type CreateExportDto = z.infer<typeof CreateExportSchema>

/**
 * =====================================================================
 * Kuis (Quizzes)
 * =====================================================================
 */
export const UpdateQuestionSchema = z.object({
  prompt: z.string().min(1).optional(),
  options: z.any().optional(),
  correct_answer: z.any().optional(),
  explanation: z.string().optional(),
})
export type UpdateQuestionDto = z.infer<typeof UpdateQuestionSchema>

export const SubmitAnswerSchema = z.object({
  answer: z.string().min(1, 'Jawaban harus diisi'),
})
export type SubmitAnswerDto = z.infer<typeof SubmitAnswerSchema>

/**
 * =====================================================================
 * Perencana Belajar (Planner)
 * =====================================================================
 */
export const CreateManualSessionSchema = z.object({
  title: z.string().min(1, 'Judul sesi tidak boleh kosong'),
  kind: StudySessionKindSchema.default('review'),
  start_at: z.string().datetime({ message: 'Waktu mulai harus dalam format ISO 8601' }),
  duration_minutes: z.number().int().min(5).max(480),
  course_id: z.string().uuid().optional(),
  material_id: z.string().uuid().optional(),
  notes: z.string().optional(),
})
export type CreateManualSessionDto = z.infer<typeof CreateManualSessionSchema>

export const UpdateStudySessionSchema = z.object({
  title: z.string().min(1).optional(),
  notes: z.string().optional(),
  kind: StudySessionKindSchema.optional(),
  start_at: z.string().datetime().optional(),
  duration_minutes: z.number().int().min(5).max(480).optional(),
})
export type UpdateStudySessionDto = z.infer<typeof UpdateStudySessionSchema>

export const ApprovePlanSchema = z.object({
  force: z.boolean().optional().default(false),
})
export type ApprovePlanDto = z.infer<typeof ApprovePlanSchema>

/**
 * =====================================================================
 * Tugas (Tasks)
 * =====================================================================
 */
export const CreateTaskSchema = z.object({
  title: z.string().min(1, 'Judul tugas tidak boleh kosong'),
  description: z.string().optional(),
  kind: TaskKindSchema.default('assignment'),
  due_at: z.string().datetime().optional(),
  priority: TaskPrioritySchema.optional(),
  estimated_minutes: z.number().int().min(5).max(1440).optional(),
  course_id: z.string().uuid().optional(),
})
export type CreateTaskDto = z.infer<typeof CreateTaskSchema>

export const UpdateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  kind: TaskKindSchema.optional(),
  due_at: z.string().datetime().nullable().optional(),
  priority: TaskPrioritySchema.nullable().optional(),
  status: TaskStatusSchema.optional(),
  estimated_minutes: z.number().int().min(5).max(1440).optional(),
  course_id: z.string().uuid().nullable().optional(),
})
export type UpdateTaskDto = z.infer<typeof UpdateTaskSchema>

