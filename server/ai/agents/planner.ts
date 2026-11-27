import 'server-only'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { AgentRunner, AgentContext } from './types'
import * as prompt from '../prompts/planner'
import { LIMITS } from '@/server/config/limits'

const SessionSlotSchema = z.object({
  title: z.string(),
  kind: z.enum(['review', 'quiz', 'recall', 'reading', 'other']),
  day_offset: z.number(),
  start_at: z.string(),
  duration_minutes: z.number(),
  as_task: z.boolean(),
  deliverable: z.string().optional(),
})

export const PlannerOutputSchema = z.object({
  title: z.string(),
  plan_days: z.number(),
  daily_limit_minutes: z.number(),
  sessions: z.array(SessionSlotSchema),
})

export type PlannerOutput = z.infer<typeof PlannerOutputSchema>

export const plannerAgent: AgentRunner<PlannerOutput> = {
  id: 'planner',
  promptVersion: prompt.version,
  outputSchema: PlannerOutputSchema,

  async run(ctx: AgentContext): Promise<PlannerOutput> {
    await ctx.emit('Agen Perencana: menghitung slot waktu dan menyusun agenda belajar...')

    const planDays = Number(ctx.settings.options.plan_days) || 3
    const sessionMinutes = Number(ctx.settings.preferences?.sessionMinutes) || 60
    const dailyLimit = Number(ctx.settings.preferences?.dailyLimitMinutes) || 120
    const preferredTime = (ctx.settings.preferences?.preferredTime || 'morning') as 'morning' | 'afternoon' | 'evening'
    const startTimeStr = LIMITS.planner.windows[preferredTime] || '08:00'
    const [startHour, startMin] = startTimeStr.split(':').map(Number)

    const matTitle = ctx.materials[0]?.title || 'Materi Perkuliahan'
    const analysisInput = ctx.inputs.analysis as { concepts?: Array<{ term: string }> } | undefined
    const conceptTerms = analysisInput?.concepts?.map((c) => c.term) || []

    const sessions: z.infer<typeof SessionSlotSchema>[] = []
    const now = new Date()

    for (let day = 0; day < planDays; day++) {
      const targetDate = new Date(now)
      targetDate.setDate(targetDate.getDate() + day + 1)
      targetDate.setHours(startHour, startMin, 0, 0)

      let kind: 'review' | 'quiz' | 'recall' | 'reading' | 'other' = 'review'
      const topicName = conceptTerms[day] || (day === 0 ? 'Konsep Inti' : day === planDays - 1 ? 'Evaluasi Mandiri' : 'Studi Kasus & Latihan')
      let title = `Sesi Hari ${day + 1}: Tinjauan ${topicName}`

      if (day === 0) {
        kind = 'review'
        title = `Sesi Hari 1: Pemahaman ${topicName} (${matTitle})`
      } else if (day === planDays - 1) {
        kind = 'quiz'
        title = `Sesi Hari ${day + 1}: Evaluasi Kuis Pemahaman (${matTitle})`
      } else {
        kind = 'recall'
        title = `Sesi Hari ${day + 1}: Praktik & Implementasi ${topicName} (${matTitle})`
      }

      sessions.push({
        title,
        kind,
        day_offset: day,
        start_at: targetDate.toISOString(),
        duration_minutes: Math.min(sessionMinutes, dailyLimit),
        as_task: kind === 'quiz',
        deliverable: kind === 'quiz' ? `Menyelesaikan kuis evaluasi ${matTitle}` : `Meringkas dan mempraktikkan konsep ${topicName}`,
      })
    }

    await ctx.emit(`Agen Perencana: rencana belajar selesai dirancang untuk ${planDays} hari (${matTitle}).`)

    return {
      title: `Rencana Belajar: ${matTitle} (${planDays} Hari)`,
      plan_days: planDays,
      daily_limit_minutes: dailyLimit,
      sessions,
    }
  },

  async persist(ctx: AgentContext, out: PlannerOutput, tx): Promise<void> {
    // 1. Save step output
    await tx.workflowStepOutput.upsert({
      where: {
        stepId: ctx.stepId,
      },
      update: { data: out as unknown as Prisma.InputJsonValue },
      create: {
        stepId: ctx.stepId,
        data: out as unknown as Prisma.InputJsonValue,
      },
    })

    // 2. Delete old draft study plan artifact
    const existing = await tx.artifact.findFirst({
      where: { runId: ctx.runId, type: 'study_plan', isSaved: false },
    })
    if (existing) {
      const plan = await tx.studyPlan.findFirst({ where: { artifactId: existing.id } })
      if (plan) {
        await tx.studySession.deleteMany({ where: { planId: plan.id } })
        await tx.studyPlan.delete({ where: { id: plan.id } })
      }
      await tx.artifact.delete({ where: { id: existing.id } })
    }

    // 3. Create artifact
    const artifact = await tx.artifact.create({
      data: {
        userId: ctx.userId,
        runId: ctx.runId,
        courseId: ctx.courseId,
        title: out.title,
        type: 'study_plan',
        status: 'ready',
        isSaved: false,
      },
    })

    // 4. Create study_plan
    const startDate = out.sessions[0]?.start_at ? new Date(out.sessions[0].start_at) : new Date()
    const lastSession = out.sessions[out.sessions.length - 1]
    const endDate = lastSession?.start_at ? new Date(lastSession.start_at) : new Date()

    const plan = await tx.studyPlan.create({
      data: {
        artifactId: artifact.id,
        userId: ctx.userId,
        courseId: ctx.courseId,
        title: out.title,
        status: 'draft',
        startDate,
        endDate,
        dailyLimitMinutes: out.daily_limit_minutes,
      },
    })

    // 5. Create study_sessions
    for (const s of out.sessions) {
      await tx.studySession.create({
        data: {
          planId: plan.id,
          userId: ctx.userId,
          courseId: ctx.courseId,
          title: s.title,
          kind: s.kind,
          startAt: new Date(s.start_at),
          durationMinutes: s.duration_minutes,
          status: 'proposed',
          asTask: s.as_task,
        },
      })
    }
  },
}
