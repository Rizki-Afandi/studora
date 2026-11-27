import { z } from 'zod'

export interface ToolExecutionContext {
  userId: string
  threadId: string
  // Contextual cite keys gathered during tool executions in this turn
  citations?: Map<string, CitationSource>
}

export interface CitationSource {
  citeKey: string // e.g. "c1", "c2"
  materialId: string
  title: string
  pageNumber?: number | null
  chunkIndex?: number | null
  snippet: string
}

export interface ToolMeta<TArgs = unknown, TResult = unknown> {
  name: string
  description: string
  riskClass: 'read' | 'create' | 'update' | 'delete' | 'bulk'
  parameters: z.ZodTypeAny
  execute: (args: TArgs, ctx: ToolExecutionContext) => Promise<TResult>
  maxResultChars?: number
}

export function defineTool<TSchema extends z.ZodTypeAny, TResult>(meta: {
  name: string
  description: string
  riskClass: 'read' | 'create' | 'update' | 'delete' | 'bulk'
  parameters: TSchema
  maxResultChars?: number
  execute: (args: z.infer<TSchema>, ctx: ToolExecutionContext) => Promise<TResult>
}): ToolMeta<z.infer<TSchema>, TResult> {
  return meta
}
