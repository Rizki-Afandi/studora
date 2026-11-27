import 'dotenv/config'
import './register-server-only'
import { generateText } from 'ai'
import { getLanguageModel, isLiveAiConfigured } from '../server/ai/models'

async function probeModels() {
  console.log('======================================================================')
  console.log('    AI STUDY PARTNER — MODEL LATENCY PROBE (§9.9d & OPT-L10)          ')
  console.log('======================================================================')

  if (!isLiveAiConfigured()) {
    console.log('⚠️  API Key belum disetel di .env. Menggunakan mode mock.')
    return
  }

  const roles: Array<'fast' | 'reasoning'> = ['fast', 'reasoning']

  for (const role of roles) {
    const modelInstance = getLanguageModel(role)
    if (!modelInstance) continue

    console.log(`\n[PROBE ${role.toUpperCase()}] Model: ${modelInstance.provider}:${modelInstance.modelName}`)
    const prompt = 'Jelaskan secara singkat dalam 2 kalimat apa itu algoritma Dijkstra dan kegunaannya.'

    const t0 = performance.now()
    try {
      const res = await generateText({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        model: modelInstance.model as any,
        prompt,
        maxOutputTokens: 120,
      })
      const totalMs = Math.round(performance.now() - t0)
      const textLen = res.text.length
      const estTokens = Math.ceil(textLen / 4)
      const tokensPerSec = Math.round((estTokens / (totalMs / 1000)) * 10) / 10

      console.log(`  ✓ Durasi Total     : ${totalMs} ms`)
      console.log(`  ✓ Karakter / Token : ${textLen} chars (~${estTokens} tokens)`)
      console.log(`  ✓ Kecepatan Rata2  : ${tokensPerSec} tokens/detik`)
      console.log(`  ✓ Cuplikan Balasan : "${res.text.slice(0, 80).replace(/\n/g, ' ')}..."`)
    } catch (err) {
      console.error(`  ❌ Gagal memanggil ${role}:`, err instanceof Error ? err.message : err)
    }
  }

  console.log('\n✅ Probe latensi model selesai.')
}

probeModels()
