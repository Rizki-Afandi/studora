import http from 'node:http'

export interface MockLlmConfig {
  port: number
  ttftMs: number
  tokensPerSec: number
  errorRate429: number
}

const defaultConfig: MockLlmConfig = {
  port: Number(process.env.MOCK_LLM_PORT || 20129),
  ttftMs: Number(process.env.MOCK_LLM_TTFT_MS || 50),
  tokensPerSec: Number(process.env.MOCK_LLM_TOKENS_PER_SEC || 200),
  errorRate429: Number(process.env.MOCK_LLM_ERROR_RATE_429 || 0),
}

export function createMockLlmServer(config: Partial<MockLlmConfig> = {}) {
  const cfg = { ...defaultConfig, ...config }

  const server = http.createServer(async (req, res) => {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Title, HTTP-Referer')

    if (req.method === 'OPTIONS') {
      res.writeHead(200)
      res.end()
      return
    }

    const url = req.url || '/'

    // 1. Models endpoint
    if (url === '/v1/models' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          object: 'list',
          data: [
            { id: 'mock-llm-reasoning', object: 'model', owned_by: 'mock' },
            { id: 'mock-llm-fast', object: 'model', owned_by: 'mock' },
          ],
        })
      )
      return
    }

    // 2. Health check
    if (url === '/health' || url === '/') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ status: 'ok', mock: true }))
      return
    }

    // 3. Embeddings endpoint
    if (url === '/v1/embeddings' && req.method === 'POST') {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}')
          const inputs = Array.isArray(parsed.input) ? parsed.input : [parsed.input || '']
          // 1536-dimensional mock embedding vector
          const mockVec = Array(1536).fill(0.01)
          const data = inputs.map((_: unknown, idx: number) => ({
            object: 'embedding',
            index: idx,
            embedding: mockVec,
          }))

          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(
            JSON.stringify({
              object: 'list',
              data,
              model: parsed.model || 'mock-embedding',
              usage: { prompt_tokens: inputs.length * 10, total_tokens: inputs.length * 10 },
            })
          )
        } catch {
          res.writeHead(400)
          res.end(JSON.stringify({ error: 'Invalid JSON' }))
        }
      })
      return
    }

    // 4. Chat Completions endpoint
    if (url === '/v1/chat/completions' && req.method === 'POST') {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', async () => {
        try {
          const parsed = JSON.parse(body || '{}')
          const messages = parsed.messages || []
          const isStream = Boolean(parsed.stream)

          // Simulate rate limit 429 if configured
          if (cfg.errorRate429 > 0 && Math.random() < cfg.errorRate429) {
            res.writeHead(429, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: { message: 'Rate limit exceeded (mock 429)' } }))
            return
          }

          // Simulate TTFT (Time to First Token)
          if (cfg.ttftMs > 0) {
            await new Promise((r) => setTimeout(r, cfg.ttftMs))
          }

          // Deterministic smart response based on user message
          const lastMsg = messages[messages.length - 1]?.content || ''
          const normalized = String(lastMsg).toLowerCase()

          let responseText =
            'Tentu, saya siap membantu Anda memahami materi dan mengelola jadwal perkuliahan Anda dengan baik.'

          if (normalized.includes('tugas') || normalized.includes('pindahin')) {
            responseText =
              'Tugas perkuliahan Anda telah berhasil diperbarui sesuai jadwal yang Anda minta. Silakan periksa kembali daftar agenda belajar Anda.'
          } else if (normalized.includes('hapus') && normalized.includes('semua')) {
            responseText =
              'Permintaan penghapusan telah disiapkan. Demi keamanan data Anda, silakan berikan konfirmasi pada kartu di bawah.'
          } else if (normalized.includes('prioritas') || normalized.includes('hari ini')) {
            responseText =
              'Prioritas utama Anda hari ini adalah menyelesaikan laporan lab Jaringan Komputer dan mereview konsep dasar Basis Data.'
          } else if (normalized.includes('halaman') || normalized.includes('snapshot')) {
            responseText =
              'Berdasarkan halaman Tugas yang sedang aktif, terdapat 6 tugas perkuliahan terdaftar dengan 2 tugas yang segera jatuh tempo.'
          } else if (normalized.includes('kuis') || normalized.includes('soal')) {
            responseText =
              'Berikut adalah penjelasan konsep perkuliahan tersebut secara mendalam [c1]. Materi ini penting untuk persiapan kuis Anda.'
          }

          const inTokens = Math.max(10, Math.ceil(JSON.stringify(messages).length / 4))
          const outTokens = Math.max(10, Math.ceil(responseText.length / 4))

          if (isStream) {
            res.writeHead(200, {
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              Connection: 'keep-alive',
            })

            const words = responseText.split(' ')
            const delayPerWord = Math.max(2, Math.round(1000 / (cfg.tokensPerSec || 100)))

            for (let i = 0; i < words.length; i++) {
              const chunkText = (i === 0 ? '' : ' ') + words[i]
              const chunkObj = {
                id: 'chatcmpl-mock-' + Date.now(),
                object: 'chat.completion.chunk',
                created: Math.floor(Date.now() / 1000),
                model: parsed.model || 'mock-llm',
                choices: [
                  {
                    index: 0,
                    delta: { content: chunkText },
                    finish_reason: i === words.length - 1 ? 'stop' : null,
                  },
                ],
              }
              res.write(`data: ${JSON.stringify(chunkObj)}\n\n`)
              if (delayPerWord > 0) {
                await new Promise((r) => setTimeout(r, delayPerWord))
              }
            }

            res.write('data: [DONE]\n\n')
            res.end()
          } else {
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(
              JSON.stringify({
                id: 'chatcmpl-mock-' + Date.now(),
                object: 'chat.completion',
                created: Math.floor(Date.now() / 1000),
                model: parsed.model || 'mock-llm',
                choices: [
                  {
                    index: 0,
                    message: { role: 'assistant', content: responseText },
                    finish_reason: 'stop',
                  },
                ],
                usage: {
                  prompt_tokens: inTokens,
                  completion_tokens: outTokens,
                  total_tokens: inTokens + outTokens,
                },
              })
            )
          }
        } catch {
          res.writeHead(400)
          res.end(JSON.stringify({ error: 'Bad request' }))
        }
      })
      return
    }

    res.writeHead(404)
    res.end(JSON.stringify({ error: 'Not found' }))
  })

  return {
    server,
    listen: (port = cfg.port) =>
      new Promise<number>((resolve) => {
        server.listen(port, () => {
          const addr = server.address()
          const assignedPort = typeof addr === 'object' && addr ? addr.port : port
          resolve(assignedPort)
        })
      }),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

// Standalone execution
if (process.argv[1]?.endsWith('server.ts') || process.argv[1]?.endsWith('server.js')) {
  const instance = createMockLlmServer()
  instance.listen(defaultConfig.port).then((port) => {
    console.log(`[Mock LLM Server] Running at http://localhost:${port}`)
    console.log(`Config: TTFT=${defaultConfig.ttftMs}ms, tokens/s=${defaultConfig.tokensPerSec}`)
  })
}
