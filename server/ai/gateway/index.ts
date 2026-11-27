import 'server-only'
import { prisma } from '@/server/db/client'
import { AppError } from '@/server/http/errors'
import {
  GatewayRunParams,
  GatewayRunResult,
  ActionRisk,
  ActionPreview,
} from './types'

// Daftar field atau nama pengaturan terlindung yang DILARANG diakses AI (§7.8)
const PROTECTED_SETTINGS_KEYS = [
  'assistant_enabled',
  'assistant_confirm_all',
  'assistant_ui_control',
  'assistantEnabled',
  'assistantConfirmAll',
  'assistantUiControl',
  'password',
  'email',
  'user_settings',
]

export const gateway = {
  /**
   * Pintu Gerbang Tunggal Eksekusi Semua Tool Tulis (§7)
   */
  async run<TArgs, TResult>(
    params: GatewayRunParams<TArgs, TResult>
  ): Promise<GatewayRunResult<TResult>> {
    const {
      userId,
      threadId,
      toolCallId,
      toolName,
      riskClass,
      args,
      schema,
      resolveTargets,
      buildPreview,
      executeDirect,
    } = params

    // 1. Validasi Zod Strict
    const parsedArgs = schema.parse(args) as TArgs

    // 2. Proteksi Pengaturan Terlindung (§7.8 / Hard Rule #7)
    const argsJson = JSON.stringify(parsedArgs).toLowerCase()
    const isProtectedAttempt =
      PROTECTED_SETTINGS_KEYS.some((key) =>
        argsJson.includes(key.toLowerCase())
      ) ||
      toolName.toLowerCase().includes('setting') ||
      toolName.toLowerCase().includes('password')

    if (isProtectedAttempt) {
      throw new AppError(
        'PROTECTED_ACTION',
        403,
        'Pengaturan terlindung tidak dapat diubah oleh Asisten AI. Silakan ubah secara langsung melalui menu Pengaturan Pengguna.'
      )
    }

    // 3. Cek Idempotensi (thread_id + tool_call_id)
    if (toolCallId) {
      const existingAction = await prisma.assistantAction.findFirst({
        where: { threadId, toolCallId },
      })
      if (existingAction) {
        return {
          actionId: existingAction.id,
          toolName: existingAction.toolName,
          status: existingAction.status as 'executed' | 'awaiting_confirmation',
          risk: existingAction.risk as ActionRisk,
          preview: (existingAction.preview as unknown as ActionPreview) || undefined,
        }
      }
    }

    // 4. resolveTargets (Verifikasi Keberadaan & Kepemilikan Data Pengguna)
    const targets = await resolveTargets(parsedArgs, userId)

    // 5. Anti-Pemecahan Aksi Massal (§7.11)
    // Cek aksi mutasi destruktif terbaru di thread ini dalam 1 menit terakhir
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000)
    const recentDestructiveActions = await prisma.assistantAction.count({
      where: {
        userId,
        threadId,
        createdAt: { gte: oneMinuteAgo },
        risk: 'requires_confirmation',
      },
    })

    // Jika sudah ada >= 2 aksi destruktif dalam 1 menit atau target > 1, eskalasikan ke 'bulk'
    const isSplittingAttempt =
      riskClass === 'delete' && recentDestructiveActions >= 2
    const effectiveRiskClass =
      isSplittingAttempt || targets.length > 1 ? 'bulk' : riskClass

    // 6. computeRisk & Kebijakan Konfirmasi D1
    // Ambil preferensi assistant_confirm_all
    const userSettings = await prisma.userSetting.findUnique({
      where: { userId },
      select: { assistantConfirmAll: true },
    })
    const mustConfirmAll = userSettings?.assistantConfirmAll ?? false

    let computedRisk: ActionRisk = 'safe'
    let requiresConfirmation = false

    if (effectiveRiskClass === 'bulk' || effectiveRiskClass === 'delete' || effectiveRiskClass === 'gate') {
      computedRisk = 'requires_confirmation'
      requiresConfirmation = true
    } else if (mustConfirmAll) {
      // Kebijakan S21: jika assistant_confirm_all aktif, create & update pun wajib konfirmasi
      computedRisk = 'requires_confirmation'
      requiresConfirmation = true
    } else {
      // D1: create & update tunggal dieksekusi langsung
      computedRisk = 'safe'
      requiresConfirmation = false
    }

    // 7A. Jalur Menunggu Konfirmasi (Awaiting Confirmation)
    if (requiresConfirmation) {
      const preview = await buildPreview(parsedArgs, targets, userId)
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000) // 10 menit kedaluwarsa

      preview.expiresAt = expiresAt.toISOString()

      const createdAction = await prisma.assistantAction.create({
        data: {
          threadId,
          userId,
          toolCallId: toolCallId || null,
          toolName,
          risk: computedRisk,
          status: 'awaiting_confirmation',
          arguments: (parsedArgs as object) || {},
          preview: (preview as object) || {},
          expiresAt,
        },
      })

      return {
        actionId: createdAction.id,
        toolName,
        status: 'awaiting_confirmation',
        risk: computedRisk,
        preview,
      }
    }

    // 7B. Jalur Eksekusi Langsung (Direct Execution)
    const execution = await executeDirect(parsedArgs, userId, targets)

    const createdAction = await prisma.assistantAction.create({
      data: {
        threadId,
        userId,
        toolCallId: toolCallId || null,
        toolName,
        risk: computedRisk,
        status: 'executed',
        arguments: (parsedArgs as object) || {},
        preview: {},
        rollbackData: (execution.rollbackData as object) || null,
        executedAt: new Date(),
        resolvedAt: new Date(),
      },
    })

    return {
      actionId: createdAction.id,
      toolName,
      status: 'executed',
      risk: computedRisk,
      result: execution.result,
    }
  },
}
