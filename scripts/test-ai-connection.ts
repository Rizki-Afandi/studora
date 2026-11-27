import 'dotenv/config'
import { generateText } from 'ai'
import { createOpenAI } from '@ai-sdk/openai'

async function main() {
  const apiKey = process.env.CUSTOM_AI_API_KEY || process.env.AI_API_KEY
  const baseURL =
    process.env.CUSTOM_AI_BASE_URL ||
    process.env.AI_BASE_URL ||
    'https://openrouter.ai/api/v1'
  const modelName =
    process.env.LLM_MODEL_REASONING ||
    process.env.LLM_MODEL_FAST ||
    'qd/dfmodel'

  console.log('='.repeat(66))
  console.log('   PENGUJIAN KONEKSI AI (9router / Qoder / OpenAI-Compatible)   ')
  console.log('='.repeat(66))
  console.log(`📡 Base URL   : ${baseURL}`)
  console.log(`🔑 API Key    : ${apiKey ? apiKey.slice(0, 6) + '...' + apiKey.slice(-4) : '(BELUM DIISI)'}`)
  console.log(`🧠 Model ID   : ${modelName}`)
  console.log('='.repeat(66))

  if (!apiKey) {
    console.log('\n⚠️  CUSTOM_AI_API_KEY belum disetel di file .env!')
    console.log('\nSilakan buka file .env dan tambahkan konfigurasi berikut:\n')
    console.log('# --- Konfigurasi 9router / Qoder ---')
    console.log('LLM_PROVIDER="custom"')
    console.log(`CUSTOM_AI_BASE_URL="${baseURL}"`)
    console.log('CUSTOM_AI_API_KEY="sk-api-key-anda-di-sini"')
    console.log(`LLM_MODEL_REASONING="${modelName}"`)
    console.log(`LLM_MODEL_FAST="${modelName}"\n`)
    console.log('Setelah menyimpan .env, jalankan kembali: npm run ai:test\n')
    process.exit(1)
  }

  console.log('\n[1/2] Mengirim pesan pengujian singkat ke provider...')
  const startTime = Date.now()

  try {
    const client = createOpenAI({
      baseURL,
      apiKey,
      headers: {
        'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
        'X-Title': 'AI Study Partner LMS',
      },
      fetch: async (url, options) => {
        let body = options?.body
        if (typeof body === 'string' && body.startsWith('{')) {
          try {
            const parsed = JSON.parse(body)
            if (parsed.stream === undefined) {
              parsed.stream = false
              body = JSON.stringify(parsed)
            }
          } catch {}
        }
        return fetch(url, { ...options, body })
      },
    })

    const { text, usage } = await generateText({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      model: client.chat(modelName) as any,
      prompt: 'Halo! Tolong jawab satu kata saja: "ONLINE"',
      temperature: 0.1,
    })

    const latency = Date.now() - startTime
    console.log(`✓ Terhubung dan merespons dalam ${latency} ms!\n`)
    console.log(`📝 Respons dari ${modelName}:`)
    console.log(`"${text.trim()}"\n`)

    if (usage) {
      console.log(`📊 Penggunaan Token: total=${usage.totalTokens || 0}`)
    }

    console.log('\n' + '='.repeat(66))
    console.log('✅ SUKSES: Model 9router/Qoder terhubung dengan sempurna ke project!')
    console.log('='.repeat(66))
  } catch (err: unknown) {
    const error = err as { message?: string; status?: number; statusCode?: number; code?: string }
    console.error('\n❌ Gagal terhubung ke API model:')
    console.error(`Pesan: ${error.message || String(err)}`)

    console.log('\n🔍 Bantuan Diagnosa:')
    if (error.status === 401 || error.statusCode === 401) {
      console.log('-> Error 401 Unauthorized: API Key salah atau saldo/kuota akun habis.')
    } else if (error.status === 404 || error.statusCode === 404) {
      console.log(`-> Error 404 Not Found: Nama model "${modelName}" atau endpoint Base URL "${baseURL}" salah. Pastikan format penamaan model sesuai dashboard 9router/Qoder.`)
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      console.log(`-> Error Jaringan: URL "${baseURL}" tidak dapat dihubungi. Periksa apakah layanan 9router sedang berjalan di port tersebut.`)
    } else {
      console.log('-> Periksa kembali format Base URL (biasanya berakhiran /v1) dan API Key Anda.')
    }
    process.exit(1)
  }
}

void main()
