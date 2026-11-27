/**
 * Telemetry and Instrumentation for Chat, Tools, and Workflows (§4.1)
 * Tracks execution spans, latency breakdowns, and token estimations.
 */

export interface TurnTimings {
  t_auth?: number
  t_ratelimit?: number
  t_lock?: number
  t_history?: number
  t_appctx?: number
  t_guard?: number
  t_prompt_build?: number
  t_llm_ttft?: number
  t_llm_total?: number
  t_tool?: number
  t_persist?: number
  t_to_first_byte?: number
  t_total?: number
  steps?: number
  tool_calls?: number
  ui_actions?: number
}

export interface PromptTokenBreakdown {
  tok_system: number
  tok_tools: number
  tok_summary: number
  tok_history: number
  tok_app_context: number
  tok_page: number
  tok_user: number
  tok_tool_outputs: number
  tok_total: number
}

/**
 * Heuristic lightweight tokenizer estimation (~3.8 chars per token for ID/mixed text).
 */
export function estimateTokens(text: string | null | undefined): number {
  if (!text) return 0
  return Math.max(1, Math.ceil(text.length / 3.8))
}

export class TimingTracker {
  private startTime = performance.now()
  private spans: Map<string, number> = new Map()
  private activeSpans: Map<string, number> = new Map()
  public counts: { steps: number; tool_calls: number; ui_actions: number } = {
    steps: 1,
    tool_calls: 0,
    ui_actions: 0,
  }

  startSpan(name: string): void {
    this.activeSpans.set(name, performance.now())
  }

  endSpan(name: string): number {
    const start = this.activeSpans.get(name)
    if (start === undefined) return 0
    const duration = performance.now() - start
    const existing = this.spans.get(name) || 0
    this.spans.set(name, existing + duration)
    this.activeSpans.delete(name)
    return Math.round(duration * 100) / 100
  }

  record(name: string, ms: number): void {
    const existing = this.spans.get(name) || 0
    this.spans.set(name, existing + ms)
  }

  get(name: string): number {
    return Math.round((this.spans.get(name) || 0) * 10) / 10
  }

  toTimings(): TurnTimings {
    const total = performance.now() - this.startTime
    return {
      t_auth: this.get('auth'),
      t_ratelimit: this.get('ratelimit'),
      t_lock: this.get('lock'),
      t_history: this.get('history'),
      t_appctx: this.get('appctx'),
      t_guard: this.get('guard'),
      t_prompt_build: this.get('prompt_build'),
      t_llm_ttft: this.get('llm_ttft'),
      t_llm_total: this.get('llm_total'),
      t_tool: this.get('tool'),
      t_persist: this.get('persist'),
      t_to_first_byte: this.get('to_first_byte') || this.get('llm_ttft'),
      t_total: Math.round(total * 10) / 10,
      steps: this.counts.steps,
      tool_calls: this.counts.tool_calls,
      ui_actions: this.counts.ui_actions,
    }
  }

  toServerTimingHeader(): string {
    const parts: string[] = []
    for (const [name, dur] of this.spans.entries()) {
      parts.push(`${name};dur=${dur.toFixed(1)}`)
    }
    const total = performance.now() - this.startTime
    parts.push(`total;dur=${total.toFixed(1)}`)
    return parts.join(', ')
  }

  logJson(requestId?: string): void {
    const timings = this.toTimings()
    console.log(
      JSON.stringify({
        tag: 'PERF_TIMINGS',
        request_id: requestId,
        timestamp: new Date().toISOString(),
        timings,
      })
    )
  }
}

export function computePromptTokenBreakdown(sections: {
  system?: string
  tools?: string
  summary?: string
  history?: string
  appContext?: string
  page?: string
  user?: string
  toolOutputs?: string
}): PromptTokenBreakdown {
  const tok_system = estimateTokens(sections.system)
  const tok_tools = estimateTokens(sections.tools)
  const tok_summary = estimateTokens(sections.summary)
  const tok_history = estimateTokens(sections.history)
  const tok_app_context = estimateTokens(sections.appContext)
  const tok_page = estimateTokens(sections.page)
  const tok_user = estimateTokens(sections.user)
  const tok_tool_outputs = estimateTokens(sections.toolOutputs)
  const tok_total =
    tok_system +
    tok_tools +
    tok_summary +
    tok_history +
    tok_app_context +
    tok_page +
    tok_user +
    tok_tool_outputs

  return {
    tok_system,
    tok_tools,
    tok_summary,
    tok_history,
    tok_app_context,
    tok_page,
    tok_user,
    tok_tool_outputs,
    tok_total,
  }
}
