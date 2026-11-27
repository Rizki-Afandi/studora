import 'server-only'
import { prisma } from '@/server/db/client'

export interface SseStreamOptions {
  runId: string
  userId: string
  lastEventId?: number
  signal?: AbortSignal
}

export function createWorkflowSseStream(opts: SseStreamOptions): Response {
  const encoder = new TextEncoder()
  let lastId = opts.lastEventId ?? 0

  const stream = new ReadableStream({
    async start(controller) {
      // 1. Send initial retry interval
      controller.enqueue(encoder.encode('retry: 3000\n\n'))

      // 2. Fetch run snapshot
      const run = await prisma.workflowRun.findFirst({
        where: { id: opts.runId, userId: opts.userId, deletedAt: null },
        select: { status: true, progressPct: true },
      })

      if (!run) {
        controller.enqueue(
          encoder.encode(
            `event: error\ndata: ${JSON.stringify({ error: 'Alur kerja tidak ditemukan' })}\n\n`
          )
        )
        controller.close()
        return
      }

      // Send initial snapshot
      const snapshot = {
        type: 'snapshot',
        status: run.status,
        progress_pct: run.progressPct,
      }
      controller.enqueue(encoder.encode(`event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`))

      let isClosed = false
      const closeStream = () => {
        if (!isClosed) {
          isClosed = true
          clearInterval(pingTimer)
          clearInterval(pollTimer)
          try {
            controller.close()
          } catch {
            // Already closed
          }
        }
      }

      if (opts.signal) {
        opts.signal.addEventListener('abort', closeStream)
      }

      // 3. Keepalive ping every 15s
      const pingTimer = setInterval(() => {
        if (isClosed) return
        try {
          controller.enqueue(encoder.encode(': ping\n\n'))
        } catch {
          closeStream()
        }
      }, 15000)

      // 4. Poll workflow_events table every 1s
      const pollTimer = setInterval(async () => {
        if (isClosed) return
        try {
          const events = await prisma.workflowEvent.findMany({
            where: {
              runId: opts.runId,
              id: { gt: lastId },
            },
            orderBy: { id: 'asc' },
            take: 50,
          })

          for (const ev of events) {
            lastId = Number(ev.id)
            const payload = {
              id: ev.id,
              type: ev.type,
              run_id: ev.runId,
              step_id: ev.stepId,
              agent_id: ev.agentId,
              message: ev.message,
              data: ev.data,
              created_at: ev.createdAt.toISOString(),
            }

            const chunk = `id: ${ev.id}\nevent: ${ev.type}\ndata: ${JSON.stringify(payload)}\n\n`
            controller.enqueue(encoder.encode(chunk))

            // If terminal event, close stream
            if (['run.completed', 'run.failed', 'run.cancelled'].includes(ev.type)) {
              closeStream()
              return
            }
          }
        } catch {
          closeStream()
        }
      }, 1000)

      // Auto close after 30 minutes
      setTimeout(closeStream, 30 * 60 * 1000)
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}

