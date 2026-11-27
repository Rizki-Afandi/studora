import 'dotenv/config'
import '../scripts/register-server-only'
import { prisma } from '../server/db/client'

export const BENCHMARK_USER_ID = 'perf-benchmark-user'

export async function seedBenchmarkData() {
  console.log('[PERF SEED] Memeriksa & menyiapkan pengguna benchmark...')

  // 1. Ensure Benchmark User & Profile
  await prisma.user.upsert({
    where: { id: BENCHMARK_USER_ID },
    update: {},
    create: {
      id: BENCHMARK_USER_ID,
      name: 'Benchmark Student',
      email: 'perf@ailms.internal',
      emailVerified: true,
      image: null,
    },
  })

  await prisma.profile.upsert({
    where: { userId: BENCHMARK_USER_ID },
    update: {},
    create: {
      userId: BENCHMARK_USER_ID,
      fullName: 'Benchmark Student',
      studyYear: 3,
      major: 'Teknik Informatika',
    },
  })

  await prisma.studyPreference.upsert({
    where: { userId: BENCHMARK_USER_ID },
    update: {},
    create: {
      userId: BENCHMARK_USER_ID,
      preferredTime: 'evening',
      dailyLimitMinutes: 120,
      sessionMinutes: 45,
      activeDays: [1, 2, 3, 4, 5],
    },
  })

  await prisma.userSetting.upsert({
    where: { userId: BENCHMARK_USER_ID },
    update: {},
    create: {
      userId: BENCHMARK_USER_ID,
      assistantUiControl: true,
      defaultOutputNote: 'Saya lebih suka penjelasan visual dengan diagram dan bullet points.',
    },
  })

  // 2. Check and seed each entity independently
  const taskCount = await prisma.task.count({ where: { userId: BENCHMARK_USER_ID } })
  if (taskCount < 10000) {
    console.log('[PERF SEED] Menghasilkan 10,000 tasks berskala...')
    await prisma.$executeRawUnsafe(`
      INSERT INTO tasks (id, user_id, title, description, kind, source, due_at, priority, status, created_at, updated_at)
      SELECT
        gen_random_uuid(),
        '${BENCHMARK_USER_ID}',
        'Tugas Kuliah #' || i,
        'Deskripsi tugas studi ke-' || i,
        'assignment',
        CASE WHEN i % 5 = 0 THEN 'study_plan' ELSE 'manual' END,
        now() + ((i % 14) - 7 || ' days')::interval,
        CASE WHEN i % 3 = 0 THEN 'high' WHEN i % 3 = 1 THEN 'medium' ELSE 'low' END,
        CASE WHEN i % 4 = 0 THEN 'done' ELSE 'open' END,
        now() - (i || ' minutes')::interval,
        now()
      FROM generate_series(1, 10000) AS i;
    `)
  } else {
    console.log(`[PERF SEED] Tasks sudah siap (${taskCount}).`)
  }

  const matCount = await prisma.material.count({ where: { userId: BENCHMARK_USER_ID } })
  if (matCount < 2000) {
    console.log('[PERF SEED] Menghasilkan 2,000 materials...')
    await prisma.$executeRawUnsafe(`
      INSERT INTO materials (id, user_id, title, original_filename, size_bytes, storage_key, mime_type, status, page_count, created_at, updated_at)
      SELECT
        gen_random_uuid(),
        '${BENCHMARK_USER_ID}',
        'Modul Kuliah Bab ' || i,
        'modul_' || i || '.pdf',
        102400 + (i * 10),
        'storage/perf/modul_' || i || '.pdf',
        'application/pdf',
        'ready',
        12 + (i % 20),
        now() - (i || ' minutes')::interval,
        now()
      FROM generate_series(1, 2000) AS i;
    `)
  } else {
    console.log(`[PERF SEED] Materials sudah siap (${matCount}).`)
  }

  const chunkCount = await prisma.materialChunk.count({ where: { userId: BENCHMARK_USER_ID } })
  if (chunkCount < 10000) {
    console.log('[PERF SEED] Menghasilkan 5 materials x 2,000 chunks (10,000 chunks) dengan vektor...')
    await prisma.$executeRawUnsafe(`
      DO $$
      DECLARE
        sample_vec vector(1536);
        mat_rec RECORD;
      BEGIN
        SELECT ('[' || string_agg((0.001 * (1 + (j % 10)))::text, ',') || ']')::vector INTO sample_vec FROM generate_series(1, 1536) j;
        
        FOR mat_rec IN (SELECT id FROM materials WHERE user_id = '${BENCHMARK_USER_ID}' ORDER BY created_at DESC LIMIT 5) LOOP
          INSERT INTO material_chunks (id, material_id, user_id, chunk_index, heading, content, page_start, page_end, token_count, embedding)
          SELECT
            gen_random_uuid(),
            mat_rec.id,
            '${BENCHMARK_USER_ID}',
            c.idx,
            'Bagian ' || c.idx || ': Pengantar Konsep Jaringan Komputer dan Algoritma',
            'Pembahasan konsep algoritma routing, protokol jaringan, model OSI, TCP/IP, dan basis data relasional bagian ke-' || c.idx || ' untuk mahasiswa tingkat sarjana.',
            1 + (c.idx / 10),
            1 + (c.idx / 10),
            120,
            sample_vec
          FROM generate_series(1, 2000) AS c(idx);
        END LOOP;
      END $$;
    `)
  } else {
    console.log(`[PERF SEED] Chunks sudah siap (${chunkCount}).`)
  }

  const searchCount = await prisma.searchIndex.count({ where: { userId: BENCHMARK_USER_ID } })
  if (searchCount < 100000) {
    console.log('[PERF SEED] Menghasilkan 100,000 search_index rows...')
    await prisma.$executeRawUnsafe(`
      INSERT INTO search_index (id, user_id, entity_type, entity_id, title, body, updated_at)
      SELECT
        gen_random_uuid(),
        '${BENCHMARK_USER_ID}',
        'task',
        gen_random_uuid(),
        'Topik Perkuliahan #' || i,
        'Penjelasan mendalam topik perkuliahan ke-' || i || ' mengenai teori komputasi, struktur data, dan sistem terdistribusi.',
        now()
      FROM generate_series(1, 100000) AS i;
    `)
  } else {
    console.log(`[PERF SEED] SearchIndex sudah siap (${searchCount}).`)
  }

  const threadCount = await prisma.chatThread.count({ where: { userId: BENCHMARK_USER_ID } })
  if (threadCount < 1000) {
    console.log('[PERF SEED] Menghasilkan 1,000 chat_threads...')
    await prisma.$executeRawUnsafe(`
      INSERT INTO chat_threads (id, user_id, title, summary, status, turn_locked, created_at, updated_at)
      SELECT
        gen_random_uuid(),
        '${BENCHMARK_USER_ID}',
        'Percakapan Belajar #' || i,
        'Ringkasan percakapan belajar topik ke-' || i,
        'active',
        false,
        now() - (i || ' hours')::interval,
        now()
      FROM generate_series(1, 1000) AS i;
    `)
  } else {
    console.log(`[PERF SEED] ChatThreads sudah siap (${threadCount}).`)
  }

  const usageCount = await prisma.llmUsage.count({ where: { userId: BENCHMARK_USER_ID } })
  if (usageCount < 50000) {
    console.log('[PERF SEED] Menghasilkan 50,000 llm_usage rows...')
    await prisma.$executeRawUnsafe(`
      INSERT INTO llm_usage (user_id, purpose, provider, model, input_tokens, output_tokens, created_at)
      SELECT
        '${BENCHMARK_USER_ID}',
        'agent',
        'google',
        'gemini-1.5-flash',
        150 + (i % 200),
        50 + (i % 100),
        now() - (i || ' minutes')::interval
      FROM generate_series(1, 50000) AS i;
    `)
  } else {
    console.log(`[PERF SEED] LlmUsage sudah siap (${usageCount}).`)
  }

  console.log('✅ [PERF SEED] Berhasil membuat dataset uji skala penuh!')
}

if (process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js')) {
  seedBenchmarkData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ [PERF SEED] Gagal:', err)
      process.exit(1)
    })
}
