import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/server/auth/session'
import { ChatMessageInputSchema } from '@/server/modules/assistant/schemas'
import * as service from '@/server/modules/assistant/service'
import { enqueue } from '@/server/jobs/queues'
import { evaluateScopeGuard } from '@/server/ai/guard'
import { runAssistantChatTurn } from '@/server/ai/rag/engine'
import { TimingTracker } from '@/server/telemetry/timings'

export async function POST(req: NextRequest) {
  const tracker = new TimingTracker()
  tracker.startSpan('auth')
  let session
  try {
    session = await requireUser()
  } catch {
    tracker.endSpan('auth')
    return NextResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Sesi Anda berakhir. Silakan masuk kembali.' } },
      { status: 401 }
    )
  }
  tracker.endSpan('auth')

  const userId = session.user.id
  let parsed
  try {
    const body = await req.json()
    parsed = ChatMessageInputSchema.parse(body)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Format input chat tidak valid.'
    return NextResponse.json(
      { error: { code: 'VALIDATION_ERROR', message: msg } },
      { status: 422 }
    )
  }

  const { thread_id, message, attachment_ids, page_context, app_context } = parsed

  // 1. Kunci giliran (Turn Lock)
  tracker.startSpan('lock')
  try {
    await service.lockThreadTurn(userId, thread_id)
  } catch {
    tracker.endSpan('lock')
    return NextResponse.json(
      { error: { code: 'TURN_IN_PROGRESS', message: 'Asisten sedang memproses pesan sebelumnya.' } },
      { status: 409 }
    )
  }
  tracker.endSpan('lock')

  try {
    // 2. Evaluasi Scope Guard (§6) & Persiapan Paralel (OPT-L02)
    const optL02Enabled = process.env.OPT_L02 !== 'false'
    let guardResult

    if (optL02Enabled) {
      tracker.startSpan('guard')
      tracker.startSpan('persist')
      const [gRes] = await Promise.all([
        evaluateScopeGuard({
          userId,
          threadId: thread_id,
          message,
        }),
        service.saveUserMessage(userId, thread_id, message, attachment_ids),
      ])
      tracker.endSpan('guard')
      tracker.endSpan('persist')
      guardResult = gRes
    } else {
      tracker.startSpan('guard')
      guardResult = await evaluateScopeGuard({
        userId,
        threadId: thread_id,
        message,
      })
      tracker.endSpan('guard')
    }

    // Jika out-of-scope atau perlu klarifikasi: Nol tool call & nol panggilan model utama (Invarian I4)
    if (!guardResult.isAllowed) {
      tracker.startSpan('persist')
      if (!optL02Enabled) {
        await service.saveUserMessage(userId, thread_id, message, attachment_ids)
      }

      const responseText =
        guardResult.decision === 'out_of_scope'
          ? guardResult.refusalText || ''
          : guardResult.clarificationText || ''

      const parts = [
        {
          type: guardResult.decision === 'out_of_scope' ? 'scope_refusal' : 'clarification',
          text: responseText,
          suggestion_chips: guardResult.suggestionChips || [],
        },
        {
          type: 'timings',
          timings: tracker.toTimings(),
        },
      ]

      await service.saveAssistantMessage(userId, thread_id, responseText, parts)
      await service.unlockThreadTurn(userId, thread_id)
      tracker.endSpan('persist')
      tracker.logJson(thread_id)

      const encoder = new TextEncoder()
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(responseText))
          controller.close()
        },
      })

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          'X-Accel-Buffering': 'no',
          'Server-Timing': tracker.toServerTimingHeader(),
        },
      })
    }

    // 3. Simpan pesan pengguna ke DB jika belum disimpan di langkah paralel
    if (!optL02Enabled) {
      tracker.startSpan('persist')
      await service.saveUserMessage(userId, thread_id, message, attachment_ids)
      tracker.endSpan('persist')
    }

    // 4. Jalankan RAG & Tool Execution Giliran Ini (§8.1, §9.3, §10.1, OPT-L08, OPT-L09)
    const turnResult = await runAssistantChatTurn({
      userId,
      threadId: thread_id,
      message,
      attachmentIds: attachment_ids,
      pageContextRaw: page_context,
      appContextRaw: app_context,
      guardHints: guardResult.hints,
      tracker,
    })

    const responseText = turnResult.text
    const messageParts: Array<Record<string, unknown>> = [
      {
        type: 'text',
        text: responseText,
        citations: turnResult.citations,
      },
    ]

    if (turnResult.actions && turnResult.actions.length > 0) {
      for (const act of turnResult.actions) {
        messageParts.push({
          type: act.status === 'awaiting_confirmation' ? 'confirm_card' : 'action_card',
          action_id: act.actionId,
          tool_name: act.toolName,
          status: act.status,
          risk: act.risk,
          preview: act.preview,
        })
      }
    }

    if (turnResult.uiActions && turnResult.uiActions.length > 0) {
      for (const uiAct of turnResult.uiActions) {
        messageParts.push({
          type: 'ui_action',
          tool: uiAct.tool,
          args: uiAct.args,
        })
      }
    }

    if (turnResult.planCard) {
      messageParts.push({
        type: 'plan_card',
        run_id: turnResult.planCard.runId,
        title: turnResult.planCard.title,
        steps: turnResult.planCard.steps,
        planning: turnResult.planCard.planning,
      })
    }

    if (turnResult.progressCard) {
      messageParts.push({
        type: 'progress_card',
        run_id: turnResult.progressCard.runId,
      })
    }

    if (turnResult.resultsCard) {
      messageParts.push({
        type: 'results_card',
        run_id: turnResult.resultsCard.runId,
        title: turnResult.resultsCard.title,
        artifacts: turnResult.resultsCard.artifacts,
      })
    }

    if (turnResult.suggestionChips && turnResult.suggestionChips.length > 0) {
      messageParts.push({
        type: 'suggestion_chips',
        chips: turnResult.suggestionChips,
      })
    }

    messageParts.push({
      type: 'timings',
      timings: tracker.toTimings(),
      tokens: turnResult.tokens,
    })

    // 5. Enqueue job pembaruan judul & ringkasan thread jika masih baru
    void enqueue('assistant.title_summary', { threadId: thread_id })

    // 6. Streaming Response (ReadableStream)
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const words = responseText.split(' ')
          for (let i = 0; i < words.length; i++) {
            const chunk = (i === 0 ? '' : ' ') + words[i]
            controller.enqueue(encoder.encode(chunk))
            await new Promise((resolve) => setTimeout(resolve, 15))
          }

          // 7. Simpan pesan asisten ke database beserta parts (sitasi)
          tracker.startSpan('persist')
          await service.saveAssistantMessage(userId, thread_id, responseText, messageParts)
          tracker.endSpan('persist')
          tracker.logJson(thread_id)
        } catch (streamErr) {
          console.error('[AssistantChatStream] Error:', streamErr)
        } finally {
          await service.unlockThreadTurn(userId, thread_id)
          controller.close()
        }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
        'Server-Timing': tracker.toServerTimingHeader(),
        'X-Assistant-Parts': encodeURIComponent(JSON.stringify(messageParts)),
      },
    })
  } catch (err: unknown) {
    await service.unlockThreadTurn(userId, thread_id)
    console.error('[AssistantChat] Error:', err)
    return NextResponse.json(
      { error: { code: 'INTERNAL', message: 'Terjadi kesalahan pada sistem asisten.' } },
      { status: 500 }
    )
  }
}
