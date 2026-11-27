import 'dotenv/config'

// Mock 'server-only' for standalone node scripts
try {
  const serverOnlyPath = require.resolve('server-only')
  require.cache[serverOnlyPath] = {
    id: serverOnlyPath,
    filename: serverOnlyPath,
    loaded: true,
    exports: {},
  } as unknown as NodeJS.Module
} catch {
  // Ignored
}

import { env } from '../server/config/env'

async function ensureBucket() {
  const endpoint = env.S3_ENDPOINT || 'http://localhost:9000'
  const bucket = env.S3_BUCKET || 'ai-lms-materials'

  console.log(`[Storage] Memeriksa ketersediaan bucket S3 "${bucket}" di ${endpoint}...`)

  try {
    const res = await fetch(`${endpoint}/${bucket}`, {
      method: 'HEAD',
    })

    if (res.ok || res.status === 200) {
      console.log(`[Storage] ✓ Bucket "${bucket}" siap digunakan.`)
      return
    }

    if (res.status === 404) {
      console.log(`[Storage] Bucket belum ada, mencoba membuat bucket "${bucket}"...`)
      const createRes = await fetch(`${endpoint}/${bucket}`, {
        method: 'PUT',
      })
      if (createRes.ok || createRes.status === 200) {
        console.log(`[Storage] ✓ Berhasil membuat bucket "${bucket}".`)
      } else {
        console.warn(`[Storage] Gagal membuat bucket secara otomatis (status ${createRes.status}). Anda dapat membuatnya manual di MinIO console (http://localhost:9001).`)
      }
    }
  } catch (err) {
    console.log(`[Storage] MinIO lokal belum berjalan atau tidak dapat dihubungi (${err instanceof Error ? err.message : err}).`)
    console.log(`[Storage] Tip: Jalankan "docker compose up -d" untuk mengaktifkan MinIO, PostgreSQL pgvector, dan Mailpit.`)
  }
}

ensureBucket().catch(console.error)

