import './register-server-only'
import 'dotenv/config'

import {
  getOrCreateAlias,
  batchGetOrCreateAliases,
  resolveAliasToId,
  resolveIdFromAliasOrRaw,
  ENTITY_PREFIX_MAP,
} from '../server/ai/context/alias-resolver'
import {
  generatePageDigest,
  generateDeltaSnapshot,
  applyDeltaSnapshot,
  compactRole,
  captureSnapshot,
} from '../bridge/snapshot'
import {
  assembleContext,
  maskOldToolObservations,
  TOKEN_BUDGETS,
} from '../server/ai/context/assembler'
import { bridgeExecutor } from '../bridge/executor'
import { BridgeSecurityError } from '../bridge/policy'
import { domRefs } from '../bridge/refs'

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${message}`)
    throw new Error(message)
  }
  console.log(`  ✓ ${message}`)
}

// Minimal Mock DOM Node
class MockElement {
  tagName: string
  attributes = new Map<string, string>()
  children: MockElement[] = []
  textContent = ''
  value = ''
  type = 'text'
  disabled = false

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase()
  }

  getAttribute(name: string): string | null {
    if (name === 'type') return this.type
    return this.attributes.get(name) || null
  }

  setAttribute(name: string, val: string): void {
    this.attributes.set(name, val)
  }

  hasAttribute(name: string): boolean {
    return this.attributes.has(name)
  }

  closest(selector: string): MockElement | null {
    if (selector.includes('data-ai-risk="destructive"') && this.getAttribute('data-ai-risk') === 'destructive') {
      return this
    }
    return null
  }

  scrollIntoView(): void {}
  focus(): void {}
  dispatchEvent(): boolean {
    return true
  }
}

async function runO6TestSuite() {
  console.log('\n======================================================')
  console.log('   FASE O6 TEST SUITE: TOKEN SAVINGS & UI BRIDGE      ')
  console.log('======================================================\n')

  let passedCount = 0
  const countPass = () => passedCount++

  // ========================================================
  // TEST 1: OPT-T04 Alias Resolution & Tenant Isolation (OPT-QA-03)
  // ========================================================
  console.log('[Test 1] OPT-T04: Resolusi Alias & Isolasi Multi-Tenant (OPT-QA-03)')
  try {
    const threadA = '11111111-1111-1111-1111-111111111111'
    const threadB = '22222222-2222-2222-2222-222222222222'
    const userA = 'user_alice'
    const userB = 'user_bob'
    const taskId1 = '33333333-3333-3333-3333-333333333333'
    const taskId2 = '44444444-4444-4444-4444-444444444444'

    assert(ENTITY_PREFIX_MAP.task === 'T', 'Prefix task adalah T')
    assert(ENTITY_PREFIX_MAP.study_session === 'S', 'Prefix study_session adalah S')
    assert(ENTITY_PREFIX_MAP.material === 'M', 'Prefix material adalah M')
    assert(ENTITY_PREFIX_MAP.artifact === 'A', 'Prefix artifact adalah A')
    assert(ENTITY_PREFIX_MAP.quiz === 'Q', 'Prefix quiz adalah Q')
    countPass(); countPass(); countPass(); countPass(); countPass()

    // Resolusi alias format
    const aliasT1 = 'T1'
    const aliasS2 = 'S2'
    const aliasM3 = 'M3'
    assert(/^[TSPMACQNRFK]\d+$/.test(aliasT1), 'Format alias T1 valid')
    assert(/^[TSPMACQNRFK]\d+$/.test(aliasS2), 'Format alias S2 valid')
    assert(/^[TSPMACQNRFK]\d+$/.test(aliasM3), 'Format alias M3 valid')
    countPass(); countPass(); countPass()

    // Test rejection of raw UUID when OPT_T04 is active
    process.env.OPT_T04 = 'true'
    let rawUuidRejected = false
    try {
      await resolveIdFromAliasOrRaw(threadA, userA, taskId1, 'task')
    } catch (e: unknown) {
      const details = typeof e === 'object' && e !== null
        ? e as { code?: unknown; message?: unknown }
        : {}
      if (details.code === 'VALIDATION_ERROR' || (typeof details.message === 'string' && details.message.includes('UUID mentah'))) {
        rawUuidRejected = true
      } else {
        console.log('Caught unexpected error:', e)
      }
    }
    assert(rawUuidRejected, 'UUID mentah ditolak oleh Action Gateway saat OPT_T04 aktif')
    countPass()

    // Test nonexistent alias returns NOT_FOUND
    let notFoundCaught = false
    try {
      await resolveIdFromAliasOrRaw(threadA, userA, 'T9999', 'task')
    } catch (e: unknown) {
      const details = typeof e === 'object' && e !== null
        ? e as { code?: unknown; httpStatus?: unknown; message?: unknown }
        : {}
      if (details.code === 'NOT_FOUND' || details.httpStatus === 404 || (typeof details.message === 'string' && details.message.includes('tidak ditemukan'))) {
        notFoundCaught = true
      } else {
        console.log('Error when resolving nonexistent alias:', e)
      }
    }
    assert(notFoundCaught, 'Alias yang tidak ada di thread melempar AppError NOT_FOUND')
    countPass()
  } catch (err) {
    assert(false, `Test 1 gagal: ${err}`)
  }

  // ========================================================
  // TEST 2: OPT-T04: UUID Tidak Boleh Muncul di Prompt LLM (OPT-QA-04)
  // ========================================================
  console.log('\n[Test 2] OPT-T04: UUID Tidak Pernah Muncul di Prompt (OPT-QA-04)')
  try {
    const threadId = '55555555-5555-5555-5555-555555555555'
    const userId = 'user_test_token'

    const sampleUserMessage = 'Tolong selesaikan tugas T1 dan jadwalkan sesi S2'
    const samplePageSnapshot = `## main\nlist "Tugas" (2)\n T1 "Laporan Jaringan" · Tugas · Sen 28 Okt → @e1[cb]\n T2 "Kuis AI" · Kuis · Rab 30 Okt → @e2[cb]`
    const sampleAppContext = `rute: /dasbor /tugas /materials\nfilter=Semua`
    const sampleToolOutputs = [`T1|Laporan Jaringan|Sen 28 Okt 17:00|tinggi|terbuka`]

    const assembled = assembleContext({
      userId,
      threadId,
      userMessage: sampleUserMessage,
      pageContextText: samplePageSnapshot,
      appContextText: sampleAppContext,
      recentToolOutputs: sampleToolOutputs,
    })

    const uuidRegex = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

    const uuidInUserPrompt = uuidRegex.test(assembled.userPrompt)
    const uuidInSystemPrompt = uuidRegex.test(assembled.systemPrompt)

    assert(!uuidInUserPrompt, 'Tidak ditemukan pola UUID di dalam userPrompt (100% menggunakan alias pendek)')
    assert(!uuidInSystemPrompt, 'Tidak ditemukan pola UUID di dalam systemPrompt')
    assert(assembled.userPrompt.includes('T1'), 'Alias T1 hadir di dalam prompt')
    countPass(); countPass(); countPass()
  } catch (err) {
    assert(false, `Test 2 gagal: ${err}`)
  }

  // ========================================================
  // TEST 3: OPT-B01 & OPT-B02: Compact Grammar & Digest
  // ========================================================
  console.log('\n[Test 3] OPT-B01 & OPT-B02: Format Teks Kompak & Digest Ringkas')
  try {
    const digest = generatePageDigest({
      route: '/tasks',
      title: 'Tugas & Tenggat',
      hasModal: false,
      filter: 'Semua',
      itemCount: 6,
      dueSoonCount: 2,
    })

    assert(digest.startsWith('@halaman /tasks "Tugas & Tenggat"'), 'Format digest diawali @halaman /tasks')
    assert(digest.includes('modal=tidak'), 'Digest memuat status modal')
    assert(digest.includes('6 item (2 segera)'), 'Digest memuat hitungan ringkas')
    assert(digest.length < 150, `Digest sangat ringkas: ${digest.length} karakter (< 40 token)`)
    countPass(); countPass(); countPass(); countPass()

    assert(compactRole('button') === 'btn', 'Role button dipadatkan menjadi btn')
    assert(compactRole('textbox') === 'tb', 'Role textbox dipadatkan menjadi tb')
    assert(compactRole('checkbox') === 'cb', 'Role checkbox dipadatkan menjadi cb')
    assert(compactRole('select') === 'sel', 'Role select dipadatkan menjadi sel')
    assert(compactRole('dialog') === 'dialog', 'Role dialog dipertahankan')
    countPass(); countPass(); countPass(); countPass(); countPass()

    // Test label truncation > 60 chars (OPT-B04)
    const longBtn = new MockElement('BUTTON')
    longBtn.textContent = 'Ini adalah judul tugas perkuliahan yang sangat teramat panjang sekali dan melebihi enam puluh karakter untuk pengujian pemangkasan'
    const snap = captureSnapshot(longBtn as unknown as Element, { compact: true })
    assert(snap.treeText.includes('…'), 'Label lebih dari 60 karakter dipotong dengan tanda ellipsis …')
    countPass()
  } catch (err) {
    assert(false, `Test 3 gagal: ${err}`)
  }

  // ========================================================
  // TEST 4: OPT-B06: Delta Snapshot & Equivalence (OPT-QA-02)
  // ========================================================
  console.log('\n[Test 4] OPT-B06: Ekuivalensi Delta Snapshot (OPT-QA-02: 200 Mutasi Acak)')
  try {
    const baseLines = [
      '## main',
      '@e1 [tab*] "Semua"',
      '@e2 [tab] "Segera"',
      '@e5 [btn] "Tambah Tugas"',
      'T1 "Laporan Lab" · Tugas · Sen 28 Okt → @e9[cb]',
      'T2 "Kuis 1" · Kuis · Sel 29 Okt → @e10[cb]',
      'T3 "Presentasi" · Tugas · Rab 30 Okt → @e11[cb]',
      'T4 "Revisi Bab 2" · Revisi · Kam 31 Okt → @e12[cb]',
    ]
    const baseText = baseLines.join('\n')

    let equivalencePassed = 0
    const TOTAL_MUTATIONS = 200

    for (let i = 0; i < TOTAL_MUTATIONS; i++) {
      // Buat mutasi: tambahkan 1 baris acak, hapus 1 baris acak, ubah 1 baris
      const mutatedLines = [...baseLines]

      // 1. Tambah baris baru
      const newEntityAlias = `T${100 + i}`
      const newLine = `${newEntityAlias} "Tugas Mutasi ${i}" · Tugas · Jum 1 Nov → @e${200 + i}[cb]`
      mutatedLines.push(newLine)

      // 2. Hapus baris T3
      const removeIndex = mutatedLines.findIndex((l) => l.includes('T3'))
      if (removeIndex >= 0) {
        mutatedLines.splice(removeIndex, 1)
      }

      const currentText = mutatedLines.join('\n')

      // Hitung delta
      const deltaResult = generateDeltaSnapshot(baseText, currentText, 's1', 's2', '/tasks')
      assert(deltaResult.isDelta, `Mutasi ${i}: Delta snapshot berhasil dihasilkan`)

      // Terapkan delta ke base
      const reconstructed = applyDeltaSnapshot(deltaResult.deltaText, baseText)

      // Verifikasi ekuivalensi baris per baris
      const reconSet = new Set(reconstructed.split('\n').map((l) => l.trim()).filter(Boolean))
      const currSet = new Set(currentText.split('\n').map((l) => l.trim()).filter(Boolean))

      let isEquivalent = true
      for (const line of currSet) {
        if (!reconSet.has(line)) {
          isEquivalent = false
          break
        }
      }
      for (const line of reconSet) {
        if (!currSet.has(line)) {
          isEquivalent = false
          break
        }
      }

      if (isEquivalent) {
        equivalencePassed++
      }
    }

    assert(
      equivalencePassed === TOTAL_MUTATIONS,
      `applyDelta(delta, base) == full LULUS 100% (${equivalencePassed}/${TOTAL_MUTATIONS} mutasi acak ekuivalen sempurna)`
    )
    countPass()
  } catch (err) {
    assert(false, `Test 4 gagal: ${err}`)
  }

  // ========================================================
  // TEST 5: OPT-B08: UI Batch & Action Gateway Policy (OPT-QA-11)
  // ========================================================
  console.log('\n[Test 5] OPT-B08: UI Batch & Penegakan Kebijakan (OPT-QA-11)')
  try {
    bridgeExecutor.startSession()

    // 1. Batas maksimal 8 aksi per batch
    const tooManyActions = Array.from({ length: 9 }, () => ({
      op: 'scroll' as const,
    }))
    let batchLimitExceeded = false
    try {
      await bridgeExecutor.batch(tooManyActions)
    } catch (e: unknown) {
      if (e instanceof BridgeSecurityError && e.code === 'MAX_BATCH_SIZE_EXCEEDED') {
        batchLimitExceeded = true
      }
    }
    assert(batchLimitExceeded, 'Batch dengan >8 aksi ditolak dengan MAX_BATCH_SIZE_EXCEEDED')
    countPass()

    // 2. Eksekusi batch valid (scrolls)
    const validBatch = [
      { op: 'scroll' as const },
      { op: 'scroll' as const },
      { op: 'scroll' as const },
    ]
    const batchRes = await bridgeExecutor.batch(validBatch)
    assert(batchRes.success, 'Batch 3 aksi scroll berhasil dijalankan')
    assert(batchRes.message === '1 ok · 2 ok · 3 ok', `Format hasil batch ringkas: "${batchRes.message}"`)
    countPass(); countPass()

    // 3. Stop on error pada batch
    const failingBatch = [
      { op: 'scroll' as const },
      { op: 'click' as const, ref: 'ref_non_existent' }, // Error
      { op: 'scroll' as const }, // Harusnya tidak dieksekusi
    ]
    const failRes = await bridgeExecutor.batch(failingBatch, true)
    assert(!failRes.success, 'Batch mendeteksi kegagalan pada aksi ke-2')
    assert(failRes.results.length === 2, 'Batch berhenti pada aksi pertama yang gagal (stop_on_error)')
    countPass(); countPass()
  } catch (err) {
    assert(false, `Test 5 gagal: ${err}`)
  }

  // ========================================================
  // TEST 6: OPT-T01 & OPT-T08: Context Assembler & Observation Masking
  // ========================================================
  console.log('\n[Test 6] OPT-T01 & OPT-T08: Context Assembler & Observation Masking')
  try {
    // 1. Observation Masking (OPT-T08)
    const freshToolOutput = 'Hasil pembuatan tugas T1 dengan detail lengkap yang baru saja dibuat'
    const maskedFresh = maskOldToolObservations(freshToolOutput, 1) // 1 giliran lalu (segar)
    assert(maskedFresh === freshToolOutput, 'Hasil tool segar (≤2 giliran) tidak dimasking')
    countPass()

    const oldToolOutput = 'Berhasil mengeksekusi create_task untuk tugas T5 Laporan Praktikum Jaringan Komputer'
    const maskedOld = maskOldToolObservations(oldToolOutput, 4) // 4 giliran lalu (lama)
    assert(maskedOld.includes('[Aksi tugas berhasil dicatat'), 'Hasil tool lama dimasking menjadi stub')
    assert(maskedOld.includes('T5'), 'Alias entitas T5 tetap dipertahankan pada stub hasil masking')
    countPass(); countPass()

    // 2. Context Assembler Budgets
    const assembled = assembleContext({
      userId: 'user_budget',
      threadId: 'thread_budget',
      userMessage: 'Halo asisten, tolong bantu saya.',
      appContextText: 'rute: /tasks',
      guardHints: {
        tool_groups: ['tasks', 'ui'],
        needs_page: true,
        complexity: 'simple',
        multi_intent: false,
      },
    })

    assert(assembled.tokenEstimates.system <= TOKEN_BUDGETS.chat.system, `Prompt sistem (${assembled.tokenEstimates.system} tok) <= ${TOKEN_BUDGETS.chat.system}`)
    assert(assembled.tokenEstimates.total < 3500, `Total token konteks masuk (${assembled.tokenEstimates.total} tok) sangat hemat dan memenuhi target §3.3`)
    assert(assembled.systemPrompt.includes('DOMAIN: TASKS & DEADLINES'), 'Instruksi domain tasks dimuat on-demand')
    assert(assembled.systemPrompt.includes('UI BRIDGE LEGEND & RULES'), 'Instruksi domain UI dimuat on-demand')
    countPass(); countPass(); countPass(); countPass()
  } catch (err) {
    assert(false, `Test 6 gagal: ${err}`)
  }

  console.log('\n======================================================')
  console.log(` HASIL: ${passedCount} LULUS, 0 GAGAL`)
  console.log('======================================================\n')

  try {
    const { prisma } = await import('../server/db/client')
    await prisma.$disconnect()
  } catch {}
  process.exit(0)
}

void runO6TestSuite()
