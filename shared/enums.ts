import { z } from 'zod'

/**
 * =====================================================================
 * Shared Enums & Constants
 * Sinkron dengan Lampiran A (Kamus Label UI) & SQL CHECK Constraints
 * =====================================================================
 */

// 1. Status Materi
export const MATERIAL_STATUSES = [
  'uploading',
  'queued',
  'processing',
  'ready',
  'failed',
] as const
export type MaterialStatus = (typeof MATERIAL_STATUSES)[number]
export const MaterialStatusSchema = z.enum(MATERIAL_STATUSES)

// 2. Status Alur Kerja (Workflow Run)
export const WORKFLOW_RUN_STATUSES = [
  'planning',
  'awaiting_plan_approval',
  'queued',
  'running',
  'paused',
  'awaiting_review',
  'completed',
  'failed',
  'cancelled',
] as const
export type WorkflowRunStatus = (typeof WORKFLOW_RUN_STATUSES)[number]
export const WorkflowRunStatusSchema = z.enum(WORKFLOW_RUN_STATUSES)

// 3. Status Langkah Alur Kerja (Workflow Step)
export const WORKFLOW_STEP_STATUSES = [
  'pending',
  'running',
  'succeeded',
  'failed',
  'skipped',
  'removed',
] as const
export type WorkflowStepStatus = (typeof WORKFLOW_STEP_STATUSES)[number]
export const WorkflowStepStatusSchema = z.enum(WORKFLOW_STEP_STATUSES)

// 4. Status Dokumen Hasil (Artifact)
export const ARTIFACT_STATUSES = [
  'generating',
  'ready',
  'needs_review',
  'failed',
] as const
export type ArtifactStatus = (typeof ARTIFACT_STATUSES)[number]
export const ArtifactStatusSchema = z.enum(ARTIFACT_STATUSES)

// 5. Jenis Dokumen Hasil (Artifact Type)
export const ARTIFACT_TYPES = [
  'document_summary',
  'key_concepts',
  'study_notes',
  'practice_quiz',
  'study_plan',
] as const
export type ArtifactType = (typeof ARTIFACT_TYPES)[number]
export const ArtifactTypeSchema = z.enum(ARTIFACT_TYPES)

// 6. Status Sesi Belajar
export const STUDY_SESSION_STATUSES = [
  'proposed',
  'scheduled',
  'in_progress',
  'completed',
  'skipped',
  'missed',
] as const
export type StudySessionStatus = (typeof STUDY_SESSION_STATUSES)[number]
export const StudySessionStatusSchema = z.enum(STUDY_SESSION_STATUSES)

// 7. Jenis Sesi Belajar
export const STUDY_SESSION_KINDS = [
  'review',
  'quiz',
  'recall',
  'reading',
  'other',
] as const
export type StudySessionKind = (typeof STUDY_SESSION_KINDS)[number]
export const StudySessionKindSchema = z.enum(STUDY_SESSION_KINDS)

// 8. Status Rencana Belajar
export const STUDY_PLAN_STATUSES = ['draft', 'approved'] as const
export type StudyPlanStatus = (typeof STUDY_PLAN_STATUSES)[number]
export const StudyPlanStatusSchema = z.enum(STUDY_PLAN_STATUSES)

// 9. Prioritas Tugas
export const TASK_PRIORITIES = ['high', 'medium', 'low'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]
export const TaskPrioritySchema = z.enum(TASK_PRIORITIES)

// 10. Jenis Tugas
export const TASK_KINDS = [
  'assignment',
  'quiz',
  'exam',
  'project',
  'revision',
  'other',
] as const
export type TaskKind = (typeof TASK_KINDS)[number]
export const TaskKindSchema = z.enum(TASK_KINDS)

// 11. Status Tugas
export const TASK_STATUSES = ['todo', 'in_progress', 'done'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]
export const TaskStatusSchema = z.enum(TASK_STATUSES)

// 12. Waktu Belajar Pilihan
export const PREFERRED_TIMES = ['morning', 'afternoon', 'evening'] as const
export type PreferredTime = (typeof PREFERRED_TIMES)[number]
export const PreferredTimeSchema = z.enum(PREFERRED_TIMES)

// 13. Hari ISO (1=Senin s.d. 7=Minggu)
export const ISO_DAYS = [1, 2, 3, 4, 5, 6, 7] as const
export type IsoDay = (typeof ISO_DAYS)[number]
export const IsoDaySchema = z.number().int().min(1).max(7)

// 14. Katalog Agen
export const AGENT_IDS = [
  'research',
  'analysis',
  'study_assistant',
  'quiz_maker',
  'planner',
  'quality_review',
] as const
export type AgentId = (typeof AGENT_IDS)[number]
export const AgentIdSchema = z.enum(AGENT_IDS)

// 15. Status Progres Belajar
export const PROGRESS_STATUSES = [
  'ahead',
  'on_track',
  'behind',
  'no_plan',
] as const
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number]
export const ProgressStatusSchema = z.enum(PROGRESS_STATUSES)

// 16. Kode Review Flag
export const REVIEW_FLAG_CODES = [
  'answer_not_in_source',
  'exceeds_daily_limit',
  'missing_citation',
  'low_confidence',
  'overlapping_sessions',
] as const
export type ReviewFlagCode = (typeof REVIEW_FLAG_CODES)[number]
export const ReviewFlagCodeSchema = z.enum(REVIEW_FLAG_CODES)

// 17. Status Review Flag
export const REVIEW_FLAG_STATUSES = ['open', 'resolved', 'dismissed'] as const
export type ReviewFlagStatus = (typeof REVIEW_FLAG_STATUSES)[number]
export const ReviewFlagStatusSchema = z.enum(REVIEW_FLAG_STATUSES)

// 18. Target Type Review Flag
export const REVIEW_FLAG_TARGET_TYPES = [
  'quiz_question',
  'study_session',
  'key_concept',
  'artifact',
] as const
export type ReviewFlagTargetType = (typeof REVIEW_FLAG_TARGET_TYPES)[number]
export const ReviewFlagTargetTypeSchema = z.enum(REVIEW_FLAG_TARGET_TYPES)

// 19. Format Ekspor
export const EXPORT_FORMATS = ['markdown', 'pdf', 'docx', 'csv', 'json'] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]
export const ExportFormatSchema = z.enum(EXPORT_FORMATS)

// 20. Status Ekspor
export const EXPORT_STATUSES = ['pending', 'processing', 'ready', 'failed'] as const
export type ExportStatus = (typeof EXPORT_STATUSES)[number]
export const ExportStatusSchema = z.enum(EXPORT_STATUSES)

/**
 * =====================================================================
 * Lampiran A: Kamus Label UI
 * Digunakan klien untuk menerjemahkan kode status/enum ke Bahasa Indonesia.
 * =====================================================================
 */
export const UI_LABELS = {
  material_status: {
    uploading: 'Mengunggah',
    queued: 'Antre',
    processing: 'Menganalisis',
    ready: 'Siap',
    failed: 'Gagal',
  },
  workflow_run_status: {
    planning: 'Menyusun rencana',
    awaiting_plan_approval: 'Menunggu persetujuan',
    queued: 'Dalam antrean',
    running: 'Berjalan',
    paused: 'Dijeda',
    awaiting_review: 'Perlu ditinjau',
    completed: 'Selesai',
    failed: 'Gagal',
    cancelled: 'Dihentikan',
  },
  artifact_status: {
    generating: 'Dibuat…',
    ready: 'Siap',
    needs_review: 'Perlu ditinjau',
    failed: 'Gagal',
  },
  artifact_type: {
    document_summary: 'Ringkasan Dokumen',
    summary: 'Ringkasan Dokumen',
    key_concepts: 'Konsep Kunci',
    study_notes: 'Catatan Belajar',
    practice_quiz: 'Kuis Latihan',
    study_plan: 'Rencana Belajar yang Disarankan',
  },
  study_session_status: {
    proposed: 'Draf',
    scheduled: 'Akan datang',
    in_progress: 'Berjalan',
    completed: 'Selesai',
    skipped: 'Dilewati',
    missed: 'Terlewat',
  },
  study_plan_status: {
    draft: 'Draf — menunggu persetujuan',
    approved: 'Disetujui',
  },
  task_priority: {
    high: 'Tinggi',
    medium: 'Sedang',
    low: 'Rendah',
  },
  task_kind: {
    assignment: 'Tugas',
    quiz: 'Kuis',
    exam: 'Ujian',
    project: 'Proyek',
    revision: 'Revisi',
    other: 'Lainnya',
  },
  study_session_kind: {
    review: 'Revisi',
    quiz: 'Kuis',
    recall: 'Ulang konsep',
    reading: 'Membaca',
    other: 'Lainnya',
  },
  preferred_time: {
    morning: 'Pagi',
    afternoon: 'Siang',
    evening: 'Malam',
  },
  iso_day: {
    1: 'Senin',
    2: 'Selasa',
    3: 'Rabu',
    4: 'Kamis',
    5: 'Jumat',
    6: 'Sabtu',
    7: 'Minggu',
  },
  agent: {
    research: 'Agen Riset',
    analysis: 'Agen Analisis',
    study_assistant: 'Agen Asisten Belajar',
    quiz_maker: 'Agen Pembuat Kuis',
    planner: 'Agen Perencana',
    quality_review: 'Agen Tinjauan Kualitas',
  },
  progress: {
    ahead: 'Melampaui target',
    on_track: 'Sesuai target',
    behind: 'Perlu dikejar',
    no_plan: 'Belum ada rencana',
  },
} as const

