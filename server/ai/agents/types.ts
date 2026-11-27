import 'server-only'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { RetrievedChunk } from '@/server/db/raw/retrieve'

export type AgentId =
  | 'research'
  | 'analysis'
  | 'study_assistant'
  | 'quiz_maker'
  | 'planner'
  | 'quality_review'

export interface RunOptions {
  require_approval?: boolean
  use_only_my_materials?: boolean
  quiz_count?: number
  plan_days?: number
  requested_outputs?: string[]
  [key: string]: unknown
}

export interface StudyPreferencesSnapshot {
  sessionMinutes?: number
  dailyLimitMinutes?: number
  preferredTime?: 'morning' | 'afternoon' | 'evening'
  [key: string]: unknown
}

export interface AgentContext {
  runId: string
  stepId: string
  produces?: string | null
  userId: string
  goalText: string
  courseId?: string | null
  materials: Array<{ id: string; title: string }>
  settings: {
    useOnlyMyMaterials: boolean
    language: 'id' | 'en'
    preferences?: StudyPreferencesSnapshot
    customPreferences?: string
    options: RunOptions
  }
  inputs: Record<string, unknown>
  retrieve(query: string, opts?: { k?: number; materialIds?: string[] }): Promise<RetrievedChunk[]>
  models: { reasoning: string; fast: string }
  emit(message: string, data?: Record<string, unknown>): Promise<void>
  heartbeat(): Promise<void>
  signal: AbortSignal
}

export interface AgentRunner<TOut> {
  id: AgentId
  promptVersion: string
  outputSchema: z.ZodType<TOut>
  run(ctx: AgentContext): Promise<TOut>
  persist(ctx: AgentContext, out: TOut, tx: Prisma.TransactionClient): Promise<void>
}
