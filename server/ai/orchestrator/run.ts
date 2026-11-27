import 'server-only'
import { prisma } from '@/server/db/client'
import { transitionRun, transitionStep } from './state-machine'
import { emitWorkflowEvent } from './events'
import { buildAgentContext } from './context'
import { getAgentRunner } from '../agents/registry'
import { AgentId } from '../agents/types'
import { enqueue } from '@/server/jobs/queues'

// Step weights for progress_pct calculation per §9.3
const AGENT_WEIGHTS: Record<AgentId, number> = {
  research: 15,
  analysis: 20,
  study_assistant: 20,
  quiz_maker: 20,
  planner: 10,
  quality_review: 15,
}

export async function executeWorkflowRun(runId: string): Promise<void> {
  const run = await prisma.workflowRun.findUnique({
    where: { id: runId },
    include: { steps: { orderBy: { position: 'asc' } } },
  })

  if (!run || run.deletedAt) {
    return
  }

  // 1. Transition run to 'running'
  await transitionRun(runId, run.userId, ['queued', 'paused', 'running'], 'running', {
    startedAt: run.startedAt || new Date(),
  })

  await emitWorkflowEvent({
    runId,
    type: 'run.started',
    message: 'Alur kerja agen AI dimulai.',
  })

  const controller = new AbortController()

  try {
    // 2. Eksekusi Langkah Alur Kerja dengan DAG Paralel Fan-out (OPT-L15)
    const optL15Enabled = process.env.OPT_L15 !== 'false'
    const pendingSteps = run.steps.filter((s) => s.status === 'pending')

    const executeStep = async (step: typeof run.steps[0]) => {
      // Cek apakah alur kerja dijeda atau dibatalkan
      const currentRun = await prisma.workflowRun.findUnique({
        where: { id: runId },
        select: { status: true },
      })

      if (currentRun?.status === 'paused') {
        await emitWorkflowEvent({
          runId,
          type: 'run.paused',
          message: 'Alur kerja dijeda sementara.',
        })
        return
      }

      if (currentRun?.status === 'cancelled') {
        controller.abort()
        await emitWorkflowEvent({
          runId,
          type: 'run.cancelled',
          message: 'Alur kerja dibatalkan pengguna.',
        })
        return
      }

      // 3. Tandai langkah running
      await transitionStep(step.id, ['pending', 'running'], 'running', {
        startedAt: new Date(),
        heartbeatAt: new Date(),
      })

      await emitWorkflowEvent({
        runId,
        stepId: step.id,
        agentId: step.agentId,
        type: 'step.started',
        message: `${step.title}: dimulai...`,
      })

      // 4. Bangun konteks agen dan jalankan runner
      const ctx = await buildAgentContext(runId, step.id, controller.signal)
      const runner = getAgentRunner(step.agentId as AgentId)

      // 5. Jalankan runner agen
      const output = await runner.run(ctx)

      // 6. Persist hasil dan tandai langkah succeeded dalam transaksi
      await prisma.$transaction(async (tx) => {
        await runner.persist(ctx, output, tx)

        await tx.workflowStep.update({
          where: { id: step.id },
          data: {
            status: 'succeeded',
            finishedAt: new Date(),
          },
        })
      })

      await emitWorkflowEvent({
        runId,
        stepId: step.id,
        agentId: step.agentId,
        type: 'step.completed',
        message: `${step.title}: selesai.`,
      })

      // 7. OPT-D04: Akumulator token atomik
      const stepEstimatedTokens = runner.id === 'research' ? 300 : runner.id === 'analysis' ? 600 : 450
      try {
        await prisma.$executeRaw`UPDATE workflow_runs SET tokens_used = tokens_used + ${stepEstimatedTokens} WHERE id = ${runId}::uuid`
        const today = new Date().toISOString().slice(0, 10)
        await prisma.$executeRaw`
          INSERT INTO usage_daily (user_id, day, tokens, runs, messages)
          VALUES (${run.userId}, ${today}::date, ${stepEstimatedTokens}, 0, 0)
          ON CONFLICT (user_id, day) DO UPDATE
          SET tokens = usage_daily.tokens + EXCLUDED.tokens
        `
      } catch (tokErr) {
        // Logging non-fatal error pada token accumulator
        console.warn('[WorkflowTokenAccumulator] Gagal memperbarui tokens_used:', tokErr)
      }

      // 8. Hitung dan perbarui progress_pct
      const allSteps = await prisma.workflowStep.findMany({ where: { runId } })
      const activeSteps = allSteps.filter((s) => s.status !== 'removed')
      const totalWeight = activeSteps.reduce(
        (acc, s) => acc + (AGENT_WEIGHTS[s.agentId as AgentId] || 15),
        0
      )
      const finishedWeight = activeSteps
        .filter((s) => s.status === 'succeeded' || s.status === 'skipped')
        .reduce((acc, s) => acc + (AGENT_WEIGHTS[s.agentId as AgentId] || 15), 0)

      const calculatedPct = Math.min(99, Math.floor((finishedWeight / totalWeight) * 100))
      await prisma.workflowRun.update({
        where: { id: runId },
        data: { progressPct: calculatedPct },
      })
    }

    const executeStepTracked = async (step: typeof run.steps[0]) => {
      try {
        await executeStep(step)
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Langkah agen gagal dijalankan.'
        await prisma.workflowStep.updateMany({
          where: { id: step.id, status: 'running' },
          data: {
            status: 'failed',
            errorCode: 'STEP_FAILED',
            errorMessage,
            finishedAt: new Date(),
          },
        })
        throw err
      }
    }

    if (!optL15Enabled) {
      // Jalur sekuensial linear fallback
      for (const step of pendingSteps) {
        await executeStepTracked(step)
      }
    } else {
      // Jalur DAG Paralel:
      // Tahap 1: Riset Dokumen
      const researchStep = pendingSteps.find((s) => s.agentId === 'research')
      if (researchStep) {
        await executeStepTracked(researchStep)
      }

      // Tahap 2: Analisis Konsep Kunci
      const analysisStep = pendingSteps.find((s) => s.agentId === 'analysis')
      if (analysisStep) {
        await executeStepTracked(analysisStep)
      }

      // Tahap 3: Cabang Paralel Bersamaan (Ringkasan, Catatan, Kuis, Rencana Belajar)
      const parallelSteps = pendingSteps.filter(
        (s) =>
          s.agentId !== 'research' &&
          s.agentId !== 'analysis' &&
          s.agentId !== 'quality_review'
      )
      if (parallelSteps.length > 0) {
        const results = await Promise.allSettled(parallelSteps.map((s) => executeStepTracked(s)))
        const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected')
        if (failed) throw failed.reason
      }

      // Tahap 4: Tinjauan Kualitas & Verifikasi Grounding (Quality Review)
      const qrStep = pendingSteps.find((s) => s.agentId === 'quality_review')
      if (qrStep) {
        await executeStepTracked(qrStep)
      }
    }

    // 8. Workflow completion
    const finalRun = await prisma.workflowRun.findUnique({
      where: { id: runId },
      select: { openReviewCount: true, userId: true, title: true },
    })

    const finalStatus = (finalRun?.openReviewCount || 0) > 0 ? 'awaiting_review' : 'completed'

    await transitionRun(runId, run.userId, ['running'], finalStatus, {
      progressPct: 100,
      finishedAt: new Date(),
    })

    await emitWorkflowEvent({
      runId,
      type: 'run.completed',
      message: 'Semua hasil alur kerja siap ditinjau.',
    })

    // OPT-D04: Catat run selesai ke usage_daily
    try {
      const today = new Date().toISOString().slice(0, 10)
      await prisma.$executeRaw`
        INSERT INTO usage_daily (user_id, day, tokens, runs, messages)
        VALUES (${run.userId}, ${today}::date, 0, 1, 0)
        ON CONFLICT (user_id, day) DO UPDATE
        SET runs = usage_daily.runs + 1
      `
    } catch (cntErr) {
      console.warn('[WorkflowTokenAccumulator] Gagal memperbarui usage_daily runs:', cntErr)
    }

    // In-app Notification
    await prisma.notification.create({
      data: {
        userId: run.userId,
        type: 'workflow_completed',
        title: 'Alur Kerja Selesai',
        body: `Hasil untuk "${run.title}" telah siap ditinjau dan disimpan.`,
        actionUrl: `/workflows?runId=${runId}`,
      },
    })

    // Activity Log
    await prisma.activityLog.create({
      data: {
        userId: run.userId,
        kind: 'workflow.completed',
        title: 'Alur Kerja Selesai',
        detail: `Hasil untuk "${run.title}" siap ditinjau.`,
        subjectType: 'workflow_run',
        subjectId: runId,
        actionUrl: `/workflows?runId=${runId}`,
      },
    })

    // Disposisi event assistant jika alur kerja dipicu dari percakapan asisten
    if (run.origin === 'assistant') {
      if (run.threadId) {
        void enqueue('assistant.run_completed', {
          runId,
          threadId: run.threadId,
          userId: run.userId,
        })
      }
    }
  } catch (err: unknown) {
    const checkRun = await prisma.workflowRun.findUnique({ where: { id: runId } })
    if (!checkRun || checkRun.deletedAt) return

    console.error('[WorkflowRunError]', err)
    const errorMsg = err instanceof Error ? err.message : 'Terjadi kegagalan saat menjalankan alur kerja.'

    await transitionRun(runId, run.userId, ['running', 'queued'], 'failed', {
      failureCode: 'RUN_FAILED',
      failureMessage: errorMsg,
    })

    await emitWorkflowEvent({
      runId,
      type: 'run.failed',
      message: `Alur kerja terhenti: ${errorMsg}`,
    })
  }
}
