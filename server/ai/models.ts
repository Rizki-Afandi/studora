import 'server-only'
import { env } from '@/server/config/env'
import { z } from 'zod'
import { anthropic } from '@ai-sdk/anthropic'
import { openai, createOpenAI } from '@ai-sdk/openai'
import { generateObject, generateText } from 'ai'
import { llmScheduler, PriorityLane } from './scheduler'

export interface ModelResolution {
  provider: string
  reasoning: string
  fast: string
  embedding: string
  isLive: boolean
}

/**
 * Mengecek apakah API Key nyata telah dikonfigurasi di environment.
 */
export function isLiveAiConfigured(): boolean {
  return !!(
    process.env.CUSTOM_AI_API_KEY ||
    env.CUSTOM_AI_API_KEY ||
    env.AI_API_KEY ||
    env.ANTHROPIC_API_KEY ||
    env.OPENAI_API_KEY
  )
}

/**
 * Menyelesaikan metadata model yang aktif.
 */
export function resolveAiModels(): ModelResolution {
  const hasCustom = !!(env.CUSTOM_AI_API_KEY || env.AI_API_KEY)
  const provider = hasCustom
    ? 'custom'
    : env.ANTHROPIC_API_KEY
    ? 'anthropic'
    : env.OPENAI_API_KEY
    ? 'openai'
    : 'mock'

  return {
    provider,
    reasoning: env.LLM_MODEL_REASONING,
    fast: env.LLM_MODEL_FAST,
    embedding: env.EMBEDDING_MODEL,
    isLive: isLiveAiConfigured(),
  }
}

/**
 * Menghasilkan instance model dari AI SDK.
 * Mendukung Custom API Key (OpenRouter, DeepSeek, Groq, Ollama, Together AI, dll.),
 * Anthropic Claude, atau OpenAI.
 * Mengembalikan null jika belum ada API Key yang dikonfigurasi (mode tiruan deterministik).
 */
export function getLanguageModel(role: 'reasoning' | 'fast') {
  const customKey = process.env.CUSTOM_AI_API_KEY || env.CUSTOM_AI_API_KEY || env.AI_API_KEY
  const customBase = process.env.CUSTOM_AI_BASE_URL || env.CUSTOM_AI_BASE_URL || env.AI_BASE_URL

  // 1. Dukungan Custom API Key & Base URL (OpenAI-compatible)
  if (customKey) {
    const customClient = createOpenAI({
      baseURL: customBase || 'https://openrouter.ai/api/v1',
      apiKey: customKey,
      headers: {
        'HTTP-Referer': env.APP_URL,
        'X-Title': 'AI Study Partner LMS',
      },
      fetch: async (url, options) => {
        let body = options?.body
        if (typeof body === 'string' && body.startsWith('{')) {
          try {
            const parsed = JSON.parse(body)
            // Router proxy seperti 9router/OneAPI default ke SSE stream bila stream tidak disetel
            if (parsed.stream === undefined) {
              parsed.stream = false
              body = JSON.stringify(parsed)
            }
          } catch {}
        }

        const makeCall = async () => {
          const res = await fetch(url, { ...options, body })
          const clone = res.clone()
          const text = await clone.text()
          if (text.includes('[qoder error') || (text.includes('"isQueued":true') && !text.includes('"choices"'))) {
            throw new Error('Qoder provider queue busy (isQueued).')
          }
          return res
        }

        try {
          return await makeCall()
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : String(err)
          if (errMsg.includes('isQueued')) {
            // Tunggu sebentar dan coba 1 kali lagi
            await new Promise((resolve) => setTimeout(resolve, 2000))
            return await makeCall()
          }
          throw err
        }
      },
    })
    const modelName = role === 'reasoning' ? env.LLM_MODEL_REASONING : env.LLM_MODEL_FAST
    return {
      model: customClient.chat(modelName),
      modelName,
      provider: 'custom',
    }
  }

  // 2. Dukungan Anthropic Resmi
  if (env.ANTHROPIC_API_KEY) {
    const modelName = role === 'reasoning' ? env.LLM_MODEL_REASONING : env.LLM_MODEL_FAST
    return {
      model: anthropic(modelName),
      modelName,
      provider: 'anthropic',
    }
  }

  // 3. Dukungan OpenAI Resmi
  if (env.OPENAI_API_KEY) {
    let modelName = role === 'reasoning' ? env.LLM_MODEL_REASONING : env.LLM_MODEL_FAST
    if (!modelName.startsWith('gpt')) {
      modelName = role === 'reasoning' ? 'gpt-4o' : 'gpt-4o-mini'
    }
    return {
      model: openai(modelName),
      modelName,
      provider: 'openai',
    }
  }

  // 4. Tanpa API Key -> mode simulasi / tiruan deterministik untuk pengujian
  return null
}

export interface StructuredCallParams<T> {
  modelRole: 'reasoning' | 'fast'
  systemPrompt: string
  userPrompt: string
  schema: z.ZodType<T>
  temperature?: number
  maxOutputTokens?: number
  enablePromptCache?: boolean
  userId?: string
  priorityLane?: PriorityLane
}

/**
 * Menghasilkan metadata cache prompt untuk LLM provider.
 * Anthropic Claude mendukung cacheControl: { type: 'ephemeral' } untuk prefix besar (> 1024 token).
 * OpenAI dan OpenRouter otomatis melakukan prefix caching pada backend mereka.
 */
export function getPromptCacheMetadata(provider: string, promptLength: number) {
  if (provider === 'anthropic' && promptLength > 1000) {
    return {
      anthropic: {
        cacheControl: { type: 'ephemeral' },
      },
    }
  }
  return undefined
}

/**
 * Menjalankan pemanggilan structured output LLM (AI SDK generateObject).
 * Mengikuti pedoman §9.8: suhu 0.2 untuk generasi kreatif/penalaran, 0 untuk judge/evaluasi.
 * Jika API Key belum disetel, otomatis fallback ke parser schema deterministik agar pengujian lokal tetap 100% aman.
 */
export async function callStructuredLlm<T>(params: StructuredCallParams<T>): Promise<T> {
  const modelInstance = getLanguageModel(params.modelRole)

  if (modelInstance) {
    console.log(`[LLM ${params.modelRole}] Memanggil API model nyata (${modelInstance.provider}:${modelInstance.modelName})...`)
    const cacheMeta = params.enablePromptCache !== false
      ? getPromptCacheMetadata(modelInstance.provider, params.systemPrompt.length)
      : undefined

    const execCall = async (): Promise<T> => {
      try {
        const result = await generateObject({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          model: modelInstance.model as any,
          schema: params.schema,
          system: params.systemPrompt,
          prompt: params.userPrompt,
          temperature: params.temperature ?? (params.modelRole === 'fast' ? 0 : 0.2),
          ...(params.maxOutputTokens ? { maxOutputTokens: params.maxOutputTokens } : {}),
          ...(cacheMeta ? { experimental_providerMetadata: cacheMeta } : {}),
        })
        return result.object
      } catch (err) {
        console.warn(`[LLM ${params.modelRole}] generateObject native json_schema tidak didukung model, menjalankan fallback generateText JSON parsing...`, err instanceof Error ? err.message : err)
        // Fallback robust untuk model DeepSeek / Qoder / open-source yang tidak mendukung json_schema native OpenAI
        const textRes = await generateText({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          model: modelInstance.model as any,
          system: `${params.systemPrompt}\n\nPERINGATAN PENTING: Anda WAJIB menjawab HANYA dalam format JSON valid yang dapat di-parse oleh JSON.parse(). Jangan menyertakan kata pengantar, basa-basi, atau blok markdown.`,
          prompt: params.userPrompt,
          temperature: params.temperature ?? (params.modelRole === 'fast' ? 0 : 0.2),
          ...(params.maxOutputTokens ? { maxOutputTokens: params.maxOutputTokens } : {}),
        })
        let cleaned = textRes.text.trim()
        if (cleaned.startsWith('```')) {
          cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
        }
        const raw = JSON.parse(cleaned)
        return params.schema.parse(raw)
      }
    }

    const { result } = await llmScheduler.schedule({
      userId: params.userId || 'system',
      lane: params.priorityLane || 'P2',
      fn: execCall,
    })
    return result
  }

  console.log(`[LLM ${params.modelRole}] Menjalankan mode tiruan deterministik (tanpa API key eksternal)...`)
  try {
    const raw = JSON.parse(params.userPrompt)
    return params.schema.parse(raw)
  } catch {
    const result = params.schema.safeParse({})
    if (result.success) return result.data
    throw new Error('LLM output format error (mode tiruan)')
  }
}
