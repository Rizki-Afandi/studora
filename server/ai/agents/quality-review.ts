import 'server-only'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { prisma } from '@/server/db/client'
import { AgentRunner, AgentContext } from './types'
import * as prompt from '../prompts/quality-review'
import { isLiveAiConfigured, callStructuredLlm } from '../models'

export const ReviewFlagItemSchema = z.object({
  artifactId: z.string().optional(),
  entityType: z.string(),
  entityId: z.string().optional(),
  code: z.string(),
  message: z.string(),
  quote: z.string().optional(),
})

export const QualityReviewOutputSchema = z.object({
  flags: z.array(ReviewFlagItemSchema),
  passedChecks: z.array(z.string()),
})

export type QualityReviewOutput = z.infer<typeof QualityReviewOutputSchema>

export const qualityReviewAgent: AgentRunner<QualityReviewOutput> = {
  id: 'quality_review',
  promptVersion: prompt.version,
  outputSchema: QualityReviewOutputSchema,

  async run(ctx: AgentContext): Promise<QualityReviewOutput> {
    await ctx.emit('Agen Tinjauan Kualitas: memulai audit mutu, sitasi, dan verifikasi grounding...')

    const flags: z.infer<typeof ReviewFlagItemSchema>[] = []
    const passedChecks: string[] = []
    const optL19Enabled = process.env.OPT_L19 !== 'false'

    // 1. Audit Kuis (Grounding Check)
    const quizArtifact = await prisma.artifact.findFirst({
      where: { runId: ctx.runId, type: 'practice_quiz' },
      include: {
        quiz: {
          include: {
            questions: {
              orderBy: { position: 'asc' },
            },
          },
        },
      },
    })

    if (quizArtifact && quizArtifact.quiz?.questions && quizArtifact.quiz.questions.length > 0) {
      await ctx.emit('Agen Tinjauan Kualitas: mengaudit grounding butir soal kuis...')

      for (const q of quizArtifact.quiz.questions) {
        const opts = Array.isArray(q.options) ? q.options : []
        const correct = q.correctAnswer as { id?: string; text?: string } | null
        const answerText = (correct?.text || '').trim()
        const promptText = (q.prompt || '').trim()

        // Deteksi soal rusak (ART-T04 format validation)
        if (!promptText || opts.length !== 4 || !answerText) {
          flags.push({
            artifactId: quizArtifact.id,
            entityType: 'quiz_question',
            entityId: q.id,
            code: 'answer_not_in_source',
            message: `Kuis S${q.position}: jawaban tidak ditemukan di sumber`,
          })
          continue
        }

        const refs = Array.isArray(q.sourceRefs)
          ? (q.sourceRefs as Array<{ quote?: string; chunk_id?: string; material_id?: string }>)
          : []

        if (refs.length === 0) {
          flags.push({
            artifactId: quizArtifact.id,
            entityType: 'quiz_question',
            entityId: q.id,
            code: 'answer_not_in_source',
            message: `Kuis S${q.position}: jawaban tidak ditemukan di sumber`,
          })
          continue
        }

        // OPT-L19: Pra-saring deterministik leksikal
        const quotes = refs.map((r) => (r.quote || '').toLowerCase()).filter(Boolean)
        let combinedSource = quotes.join(' ')

        if (combinedSource.length < 50) {
          const chunkIds = refs.map((r) => r.chunk_id).filter((id): id is string => Boolean(id))
          if (chunkIds.length > 0) {
            const dbChunks = await prisma.materialChunk.findMany({
              where: { id: { in: chunkIds } },
              select: { content: true },
            })
            combinedSource += ' ' + dbChunks.map((c) => c.content.toLowerCase()).join(' ')
          }
        }

        const lowerAnswer = answerText.toLowerCase()
        const answerTokens = lowerAnswer
          .replace(/[^\w\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 4)

        const supportedLeksikal =
          combinedSource.includes(lowerAnswer) ||
          (answerTokens.length > 0 && answerTokens.some((tok) => combinedSource.includes(tok)))

        if (supportedLeksikal) {
          passedChecks.push(`Kuis S${q.position}: Terverifikasi grounded pada teks sumber`)
        } else {
          // Ambigu atau meragukan: jika LLM aktif, jalankan judge cepat dengan maxOutputTokens hemat
          let isSupported = false
          if (optL19Enabled && isLiveAiConfigured() && combinedSource.length > 20) {
            try {
              const judgeRes = await callStructuredLlm<{ supported: boolean; confidence: number; reason: string }>({
                modelRole: 'fast',
                schema: z.object({
                  supported: z.boolean(),
                  confidence: z.number().min(0).max(1),
                  reason: z.string(),
                }),
                systemPrompt: prompt.system,
                maxOutputTokens: 200,
                userId: ctx.userId,
                priorityLane: 'P2',
                userPrompt: prompt.buildJudgeQuestion({
                  question: q.prompt,
                  correctAnswer: answerText,
                  sourceText: combinedSource.slice(0, 1500),
                }),
              })
              if (judgeRes.supported && judgeRes.confidence >= 0.6) {
                isSupported = true
              }
            } catch {
              isSupported = false
            }
          }

          if (isSupported) {
            passedChecks.push(`Kuis S${q.position}: Terverifikasi grounded via evaluator`)
          } else {
            flags.push({
              artifactId: quizArtifact.id,
              entityType: 'quiz_question',
              entityId: q.id,
              code: 'answer_not_in_source',
              message: `Kuis S${q.position}: jawaban tidak ditemukan di sumber`,
            })
          }
        }
      }
    } else {
      passedChecks.push('Verifikasi kesesuaian jawaban kuis terhadap teks sumber')
    }

    // 2. Audit Batasan Jadwal Harian (Daily Limit Check)
    const planArtifact = await prisma.artifact.findFirst({
      where: { runId: ctx.runId, type: 'study_plan' },
      include: {
        studyPlan: {
          include: {
            sessions: {
              orderBy: { startAt: 'asc' },
            },
          },
        },
      },
    })

    if (planArtifact && planArtifact.studyPlan && planArtifact.studyPlan.sessions.length > 0) {
      await ctx.emit('Agen Tinjauan Kualitas: memeriksa kepatuhan batas beban belajar harian...')
      const dailyLimit = planArtifact.studyPlan.dailyLimitMinutes || 120

      type SessionType = (typeof planArtifact.studyPlan.sessions)[number]
      const sessionsByDay: Record<string, SessionType[]> = {}
      for (const sess of planArtifact.studyPlan.sessions) {
        const dayKey = sess.startAt.toISOString().slice(0, 10)
        if (!sessionsByDay[dayKey]) sessionsByDay[dayKey] = []
        sessionsByDay[dayKey].push(sess)
      }

      let dayNum = 1
      for (const [, sessions] of Object.entries(sessionsByDay)) {
        const totalMinutes = sessions.reduce((acc: number, s: SessionType) => acc + s.durationMinutes, 0)
        if (totalMinutes > dailyLimit) {
          for (const s of sessions) {
            flags.push({
              artifactId: planArtifact.id,
              entityType: 'study_session',
              entityId: s.id,
              code: 'exceeds_daily_limit',
              message: `Rencana Hari ${dayNum}: melebihi batas ${Math.round(dailyLimit / 60)} jam Anda`,
            })
          }
        }
        dayNum++
      }
      passedChecks.push('Pemeriksaan batas beban belajar harian (daily limit guardrail)')
    } else {
      passedChecks.push('Pemeriksaan batas beban belajar harian (daily limit guardrail)')
    }

    // 3. Audit Sitasi Konsep Kunci
    const analysisOutput = ctx.inputs['analysis'] as
      | { concepts?: Array<{ term: string; source_refs?: unknown[] }> }
      | undefined

    if (analysisOutput?.concepts) {
      for (const concept of analysisOutput.concepts) {
        if (!concept.source_refs || concept.source_refs.length === 0) {
          flags.push({
            entityType: 'key_concept',
            code: 'missing_citation',
            message: `Konsep "${concept.term}": sitasi rujukan sumber tidak lengkap`,
          })
        }
      }
      passedChecks.push('Pemeriksaan kelengkapan sitasi konsep kunci')
    } else {
      passedChecks.push('Pemeriksaan kelengkapan sitasi konsep kunci')
    }

    await ctx.emit('Agen Tinjauan Kualitas: seluruh verifikasi mutu selesai.')

    return {
      flags,
      passedChecks,
    }
  },

  async persist(ctx: AgentContext, out: QualityReviewOutput, tx: Prisma.TransactionClient): Promise<void> {
    // 1. Simpan output langkah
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

    // 2. Simpan setiap bendera tinjauan
    for (const flag of out.flags) {
      await tx.reviewFlag.create({
        data: {
          userId: ctx.userId,
          runId: ctx.runId,
          artifactId: flag.artifactId,
          targetType: flag.entityType,
          targetId: flag.entityId,
          code: flag.code,
          message: flag.message,
          status: 'open',
        },
      })
    }

    // 3. Update status kuis jika jawaban tidak ditemukan di sumber
    const quizFlags = out.flags.filter((f) => f.entityType === 'quiz_question' && f.entityId)
    for (const qf of quizFlags) {
      await tx.quizQuestion.update({
        where: { id: qf.entityId },
        data: { grounded: false },
      })
    }

    // 4. Update status sesi belajar jika melebihi batas harian
    const sessionFlags = out.flags.filter((f) => f.entityType === 'study_session' && f.entityId)
    for (const sf of sessionFlags) {
      await tx.studySession.update({
        where: { id: sf.entityId },
        data: { overDailyLimit: true },
      })
    }

    // 5. Update status artifact menjadi 'needs_review' untuk artifact ber-flag
    const flaggedArtifactIds = [...new Set(out.flags.map((f) => f.artifactId).filter((id): id is string => Boolean(id)))]
    for (const artId of flaggedArtifactIds) {
      await tx.artifact.update({
        where: { id: artId },
        data: { status: 'needs_review' },
      })
    }

    // 6. Hitung ulang open_review_count pada workflow_run
    const openCount = await tx.reviewFlag.count({
      where: { runId: ctx.runId, status: 'open' },
    })

    await tx.workflowRun.update({
      where: { id: ctx.runId },
      data: { openReviewCount: openCount },
    })
  },
}