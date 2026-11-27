import 'server-only'
import crypto from 'node:crypto'
import { prisma } from '@/server/db/client'
import { env } from '@/server/config/env'
import { createOpenAI, openai } from '@ai-sdk/openai'
import { embedMany } from 'ai'
import { llmScheduler } from '@/server/ai/scheduler'

// In-memory cache per pengguna untuk embedding: (userId:sha256) -> vector string
const userEmbeddingCache = new Map<string, string>()
const MAX_CACHE_ENTRIES = 2000

/**
 * OPT-U04: Embedding berthroughput tinggi dengan:
 * 1. Deduplikasi teks chunk identik (hanya meng-embed teks unik).
 * 2. Penjadwalan lewat LlmScheduler (jalur latar P3 dengan AIMD backoff).
 * 3. Cache in-memory per pengguna (user_id, sha256(teks)).
 */
export async function generateEmbeddings(
  texts: string[],
  userId?: string
): Promise<string[]> {
  const DIMENSIONS = env.EMBEDDING_DIM || 1536
  const results: string[] = new Array(texts.length)

  // 1. Cek cache in-memory & deduplikasi teks identik
  const uniqueTextsToEmbed: string[] = []
  const textToUniqueIdx = new Map<string, number>()
  const originalToUniqueMap: number[] = new Array(texts.length)

  for (let i = 0; i < texts.length; i++) {
    const text = texts[i]
    const textHash = crypto.createHash('sha256').update(text).digest('hex')
    const cacheKey = userId ? `${userId}:${textHash}` : textHash

    if (userEmbeddingCache.has(cacheKey)) {
      results[i] = userEmbeddingCache.get(cacheKey)!
      continue
    }

    if (textToUniqueIdx.has(text)) {
      originalToUniqueMap[i] = textToUniqueIdx.get(text)!
    } else {
      const idx = uniqueTextsToEmbed.length
      textToUniqueIdx.set(text, idx)
      uniqueTextsToEmbed.push(text)
      originalToUniqueMap[i] = idx
    }
  }

  // Jika semua sudah ada di cache, langsung kembalikan
  if (uniqueTextsToEmbed.length === 0) {
    return results
  }

  const apiKey = env.EMBEDDING_API_KEY || env.CUSTOM_AI_API_KEY || env.OPENAI_API_KEY
  const baseUrl = env.EMBEDDING_BASE_URL || env.CUSTOM_AI_BASE_URL
  let uniqueEmbeddings: string[] = []

  // 2. Pemanggilan API Embedding Nyata lewat LlmScheduler (jalur P3 latar)
  if (apiKey && env.EMBEDDING_PROVIDER !== 'mock') {
    try {
      const client = baseUrl
        ? createOpenAI({ baseURL: baseUrl, apiKey })
        : openai

      const { result: embedRes } = await llmScheduler.schedule({
        userId: userId || 'system',
        lane: 'P3',
        fn: async () => {
          return embedMany({
            model: client.embedding(env.EMBEDDING_MODEL),
            values: uniqueTextsToEmbed,
          })
        },
      })

      if (embedRes?.embeddings?.length === uniqueTextsToEmbed.length) {
        uniqueEmbeddings = embedRes.embeddings.map((vec) => `[${vec.join(',')}]`)
        if (userId && embedRes.usage) {
          try {
            await prisma.llmUsage.create({
              data: {
                userId,
                purpose: 'embedding',
                provider: baseUrl ? 'custom' : 'openai',
                model: env.EMBEDDING_MODEL,
                inputTokens: embedRes.usage.tokens || 0,
                outputTokens: 0,
              },
            })
          } catch {
            // logging non-fatal
          }
        }
      }
    } catch (apiErr) {
      console.warn('[Embedding] API eksternal gagal, beralih ke pseudo-embedding deterministik:', apiErr)
    }
  }

  // 3. Fallback: Pseudo-embedding deterministik (offline/dev/test)
  if (uniqueEmbeddings.length !== uniqueTextsToEmbed.length) {
    uniqueEmbeddings = uniqueTextsToEmbed.map((text) => {
      const hash = crypto.createHash('sha256').update(text).digest()
      const vector = new Array(DIMENSIONS)
      for (let j = 0; j < DIMENSIONS; j++) {
        const byte = hash[j % hash.length]
        vector[j] = Number(((byte / 255) * 2 - 1).toFixed(4))
      }
      return `[${vector.join(',')}]`
    })

    if (userId) {
      const totalTokens = uniqueTextsToEmbed.reduce((acc, t) => acc + Math.ceil(t.length / 4), 0)
      try {
        await prisma.llmUsage.create({
          data: {
            userId,
            purpose: 'embedding',
            provider: 'mock',
            model: 'text-embedding-3-small-mock',
            inputTokens: totalTokens,
            outputTokens: 0,
          },
        })
      } catch {
        // logging non-fatal
      }
    }
  }

  // 4. Simpan ke cache & petakan kembali ke posisi array asal
  for (let uIdx = 0; uIdx < uniqueTextsToEmbed.length; uIdx++) {
    const text = uniqueTextsToEmbed[uIdx]
    const vecStr = uniqueEmbeddings[uIdx]
    const textHash = crypto.createHash('sha256').update(text).digest('hex')
    const cacheKey = userId ? `${userId}:${textHash}` : textHash

    if (userEmbeddingCache.size >= MAX_CACHE_ENTRIES) {
      const first = userEmbeddingCache.keys().next().value
      if (first) userEmbeddingCache.delete(first)
    }
    userEmbeddingCache.set(cacheKey, vecStr)
  }

  for (let i = 0; i < texts.length; i++) {
    if (!results[i]) {
      const uIdx = originalToUniqueMap[i]
      results[i] = uniqueEmbeddings[uIdx]
    }
  }

  return results
}
