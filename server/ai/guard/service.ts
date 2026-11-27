import 'server-only'
import { prisma } from '@/server/db/client'
import { classifyScopeWithTimeout } from './classifier'
import {
  ScopeEvaluationResult,
  SCOPE_REFUSAL_TEXT_B1,
  SCOPE_CLARIFICATION_TEXT,
  SCOPE_SUGGESTION_CHIPS,
} from './types'

// OPT-L01: Cache keputusan guard per pengguna (In-memory, TTL 10 menit)
interface GuardCacheEntry {
  decision: ScopeEvaluationResult
  expiresAt: number
}
const guardDecisionCache = new Map<string, GuardCacheEntry>()
let lastGuardSweep = Date.now()

function sweepGuardCache(now: number) {
  if (now - lastGuardSweep > 60_000) {
    lastGuardSweep = now
    for (const [k, v] of guardDecisionCache.entries()) {
      if (v.expiresAt <= now) {
        guardDecisionCache.delete(k)
      }
    }
  }
}

export async function evaluateScopeGuard(params: {
  userId: string
  threadId?: string | null
  message: string
  isSystem?: boolean
}): Promise<ScopeEvaluationResult> {
  const { userId, threadId, message, isSystem = false } = params

  // 1. Input sistem melewati guard langsung
  if (isSystem) {
    return {
      decision: 'in_scope',
      confidence: 1.0,
      reason: 'system_triggered_message',
      isAllowed: true,
      hints: {
        needs_page: false,
        tool_groups: ['general'],
        complexity: 'simple',
        multi_intent: false,
      },
    }
  }

  // OPT-L01: Cek cache keputusan guard per pengguna (INVARIAN I1: terisolasi per userId, tak pernah lintas pengguna)
  const optL01Enabled = process.env.OPT_L01 !== 'false'
  const normalizedMsg = message.trim().toLowerCase()
  const cacheKey = `${userId}:${normalizedMsg}`
  const now = Date.now()

  if (optL01Enabled) {
    sweepGuardCache(now)
    const cached = guardDecisionCache.get(cacheKey)
    if (cached && cached.expiresAt > now) {
      return cached.decision
    }
  }

  // 2. Evaluasi cakupan pesan dengan timeout 2 detik (fail-closed ringan -> clarify)
  const decision = await classifyScopeWithTimeout(message, 2000)

  // 3. Catat event ke assistant_guard_events (Aturan 10: TANPA isi pesan, prompt, atau dokumen)
  try {
    await prisma.assistantGuardEvent.create({
      data: {
        userId,
        threadId: threadId || null,
        decision: decision.decision,
        confidence: decision.confidence,
        reason: decision.reason,
      },
    })
  } catch (err) {
    console.error('[ScopeGuard] Failed to record guard event:', err)
  }

  // 4. Susun respons evaluasi
  let result: ScopeEvaluationResult

  if (decision.decision === 'out_of_scope') {
    result = {
      decision: 'out_of_scope',
      confidence: decision.confidence,
      reason: decision.reason,
      isAllowed: false,
      refusalText: SCOPE_REFUSAL_TEXT_B1,
      suggestionChips: [...SCOPE_SUGGESTION_CHIPS],
    }
  } else if (decision.decision === 'clarify') {
    result = {
      decision: 'clarify',
      confidence: decision.confidence,
      reason: decision.reason,
      isAllowed: false,
      clarificationText: decision.suggested_clarification || SCOPE_CLARIFICATION_TEXT,
      suggestionChips: [...SCOPE_SUGGESTION_CHIPS],
    }
  } else {
    result = {
      decision: 'in_scope',
      confidence: decision.confidence,
      reason: decision.reason,
      isAllowed: true,
      hints: decision.hints,
    }
  }

  // Simpan hasil ke cache jika OPT_L01 aktif (TTL 10 menit)
  if (optL01Enabled) {
    guardDecisionCache.set(cacheKey, {
      decision: result,
      expiresAt: now + 10 * 60 * 1000,
    })
  }

  return result
}

