import 'server-only'
import { AgentId, AgentRunner } from './types'
import { researchAgent } from './research'
import { analysisAgent } from './analysis'
import { studyAssistantAgent } from './study-assistant'
import { quizMakerAgent } from './quiz-maker'
import { plannerAgent } from './planner'
import { qualityReviewAgent } from './quality-review'

export const AGENT_RUNNERS: Record<AgentId, AgentRunner<unknown>> = {
  research: researchAgent as AgentRunner<unknown>,
  analysis: analysisAgent as AgentRunner<unknown>,
  study_assistant: studyAssistantAgent as AgentRunner<unknown>,
  quiz_maker: quizMakerAgent as AgentRunner<unknown>,
  planner: plannerAgent as AgentRunner<unknown>,
  quality_review: qualityReviewAgent as AgentRunner<unknown>,
}

export function getAgentRunner(id: AgentId): AgentRunner<unknown> {
  const runner = AGENT_RUNNERS[id]
  if (!runner) {
    throw new Error(`Agen dengan ID '${id}' tidak terdaftar dalam sistem.`)
  }
  return runner
}
