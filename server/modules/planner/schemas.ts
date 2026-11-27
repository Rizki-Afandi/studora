import { z } from 'zod'

export const SessionKindEnum = z.enum(['review', 'quiz', 'recall', 'reading', 'other'])
export const SessionStatusEnum = z.enum(['proposed', 'scheduled', 'in_progress', 'completed', 'skipped', 'missed'])

export const CreateStudySessionInputSchema = z.object({
  title: z.string().min(1, 'Judul sesi tidak boleh kosong'),
  notes: z.string().optional(),
  kind: SessionKindEnum.default('review'),
  start_at: z.string().datetime({ message: 'Format start_at harus ISO 8601' }),
  duration_minutes: z.number().int().min(5).max(480),
  as_task: z.boolean().default(false),
  course_id: z.string().uuid().optional(),
  material_id: z.string().uuid().optional(),
  quiz_id: z.string().uuid().optional(),
})

export const CreateStudyPlanSchema = z.object({
  title: z.string().min(1, 'Judul rencana tidak boleh kosong'),
  course_id: z.string().uuid().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  daily_limit_minutes: z.number().int().min(15).max(720).optional(),
  sessions: z.array(CreateStudySessionInputSchema).default([]),
}).refine((data) => data.end_date >= data.start_date, {
  message: 'end_date tidak boleh sebelum start_date',
  path: ['end_date'],
})

export const ApproveStudyPlanSchema = z.object({
  force: z.boolean().optional().default(false),
})

export const CompleteSessionSchema = z.object({
  actual_minutes: z.number().int().min(1).max(720).optional(),
})

export const CreateManualStudySessionSchema = z.object({
  title: z.string().min(1, 'Judul sesi tidak boleh kosong'),
  kind: SessionKindEnum.default('review'),
  start_at: z.string().datetime({ message: 'Format start_at harus ISO 8601' }),
  duration_minutes: z.number().int().min(5).max(480),
  course_id: z.string().uuid().optional(),
  material_id: z.string().uuid().optional(),
  notes: z.string().optional(),
})

export const UpdateStudySessionSchema = z.object({
  title: z.string().min(1).optional(),
  notes: z.string().optional(),
  kind: SessionKindEnum.optional(),
  start_at: z.string().datetime().optional(),
  duration_minutes: z.number().int().min(5).max(480).optional(),
})

