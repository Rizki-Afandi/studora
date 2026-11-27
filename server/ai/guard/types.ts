import { z } from 'zod'

/**
 * =====================================================================
 * Scope Guard Types & Schemas (§6 & §14.2)
 * =====================================================================
 */

export const ScopeDecisionTypeSchema = z.enum(['in_scope', 'out_of_scope', 'clarify'])
export type ScopeDecisionType = z.infer<typeof ScopeDecisionTypeSchema>

export interface GuardHints {
  needs_page: boolean
  tool_groups: Array<'tasks' | 'sessions' | 'materials' | 'workflow' | 'ui' | 'general'>
  complexity: 'simple' | 'complex'
  multi_intent: boolean
}

export const ScopeDecisionSchema = z.object({
  decision: ScopeDecisionTypeSchema,
  confidence: z.number().min(0).max(1),
  reason: z.string(),
  suggested_clarification: z.string().optional(),
  hints: z.custom<GuardHints>().optional(),
})
export type ScopeDecision = z.infer<typeof ScopeDecisionSchema>

export interface ScopeEvaluationResult {
  decision: ScopeDecisionType
  confidence: number
  reason: string
  isAllowed: boolean
  refusalText?: string
  clarificationText?: string
  suggestionChips?: string[]
  hints?: GuardHints
}

/**
 * Teks Penolakan Baku (Lampiran B1)
 * Wajib digunakan saat out_of_scope; server tidak meminta model membuat teks penolakan.
 */
export const SCOPE_REFUSAL_TEXT_B1 =
  'Maaf, saya adalah asisten belajar AI khusus untuk membantu Anda dalam kegiatan perkuliahan, pemahaman materi, persiapan kuis, dan jadwal belajar di AI Study Partner. Saya tidak dapat membantu pertanyaan atau permintaan di luar ruang lingkup perkuliahan Anda.'

/**
 * Teks Mode Klarifikasi
 * Digunakan jika input terlalu ambigu atau terjadi timeout fail-closed ringan.
 */
export const SCOPE_CLARIFICATION_TEXT =
  'Pertanyaan atau permintaan Anda belum cukup jelas terkait kegiatan belajar atau materi kuliah. Bisakah Anda menjelaskan topik atau dokumen kuliah mana yang ingin dibahas?'

/**
 * Chip Saran Cepat untuk Mengarahkan Pengguna Kembali ke Konteks LMS
 */
export const SCOPE_SUGGESTION_CHIPS = [
  'Jelaskan materi pertemuan terbaru',
  'Buat kuis latihan dari materi saya',
  'Jadwalkan sesi belajar minggu ini',
  'Bantu rangkum dokumen kuliah',
] as const

