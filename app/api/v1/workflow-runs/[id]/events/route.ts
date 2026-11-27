import { NextRequest, NextResponse } from 'next/server'
import { withUser } from '@/server/http/handler'
import * as service from '@/server/modules/workflows/service'
import { workflowEventBus, WorkflowEventPayload } from '@/server/ai/orchestrator/events'
import { prisma } from '@/server/db/client'

export const GET = withUser(async (req: NextRequest, ctx, { params }) => {
  const { id } = await params
  const runId = id as string
  const { searchParams } = new URL(req.url)
  const format = searchParams.get('format')
  const lastEventIdHeader = req.headers.get('last-event-id')
  const lastEventId = lastEventIdHeader ? parseInt(lastEventIdHeader, 10) : 0

  // Pastikan run milik pengguna ini (Safety Invariant I1)
  const run = await prisma.workflowRun.findFirst({
    where: { id: runId, userId: ctx.user.id },
    select: { id: true, status: true },
  })
  if (!run) {
    return NextResponse.json({ error: 'Alur kerja tidak ditemukan.' }, { status: 404 })
  }

  const events = await service.getWorkflowEvents(ctx.user.id, runId)

  if (format === 'json') {
    return NextResponse.json({
      data: events.map((e) => ({
        id: Number(e.id),
        run_id: e.runId,
        step_id: e.stepId,
        agent_id: e.agentId,
        type: e.type,
        message: e.message,
        data: e.data,
        created_at: e.createdAt.toISOString(),
      })),
    })
  }

  // Format Server-Sent Events (SSE) dengan in-memory fan-out (OPT-D10)
  const encoder = new TextEncoder()
  const isTerminal = ['completed', 'failed', 'cancelled', 'awaiting_review'].includes(run.status)

  const stream = new ReadableStream({
    start(controller) {
      // 1. Kirim replay event dari database yang belum diterima klien
      const filteredEvents =
        lastEventId > 0 ? events.filter((e) => Number(e.id) > lastEventId) : events

      for (const e of filteredEvents) {
        const payload = JSON.stringify({
          id: Number(e.id),
          step_id: e.stepId,
          agent_id: e.agentId,
          type: e.type,
          message: e.message,
          data: e.data,
          created_at: e.createdAt.toISOString(),
        })
        controller.enqueue(encoder.encode(`id: ${Number(e.id)}\ndata: ${payload}\n\n`))
      }

      if (isTerminal) {
        controller.close()
        return
      }

      // 2. Jika alur kerja masih aktif, subscribe ke in-memory event bus
      const onEvent = (e: WorkflowEventPayload) => {
        try {
          const payload = JSON.stringify(e)
          controller.enqueue(encoder.encode(`id: ${e.id}\ndata: ${payload}\n\n`))
          if (['run.completed', 'run.failed', 'run.cancelled'].includes(e.type)) {
            cleanup()
            controller.close()
          }
        } catch {
          cleanup()
        }
      }

      const keepAliveInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keepalive\n\n`))
        } catch {
          cleanup()
        }
      }, 15000)

      const cleanup = () => {
        clearInterval(keepAliveInterval)
        workflowEventBus.off(`run:${runId}`, onEvent)
      }

      workflowEventBus.on(`run:${runId}`, onEvent)
      req.signal.addEventListener('abort', cleanup)
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  })
})
