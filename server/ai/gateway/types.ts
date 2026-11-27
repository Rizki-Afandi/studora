import { z } from 'zod'

export type ActionRisk = 'safe' | 'requires_confirmation' | 'blocked'

export type ActionStatus =
  | 'pending'
  | 'awaiting_confirmation'
  | 'executed'
  | 'rejected'
  | 'expired'
  | 'undone'

export interface ActionTarget {
  entityType:
    | 'task'
    | 'study_session'
    | 'material'
    | 'course'
    | 'user_setting'
    | 'quiz'
    | 'workflow_run'
    | 'artifact'
    | 'study_plan'
    | 'review_flag'
  id: string
  title?: string
}

export interface ActionPreviewItem {
  id: string
  label: string
  details?: string
}

export interface ActionPreview {
  summary: string
  targetCount: number
  items: ActionPreviewItem[]
  expiresAt?: string
}

export interface GatewayRunParams<TArgs = unknown, TResult = unknown> {
  userId: string
  threadId: string
  toolCallId?: string
  toolName: string
  riskClass: 'read' | 'create' | 'update' | 'delete' | 'bulk' | 'gate'
  args: TArgs
  schema: z.ZodSchema<TArgs>
  resolveTargets: (args: TArgs, userId: string) => Promise<ActionTarget[]>
  buildPreview: (args: TArgs, targets: ActionTarget[], userId: string) => Promise<ActionPreview>
  executeDirect: (
    args: TArgs,
    userId: string,
    targets: ActionTarget[]
  ) => Promise<{ result: TResult; rollbackData?: unknown }>
}

export interface GatewayRunResult<TResult = unknown> {
  actionId: string
  toolName: string
  status: 'executed' | 'awaiting_confirmation'
  risk: ActionRisk
  result?: TResult
  preview?: ActionPreview
}
