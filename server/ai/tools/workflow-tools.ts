import 'server-only'
import { z } from 'zod'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'
import { gateway } from '../gateway'
import { ToolExecutionContext } from './types'
import {
  createWorkflowRun,
  updateRunPlan,
  pauseWorkflowRun,
  resumeWorkflowRun,
  approveRunPlan,
  saveWorkflowResults,
} from '@/server/modules/workflows/service'
import {
  regenerateArtifact,
  createExport,
  resolveReviewFlag,
} from '@/server/modules/artifacts/service'
import { approveStudyPlan } from '@/server/modules/planner/service'
import { LIMITS } from '@/server/config/limits'

// ==========================================
// 1. Tool: start_workflow
// ==========================================
export const startWorkflowSchema = z.object({
  material_ids: z.array(z.string().uuid()).min(1).describe('Daftar ID materi acuan'),
  requested_outputs: z
    .array(z.enum(['summary', 'document_summary', 'study_notes', 'key_concepts', 'practice_quiz', 'study_plan']))
    .min(1)
    .describe('Daftar hasil yang diinginkan'),
  course_id: z.string().uuid().optional().describe('ID mata kuliah (opsional)'),
  goal_text: z.string().optional().describe('Tujuan alur kerja'),
  custom_preferences: z.string().optional().describe('Preferensi khusus'),
  agent_ids: z.array(z.string()).optional().describe('Agen yang dipilih pengguna'),
  quiz_count: z.number().int().min(3).max(30).optional().describe('Jumlah soal kuis yang diminta'),
  template_id: z.string().uuid().optional().describe('ID template alur kerja jika ada'),
})

export async function executeStartWorkflow(
  args: z.infer<typeof startWorkflowSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'start_workflow',
    riskClass: 'create',
    args,
    schema: startWorkflowSchema,
    resolveTargets: async (a, userId) => {
      const materials = await prisma.material.findMany({
        where: { id: { in: a.material_ids }, userId, deletedAt: null },
        select: { id: true, title: true },
      })
      if (materials.length !== a.material_ids.length) {
        throw AppError.notFound('Satu atau lebih materi tidak ditemukan atau bukan milik Anda.')
      }
      return materials.map((m) => ({
        entityType: 'material' as const,
        id: m.id,
        title: m.title,
      }))
    },
    buildPreview: async (a, targets) => ({
      summary: `Memulai alur kerja dengan ${targets.length} materi acuan untuk menghasilkan ${a.requested_outputs.join(', ')}`,
      targetCount: targets.length,
      items: targets.map((t) => ({ id: t.id, label: t.title || t.id })),
    }),
    executeDirect: async (a, userId) => {
      const run = await createWorkflowRun(userId, {
        material_ids: a.material_ids,
        requested_outputs: a.requested_outputs,
        course_id: a.course_id || null,
        goal_text: a.goal_text || `Menghasilkan ${a.requested_outputs.join(', ')}`,
        custom_preferences: a.custom_preferences || null,
        agent_ids: a.agent_ids,
        options: a.quiz_count ? { quiz_count: a.quiz_count } : undefined,
        template_id: a.template_id || null,
        origin: 'assistant',
        thread_id: ctx.threadId,
      })

      const steps = await prisma.workflowStep.findMany({
        where: { runId: run.id },
        orderBy: { position: 'asc' },
        select: { id: true, position: true, agentId: true, title: true, isRemovable: true },
      })

      return {
        result: {
          success: true,
          run: {
            id: run.id,
            title: run.title,
            status: run.status,
            progress_pct: run.progressPct,
            steps,
          },
        },
      }
    },
  })
}

// ==========================================
// 2. Tool: update_workflow_plan
// ==========================================
export const updateWorkflowPlanSchema = z.object({
  run_id: z.string().uuid().describe('ID alur kerja'),
  remove_step_ids: z.array(z.string().uuid()).optional().describe('Daftar ID langkah yang ingin dihapus'),
  step_order: z.array(z.string().uuid()).optional().describe('Urutan ID langkah baru'),
  requested_outputs: z.array(z.string()).optional().describe('Daftar hasil yang diinginkan'),
})

export async function executeUpdateWorkflowPlan(
  args: z.infer<typeof updateWorkflowPlanSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'update_workflow_plan',
    riskClass: 'update',
    args,
    schema: updateWorkflowPlanSchema,
    resolveTargets: async (a, userId) => {
      const run = await prisma.workflowRun.findFirst({
        where: { id: a.run_id, userId, deletedAt: null },
        select: { id: true, title: true },
      })
      if (!run) throw AppError.notFound('Alur kerja tidak ditemukan.')
      return [{ entityType: 'workflow_run' as const, id: run.id, title: run.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Memperbarui langkah rencana alur kerja "${targets[0]?.title || a.run_id}"`,
      targetCount: 1,
      items: [{ id: a.run_id, label: targets[0]?.title || a.run_id }],
    }),
    executeDirect: async (a, userId) => {
      const updated = await updateRunPlan(userId, a.run_id, {
        remove_step_ids: a.remove_step_ids,
        step_order: a.step_order,
        requested_outputs: a.requested_outputs,
      })
      return {
        result: {
          success: true,
          run_id: a.run_id,
          steps: updated?.steps || [],
        },
      }
    },
  })
}

// ==========================================
// 3. Tool: pause_workflow
// ==========================================
export const pauseWorkflowSchema = z.object({
  run_id: z.string().uuid().describe('ID alur kerja yang sedang berjalan'),
})

export async function executePauseWorkflow(
  args: z.infer<typeof pauseWorkflowSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'pause_workflow',
    riskClass: 'update',
    args,
    schema: pauseWorkflowSchema,
    resolveTargets: async (a, userId) => {
      const run = await prisma.workflowRun.findFirst({
        where: { id: a.run_id, userId, deletedAt: null },
        select: { id: true, title: true },
      })
      if (!run) throw AppError.notFound('Alur kerja tidak ditemukan.')
      return [{ entityType: 'workflow_run' as const, id: run.id, title: run.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Menjeda eksekusi alur kerja "${targets[0]?.title || a.run_id}"`,
      targetCount: 1,
      items: [{ id: a.run_id, label: targets[0]?.title || a.run_id }],
    }),
    executeDirect: async (a, userId) => {
      const run = await pauseWorkflowRun(userId, a.run_id)
      return {
        result: {
          success: true,
          run_id: run.id,
          status: run.status,
        },
      }
    },
  })
}

// ==========================================
// 4. Tool: resume_workflow
// ==========================================
export const resumeWorkflowSchema = z.object({
  run_id: z.string().uuid().describe('ID alur kerja yang sedang dijeda'),
})

export async function executeResumeWorkflow(
  args: z.infer<typeof resumeWorkflowSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'resume_workflow',
    riskClass: 'update',
    args,
    schema: resumeWorkflowSchema,
    resolveTargets: async (a, userId) => {
      const run = await prisma.workflowRun.findFirst({
        where: { id: a.run_id, userId, deletedAt: null },
        select: { id: true, title: true },
      })
      if (!run) throw AppError.notFound('Alur kerja tidak ditemukan.')
      return [{ entityType: 'workflow_run' as const, id: run.id, title: run.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Melanjutkan kembali alur kerja "${targets[0]?.title || a.run_id}"`,
      targetCount: 1,
      items: [{ id: a.run_id, label: targets[0]?.title || a.run_id }],
    }),
    executeDirect: async (a, userId) => {
      const run = await resumeWorkflowRun(userId, a.run_id)
      return {
        result: {
          success: true,
          run_id: run.id,
          status: run.status,
        },
      }
    },
  })
}

// ==========================================
// 5. Tool: regenerate_artifact
// ==========================================
export const regenerateArtifactSchema = z.object({
  artifact_id: z.string().uuid().describe('ID hasil/artifact yang ingin dibuat ulang'),
  instruction: z.string().optional().describe('Instruksi tambahan untuk penyesuaian'),
})

export async function executeRegenerateArtifact(
  args: z.infer<typeof regenerateArtifactSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'regenerate_artifact',
    riskClass: 'create',
    args,
    schema: regenerateArtifactSchema,
    resolveTargets: async (a, userId) => {
      const artifact = await prisma.artifact.findFirst({
        where: { id: a.artifact_id, userId, deletedAt: null },
        select: { id: true, title: true },
      })
      if (!artifact) throw AppError.notFound('Hasil tidak ditemukan.')
      return [{ entityType: 'artifact' as const, id: artifact.id, title: artifact.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Membuat ulang hasil "${targets[0]?.title || a.artifact_id}"${a.instruction ? `: "${a.instruction}"` : ''}`,
      targetCount: 1,
      items: [{ id: a.artifact_id, label: targets[0]?.title || a.artifact_id }],
    }),
    executeDirect: async (a, userId) => {
      const childRun = await regenerateArtifact(userId, a.artifact_id, {
        instruction: a.instruction,
      })
      return {
        result: {
          success: true,
          child_run_id: childRun.id,
          title: childRun.title,
          status: childRun.status,
        },
      }
    },
  })
}

// ==========================================
// 6. Tool: export_artifact
// ==========================================
export const exportArtifactSchema = z.object({
  artifact_id: z.string().uuid().describe('ID hasil/artifact yang ingin diekspor'),
  format: z.enum(['md', 'pdf', 'docx', 'csv']).describe('Format ekspor'),
})

export async function executeExportArtifact(
  args: z.infer<typeof exportArtifactSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'export_artifact',
    riskClass: 'create',
    args,
    schema: exportArtifactSchema,
    resolveTargets: async (a, userId) => {
      const artifact = await prisma.artifact.findFirst({
        where: { id: a.artifact_id, userId, deletedAt: null },
        select: { id: true, title: true },
      })
      if (!artifact) throw AppError.notFound('Hasil tidak ditemukan.')
      return [{ entityType: 'artifact' as const, id: artifact.id, title: artifact.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Mengekspor hasil "${targets[0]?.title || a.artifact_id}" ke format ${a.format.toUpperCase()}`,
      targetCount: 1,
      items: [{ id: a.artifact_id, label: targets[0]?.title || a.artifact_id }],
    }),
    executeDirect: async (a, userId) => {
      const exp = await createExport(userId, a.artifact_id, a.format)
      return {
        result: {
          success: true,
          export_id: exp.id,
          format: a.format,
          status: exp.status,
        },
      }
    },
  })
}

// ==========================================
// 7. Tool: save_chat_answer_as_note (§10.2)
// ==========================================
export const saveChatAnswerAsNoteSchema = z.object({
  title: z.string().min(1).max(200).describe('Judul catatan studi'),
  content: z.string().min(1).describe('Isi catatan studi dalam format Markdown'),
  course_id: z.string().uuid().optional().describe('ID mata kuliah terkait (opsional)'),
})

export async function executeSaveChatAnswerAsNote(
  args: z.infer<typeof saveChatAnswerAsNoteSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'save_chat_answer_as_note',
    riskClass: 'create',
    args,
    schema: saveChatAnswerAsNoteSchema,
    resolveTargets: async () => [],
    buildPreview: async (a) => ({
      summary: `Menyimpan jawaban chat sebagai catatan belajar: "${a.title}"`,
      targetCount: 1,
      items: [{ id: 'new', label: a.title, details: `${a.content.slice(0, 80)}...` }],
    }),
    executeDirect: async (a, userId) => {
      const noteArtifact = await prisma.$transaction(async (tx) => {
        const artifact = await tx.artifact.create({
          data: {
            userId,
            courseId: a.course_id || null,
            title: a.title,
            type: 'document_summary',
            status: 'ready',
            isSaved: true,
            savedAt: new Date(),
          },
        })

        await tx.artifactVersion.create({
          data: {
            artifactId: artifact.id,
            version: 1,
            source: 'agent',
            content: { markdown: a.content, text: a.content },
          },
        })

        return artifact
      })

      return {
        result: {
          success: true,
          note_id: noteArtifact.id,
          title: noteArtifact.title,
          is_saved: noteArtifact.isSaved,
        },
      }
    },
  })
}

// ==========================================
// 8. Tool: approve_workflow_plan (Gate)
// ==========================================
export const approveWorkflowPlanSchema = z.object({
  run_id: z.string().uuid().describe('ID alur kerja yang disetujui'),
})

export async function executeApproveWorkflowPlan(
  args: z.infer<typeof approveWorkflowPlanSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'approve_workflow_plan',
    riskClass: 'gate',
    args,
    schema: approveWorkflowPlanSchema,
    resolveTargets: async (a, userId) => {
      const run = await prisma.workflowRun.findFirst({
        where: { id: a.run_id, userId, deletedAt: null },
        select: { id: true, title: true },
      })
      if (!run) throw AppError.notFound('Alur kerja tidak ditemukan.')
      return [{ entityType: 'workflow_run' as const, id: run.id, title: run.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Menyetujui rencana dan memulai eksekusi alur kerja "${targets[0]?.title || a.run_id}"`,
      targetCount: 1,
      items: [{ id: a.run_id, label: targets[0]?.title || a.run_id }],
    }),
    executeDirect: async (a, userId) => {
      const run = await approveRunPlan(userId, a.run_id)
      return {
        result: {
          success: true,
          run_id: run.id,
          status: run.status,
        },
      }
    },
  })
}

// ==========================================
// 9. Tool: save_workflow_results (Gate)
// ==========================================
export const saveWorkflowResultsSchema = z.object({
  run_id: z.string().uuid().describe('ID alur kerja yang hasilnya ingin disimpan'),
  force: z.boolean().optional().describe('Catatan tinjauan tetap harus diselesaikan sebelum hasil disimpan'),
})

export async function executeSaveWorkflowResults(
  args: z.infer<typeof saveWorkflowResultsSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'save_workflow_results',
    riskClass: 'gate',
    args,
    schema: saveWorkflowResultsSchema,
    resolveTargets: async (a, userId) => {
      const run = await prisma.workflowRun.findFirst({
        where: { id: a.run_id, userId, deletedAt: null },
        select: { id: true, title: true, openReviewCount: true },
      })
      if (!run) throw AppError.notFound('Alur kerja tidak ditemukan.')
      return [
        {
          entityType: 'workflow_run' as const,
          id: run.id,
          title: run.title,
        },
      ]
    },
    buildPreview: async (a, targets) => ({
      summary: `Menyimpan seluruh hasil alur kerja "${targets[0]?.title || a.run_id}" ke pustaka permanen`,
      targetCount: 1,
      items: [{ id: a.run_id, label: targets[0]?.title || a.run_id }],
    }),
    executeDirect: async (a, userId) => {
      const savedRun = await saveWorkflowResults(userId, a.run_id)
      return {
        result: {
          success: true,
          run_id: savedRun.id,
          saved: savedRun.saved,
        },
      }
    },
  })
}

// ==========================================
// 10. Tool: approve_study_plan (Gate)
// ==========================================
export const approveStudyPlanSchema = z.object({
  plan_id: z.string().uuid().describe('ID rencana belajar yang ingin disetujui'),
  force: z.boolean().optional().describe('Jadwal yang melanggar batas harian tetap memerlukan penyesuaian'),
})

export async function executeApproveStudyPlan(
  args: z.infer<typeof approveStudyPlanSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'approve_study_plan',
    riskClass: 'gate',
    args,
    schema: approveStudyPlanSchema,
    resolveTargets: async (a, userId) => {
      const plan = await prisma.studyPlan.findFirst({
        where: { id: a.plan_id, userId },
        select: { id: true, title: true },
      })
      if (!plan) throw AppError.notFound('Rencana belajar tidak ditemukan.')
      return [{ entityType: 'study_plan' as const, id: plan.id, title: plan.title }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Menyetujui dan mengaktifkan jadwal sesi pada "${targets[0]?.title || a.plan_id}"`,
      targetCount: 1,
      items: [{ id: a.plan_id, label: targets[0]?.title || a.plan_id }],
    }),
    executeDirect: async (a, userId) => {
      const approved = await approveStudyPlan(userId, a.plan_id, false)
      return {
        result: {
          success: true,
          plan_id: approved.plan.id,
          status: approved.plan.status,
          tasks_created: approved.tasks_created,
        },
      }
    },
  })
}

// ==========================================
// 11. Tool: resolve_review_flags (Gate)
// ==========================================
export const resolveReviewFlagsSchema = z.object({
  flag_id: z.string().uuid().describe('ID catatan tinjauan yang ingin diselesaikan'),
  action: z.enum(['accept', 'edit', 'dismiss']).describe('Tindakan terhadap catatan tinjauan'),
  note: z.string().optional().describe('Catatan penyelesaian (opsional)'),
})

export async function executeResolveReviewFlags(
  args: z.infer<typeof resolveReviewFlagsSchema>,
  ctx: ToolExecutionContext,
  toolCallId?: string
) {
  return gateway.run({
    userId: ctx.userId,
    threadId: ctx.threadId,
    toolCallId,
    toolName: 'resolve_review_flags',
    riskClass: 'gate',
    args,
    schema: resolveReviewFlagsSchema,
    resolveTargets: async (a, userId) => {
      const flag = await prisma.reviewFlag.findFirst({
        where: { id: a.flag_id, userId, status: 'open' },
        select: { id: true, message: true },
      })
      if (!flag) throw AppError.notFound('Catatan tinjauan tidak ditemukan atau sudah diselesaikan.')
      return [{ entityType: 'review_flag' as const, id: flag.id, title: flag.message }]
    },
    buildPreview: async (a, targets) => ({
      summary: `Menyelesaikan catatan tinjauan: "${targets[0]?.title || a.flag_id}" (Tindakan: ${a.action})`,
      targetCount: 1,
      items: [{ id: a.flag_id, label: targets[0]?.title || a.flag_id }],
    }),
    executeDirect: async (a, userId) => {
      const resolved = await resolveReviewFlag(userId, a.flag_id, {
        action: a.action,
        note: a.note,
      })
      return {
        result: {
          success: true,
          flag_id: resolved.id,
          status: resolved.status,
          resolution: resolved.resolution,
        },
      }
    },
  })
}

// ==========================================
// 12. Tool: extract_tasks_from_material (§10.3)
// ==========================================
export const extractTasksFromMaterialSchema = z.object({
  material_id: z.string().uuid().describe('ID materi/silabus acuan ekstraksi tugas'),
})

export interface ExtractedTask {
  title: string
  description: string | null
  due_at: string | null // ISO string, or null if no explicit deadline mentioned
  confidence: number // 0..1
  source_quote: string
}

const INDO_MONTHS: Record<string, number> = {
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,
}

function parseExplicitDate(text: string): Date | null {
  // 1. ISO format: YYYY-MM-DD
  const isoMatch = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/)
  if (isoMatch) {
    const d = new Date(`${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}T23:59:59.000Z`)
    if (!isNaN(d.getTime())) return d
  }

  // 2. Format Indonesia: "15 November 2026"
  const indoMatch = text.match(
    /\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})\b/i
  )
  if (indoMatch) {
    const day = parseInt(indoMatch[1], 10)
    const month = INDO_MONTHS[indoMatch[2].toLowerCase()]
    const year = parseInt(indoMatch[3], 10)
    if (month !== undefined) {
      const d = new Date(Date.UTC(year, month, day, 23, 59, 59))
      if (!isNaN(d.getTime())) return d
    }
  }

  // 3. Format DD/MM/YYYY atau DD-MM-YYYY
  const slashMatch = text.match(/\b(\d{1,2})[\/\.-](\d{1,2})[\/\.-](\d{4})\b/)
  if (slashMatch) {
    const day = parseInt(slashMatch[1], 10)
    const month = parseInt(slashMatch[2], 10) - 1
    const year = parseInt(slashMatch[3], 10)
    if (month >= 0 && month < 12 && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(year, month, day, 23, 59, 59))
      if (!isNaN(d.getTime())) return d
    }
  }

  // HARD RULE: Do NOT invent or guess dates! If not explicitly stated, return null.
  return null
}

export async function executeExtractTasksFromMaterial(
  args: z.infer<typeof extractTasksFromMaterialSchema>,
  ctx: ToolExecutionContext
): Promise<{ count: number; tasks: ExtractedTask[] }> {
  const material = await prisma.material.findFirst({
    where: { id: args.material_id, userId: ctx.userId, deletedAt: null },
    include: {
      chunks: {
        orderBy: { chunkIndex: 'asc' },
      },
    },
  })

  if (!material) {
    throw AppError.notFound('Materi silabus tidak ditemukan.')
  }

  const allText = material.chunks.map((c) => c.content).join('\n')
  const lines = allText.split(/\r?\n/)

  const rawTasks: ExtractedTask[] = []

  const taskKeywordRegex =
    /(?:tugas|pekerjaan rumah|pr|assignment|proyek|project|makalah|kuis|quiz|ujian|evaluasi|midterm|uts|uas)\s*(?:\d+|[ivx]+|mandiri|kelompok|akhir)?/i

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const match = line.match(taskKeywordRegex)
    if (match) {
      // 1. Cek tanggal eksplisit pada baris ini terlebih dahulu
      let explicitDate = parseExplicitDate(line)

      // 2. Jika baris ini belum memuat tanggal, periksa baris berikutnya HANYA jika bukan awal item baru
      if (!explicitDate && lines[i + 1]) {
        const nextLine = lines[i + 1].trim()
        const isNextTask = /^\d+[\.\)]|^(?:tugas|assignment|proyek|kuis|ujian)\b/i.test(nextLine)
        if (!isNextTask) {
          explicitDate = parseExplicitDate(nextLine)
        }
      }

      let confidence = 0.75
      if (explicitDate) confidence += 0.2
      if (/wajib|dikumpulkan|batas waktu|deadline|due|pengumpulan/i.test(line)) {
        confidence += 0.05
      }

      let title = line
        .replace(/^[-*•\d.)\s]+/, '')
        .replace(/(?:deadline|tenggat|dikumpulkan|batas waktu):?.*$/i, '')
        .replace(/[(\s\-:,]+$/, '')
        .trim()

      if (title.length < 3) {
        title = `Tugas: ${match[0].trim()}`
      }

      rawTasks.push({
        title: title.slice(0, 150),
        description: line.length > title.length ? line.slice(0, 250) : null,
        due_at: explicitDate ? explicitDate.toISOString() : null,
        confidence: Math.min(confidence, 1.0),
        source_quote: line.slice(0, 200),
      })
    }
  }

  const deduped: ExtractedTask[] = []
  const seenTitles = new Set<string>()

  for (const t of rawTasks) {
    const normalizedKey = t.title.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (!seenTitles.has(normalizedKey) && t.confidence >= 0.6) {
      seenTitles.add(normalizedKey)
      deduped.push(t)
    }
  }

  return {
    count: deduped.length,
    tasks: deduped,
  }
}

// ==========================================
// 13. Tool: propose_study_slots (§10.4)
// ==========================================
export const proposeStudySlotsSchema = z.object({
  daily_limit_minutes: z.number().int().min(15).max(480).optional().describe('Batas waktu belajar harian dalam menit'),
  plan_days: z.number().int().min(1).max(30).default(3).optional().describe('Jumlah hari rencana belajar'),
  preferred_time: z
    .enum(['morning', 'afternoon', 'evening'])
    .default('morning')
    .optional()
    .describe('Waktu belajar yang disukai'),
  session_duration_minutes: z.number().int().min(15).max(180).default(60).optional().describe('Durasi tiap sesi'),
  topics: z.array(z.string()).optional().describe('Daftar topik yang ingin dicakup'),
})

export interface ProposedStudySlot {
  title: string
  kind: 'review' | 'deep_dive' | 'practice' | 'quiz' | 'revision'
  day_offset: number
  start_at: string
  duration_minutes: number
  as_task: boolean
  deliverable?: string
}

export async function executeProposeStudySlots(
  args: z.infer<typeof proposeStudySlotsSchema>,
  ctx: ToolExecutionContext
): Promise<{
  title: string
  plan_days: number
  daily_limit_minutes: number
  total_sessions: number
  total_minutes: number
  sessions: ProposedStudySlot[]
}> {
  const studyPref = await prisma.studyPreference.findUnique({
    where: { userId: ctx.userId },
  })

  const planDays = args.plan_days || 3
  const dailyLimit = args.daily_limit_minutes || studyPref?.dailyLimitMinutes || 120
  const sessionMinutes = Math.min(args.session_duration_minutes || 60, dailyLimit)
  const preferredTime =
    args.preferred_time || (studyPref?.preferredTime as 'morning' | 'afternoon' | 'evening') || 'morning'

  const startTimeStr = LIMITS.planner.windows[preferredTime] || '08:00'
  const [startHour, startMin] = startTimeStr.split(':').map(Number)

  const sessions: ProposedStudySlot[] = []
  const now = new Date()

  for (let day = 0; day < planDays; day++) {
    const targetDate = new Date(now)
    targetDate.setDate(targetDate.getDate() + day + 1)
    targetDate.setHours(startHour, startMin, 0, 0)

    let kind: 'review' | 'deep_dive' | 'practice' | 'quiz' | 'revision' = 'review'
    let title = `Sesi Hari ${day + 1}: Pemahaman Konsep Utama`

    if (args.topics && args.topics[day]) {
      title = `Sesi Hari ${day + 1}: ${args.topics[day]}`
      kind = day === planDays - 1 ? 'quiz' : 'deep_dive'
    } else {
      if (day === 0) {
        kind = 'review'
        title = `Sesi Hari 1: Pemahaman Konsep Utama & Teori`
      } else if (day === planDays - 1) {
        kind = 'quiz'
        title = `Sesi Hari ${day + 1}: Evaluasi Mandiri & Simulasi Kuis`
      } else {
        kind = 'practice'
        title = `Sesi Hari ${day + 1}: Analisis Studi Kasus & Pemecahan Masalah`
      }
    }

    // STRICT INVARIANT: Total duration per day MUST NEVER exceed dailyLimit
    const assignedDuration = Math.min(sessionMinutes, dailyLimit)

    sessions.push({
      title,
      kind,
      day_offset: day,
      start_at: targetDate.toISOString(),
      duration_minutes: assignedDuration,
      as_task: kind === 'quiz',
      deliverable: kind === 'quiz' ? 'Menyelesaikan kuis evaluasi' : undefined,
    })
  }

  const totalMinutes = sessions.reduce((acc, s) => acc + s.duration_minutes, 0)

  return {
    title: `Rencana Belajar Terstruktur (${planDays} Hari)`,
    plan_days: planDays,
    daily_limit_minutes: dailyLimit,
    total_sessions: sessions.length,
    total_minutes: totalMinutes,
    sessions,
  }
}
