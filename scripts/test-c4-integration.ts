import './register-server-only'
import 'dotenv/config'
import { prisma } from '../server/db/client'
import {
  executeStartWorkflow,
  executeApproveWorkflowPlan,
  executeSaveWorkflowResults,
  executeSaveChatAnswerAsNote,
  executeExtractTasksFromMaterial,
  executeProposeStudySlots,
  executeExportArtifact,
  executeRegenerateArtifact,
  executeResolveReviewFlags,
} from '../server/ai/tools/workflow-tools'
import { handleAssistantRunCompletedJob } from '../server/jobs/handlers/assistant-run-completed'

async function runC4IntegrationTests() {
  console.log(`\n======================================================`)
  console.log(`   FASE C4 INTEGRATION TESTS (Workflows & Document AI) `)
  console.log(`======================================================\n`)

  let passed = 0
  let failed = 0

  // 1. Setup Test User
  const testUserId = 'test_user_c4_workflow'
  let user = await prisma.user.findFirst({ where: { id: testUserId } })
  if (!user) {
    user = await prisma.user.create({
      data: {
        id: testUserId,
        email: 'user_c4_workflow@example.com',
        name: 'Workflow Assistant Tester',
        emailVerified: true,
      },
    })
  }

  // Setup user settings & preferences
  await prisma.userSetting.upsert({
    where: { userId: testUserId },
    create: {
      userId: testUserId,
      assistantEnabled: true,
      assistantConfirmAll: false,
      assistantUiControl: false,
      requireApproval: true,
    },
    update: {
      assistantEnabled: true,
      assistantConfirmAll: false,
      assistantUiControl: false,
      requireApproval: true,
    },
  })

  await prisma.studyPreference.upsert({
    where: { userId: testUserId },
    create: {
      userId: testUserId,
      dailyLimitMinutes: 120,
      sessionMinutes: 60,
      preferredTime: 'morning',
    },
    update: {
      dailyLimitMinutes: 120,
      sessionMinutes: 60,
      preferredTime: 'morning',
    },
  })

  // Cleanup residual data
  await prisma.reviewFlag.deleteMany({ where: { userId: testUserId } })
  await prisma.export.deleteMany({ where: { userId: testUserId } })
  await prisma.studySession.deleteMany({ where: { userId: testUserId } })
  await prisma.studyPlan.deleteMany({ where: { userId: testUserId } })
  await prisma.artifactVersion.deleteMany({ where: { artifact: { userId: testUserId } } })
  await prisma.artifact.deleteMany({ where: { userId: testUserId } })
  await prisma.workflowStepOutput.deleteMany({ where: { step: { run: { userId: testUserId } } } })
  await prisma.workflowStep.deleteMany({ where: { run: { userId: testUserId } } })
  await prisma.workflowEvent.deleteMany({ where: { run: { userId: testUserId } } })
  await prisma.workflowRunMaterial.deleteMany({ where: { run: { userId: testUserId } } })
  await prisma.workflowRun.deleteMany({ where: { userId: testUserId } })
  await prisma.chatMessage.deleteMany({ where: { userId: testUserId } })
  await prisma.chatThread.deleteMany({ where: { userId: testUserId } })
  await prisma.materialChunk.deleteMany({ where: { userId: testUserId } })
  await prisma.material.deleteMany({ where: { userId: testUserId } })

  // Setup test thread
  const thread = await prisma.chatThread.create({
    data: {
      userId: testUserId,
      title: 'Percakapan Alur Kerja Dokumen C4',
    },
  })

  const ctx = {
    userId: testUserId,
    threadId: thread.id,
  }

  // Setup test material (Dokumen kuliah lengkap)
  const material = await prisma.material.create({
    data: {
      userId: testUserId,
      title: 'Materi Kuliah Struktur Data & Algoritma',
      originalFilename: 'materi_struktur_data.pdf',
      sizeBytes: BigInt(102400),
      status: 'ready',
      mimeType: 'application/pdf',
      storageKey: `test/materi_struktur_data_${Date.now()}.pdf`,
      pageCount: 15,
      processedAt: new Date(),
    },
  })

  // Tambahkan chunks materi
  await prisma.materialChunk.createMany({
    data: [
      {
        materialId: material.id,
        userId: testUserId,
        chunkIndex: 0,
        pageStart: 1,
        pageEnd: 2,
        tokenCount: 150,
        content:
          'Bab 1: Pengantar Struktur Data. Struktur data adalah cara menyimpan dan mengorganisasi data agar dapat diakses secara efisien. Contoh: Array, Linked List, Stack, dan Queue.',
      },
      {
        materialId: material.id,
        userId: testUserId,
        chunkIndex: 1,
        pageStart: 3,
        pageEnd: 5,
        tokenCount: 180,
        content:
          'Bab 2: Pohon Biner dan Graf. Binary Search Tree (BST) memiliki sifat setiap simpul kiri lebih kecil dari akar, dan simpul kanan lebih besar. Kompleksitas pencarian rata-rata adalah O(log N).',
      },
    ],
  })

  try {
    // =========================================================================
    // TEST 1: Skenario S10 (Alur Kerja Lengkap dari Dokumen Lewat Chat)
    // =========================================================================
    console.log(`Testing Skenario S10: Alur kerja ringkasan + kuis + rencana lewat chat dengan gerbang persetujuan...`)

    // 1A. Asisten memulai workflow dari chat (start_workflow)
    const wfStartResult = await executeStartWorkflow(
      {
        material_ids: [material.id],
        requested_outputs: ['document_summary', 'practice_quiz', 'study_plan'],
        goal_text: 'Analisis menyeluruh materi struktur data',
      },
      ctx
    )

    const runData = (wfStartResult.result as { run: { id: string; title: string; status: string; steps: Array<{ id: string; title: string }> } }).run
    const dbRun = await prisma.workflowRun.findUnique({
      where: { id: runData.id },
      include: { steps: true },
    })

    const isOriginAssistant = dbRun?.origin === 'assistant'
    const isThreadLinked = dbRun?.threadId === thread.id
    const isAwaitingPlanApproval = dbRun?.status === 'awaiting_plan_approval'

    if (isOriginAssistant && isThreadLinked && isAwaitingPlanApproval && dbRun.steps.length >= 4) {
      console.log(`  ✅ S10.1 Passed: start_workflow membuat run dengan origin='assistant', thread_id terhubung, dan status awaiting_plan_approval.`)
      passed++
    } else {
      console.error(`  ❌ S10.1 Failed:`, { isOriginAssistant, isThreadLinked, status: dbRun?.status, stepsCount: dbRun?.steps.length })
      failed++
    }

    // 1B. Persetujuan Rencana Alur Kerja (approve_workflow_plan)
    const approveResult = await executeApproveWorkflowPlan({ run_id: runData.id }, ctx)
    const approveRes = approveResult.result as { run_id: string; status: string }

    if (approveRes && approveRes.status === 'queued') {
      console.log(`  ✅ S10.2 Passed: approve_workflow_plan menyetujui rencana alur kerja dan mengantrekan ke 'queued'.`)
      passed++
    } else {
      console.error(`  ❌ S10.2 Failed:`, approveResult)
      failed++
    }

    // 1C. Tunggu alur kerja diselesaikan oleh orkestrator
    console.log(`  Menunggu alur kerja agen selesai dijalankan...`)
    for (let attempts = 0; attempts < 40; attempts++) {
      const curRun = await prisma.workflowRun.findUnique({
        where: { id: runData.id },
        select: { status: true },
      })
      if (curRun?.status === 'completed' || curRun?.status === 'awaiting_review') {
        break
      }
      await new Promise((r) => setTimeout(r, 200))
    }

    // Periksa artifact yang dihasilkan
    const artifacts = await prisma.artifact.findMany({
      where: { runId: runData.id },
      include: { quiz: true, studyPlan: true, versions: true },
    })

    const hasSummary = artifacts.some((a) => a.type === 'document_summary')
    const hasQuiz = artifacts.some((a) => a.type === 'practice_quiz')
    const hasStudyPlan = artifacts.some((a) => a.type === 'study_plan')

    if (hasSummary && hasQuiz && hasStudyPlan) {
      console.log(`  ✅ S10.3 Passed: Dokumen berhasil menghasilkan Ringkasan + Kuis + Rencana Belajar terstruktur.`)
      passed++
    } else {
      console.error(`  ❌ S10.3 Failed: Artifacts tidak lengkap:`, artifacts.map((a) => a.type))
      failed++
    }

    // 1D. Simpan Hasil Alur Kerja ke Pustaka (save_workflow_results)
    const saveResults = await executeSaveWorkflowResults({ run_id: runData.id, force: true }, ctx)
    const saveRes = saveResults.result as { run_id: string; saved: boolean }

    const savedArtifacts = await prisma.artifact.findMany({
      where: { runId: runData.id, isSaved: true },
    })

    if (saveRes?.saved && savedArtifacts.length === artifacts.length) {
      console.log(`  ✅ S10.4 Passed: save_workflow_results menyimpan seluruh hasil secara permanen ke pustaka (isSaved=true).`)
      passed++
    } else {
      console.error(`  ❌ S10.4 Failed:`, { saveResults, savedCount: savedArtifacts.length })
      failed++
    }

    // 1E. Background Job assistant.run_completed
    await handleAssistantRunCompletedJob({
      runId: runData.id,
      threadId: thread.id,
      userId: testUserId,
    })

    const eventMessage = await prisma.chatMessage.findFirst({
      where: { threadId: thread.id, role: 'assistant' },
      orderBy: { createdAt: 'desc' },
    })

    const hasResultsCard = Array.isArray(eventMessage?.parts) && (eventMessage.parts as Array<{ type: string }>).some((p) => p.type === 'results_card')

    if (eventMessage && hasResultsCard) {
      console.log(`  ✅ S10.5 Passed: Job assistant.run_completed mengirim pesan system event dengan ResultsCard ke thread chat.`)
      passed++
    } else {
      console.error(`  ❌ S10.5 Failed: Pesan system event tidak ditemukan di thread.`)
      failed++
    }

    // =========================================================================
    // TEST 2: Skenario S11 (Ekstraksi Tugas Silabus Tanpa Tenggat Karangan)
    // =========================================================================
    console.log(`\nTesting Skenario S11: Ekstraksi tugas silabus tanpa tenggat karangan (Hard Rule)...`)

    // Buat materi silabus dengan 3 tugas: 2 dengan tanggal eksplisit, 1 tanpa tanggal
    const syllabusMaterial = await prisma.material.create({
      data: {
        userId: testUserId,
        title: 'Silabus Kuliah Kecerdasan Buatan',
        originalFilename: 'silabus_ai.md',
        sizeBytes: BigInt(2048),
        status: 'ready',
        mimeType: 'text/markdown',
        storageKey: `test/silabus_ai_${Date.now()}.md`,
        pageCount: 2,
        processedAt: new Date(),
      },
    })

    await prisma.materialChunk.create({
      data: {
        materialId: syllabusMaterial.id,
        userId: testUserId,
        chunkIndex: 0,
        tokenCount: 220,
        pageStart: 1,
        pageEnd: 1,
        content: `
# Silabus & Agenda Kuliah Kecerdasan Buatan Semester Ganjil 2026

## Komponen Penilaian & Tugas
1. Tugas 1: Implementasi Algoritma Pencarian A* (Deadline: 15 November 2026)
   Mahasiswa wajib mengunggah kode Python beserta dokumentasi analisis komputasi.
2. Tugas 2: Model Klasifikasi Naive Bayes (Batas waktu: 2026-12-10)
   Eksperimen menggunakan dataset publik dengan evaluasi akurasi dan confusion matrix.
3. Tugas 3: Makalah Studi Literatur Machine Learning
   Tugas mandiri berupa review jurnal bereputasi internasional terbaru. Dikumpulkan sebelum UAS.
4. Tugas 1: Implementasi Algoritma Pencarian A* (Tenggat: 15 November 2026) - Versi Duplikat
`,
      },
    })

    const extractionResult = await executeExtractTasksFromMaterial(
      { material_id: syllabusMaterial.id },
      ctx
    )

    const tasks = extractionResult.tasks
    const task1 = tasks.find((t) => t.title.toLowerCase().includes('a*') || t.title.toLowerCase().includes('tugas 1'))
    const task2 = tasks.find((t) => t.title.toLowerCase().includes('naive bayes') || t.title.toLowerCase().includes('tugas 2'))
    const task3 = tasks.find((t) => t.title.toLowerCase().includes('makalah') || t.title.toLowerCase().includes('tugas 3'))

    // Aturan Keras S11:
    // Task 1 harus memiliki due_at bulan November 2026
    const task1HasDate = task1?.due_at !== null && task1?.due_at?.includes('2026-11-15')
    // Task 2 harus memiliki due_at 10 Desember 2026
    const task2HasDate = task2?.due_at !== null && task2?.due_at?.includes('2026-12-10')
    // Task 3 TIDAK mencantumkan tanggal spesifik -> WAJIB null (tidak boleh berhalusinasi / mengarang tanggal)
    const task3HasNoDate = task3?.due_at === null
    // Deduplikasi: Tugas 1 versi duplikat tidak boleh muncul ganda
    const isDeduped = tasks.filter((t) => t.title.toLowerCase().includes('a*') || t.title.toLowerCase().includes('tugas 1')).length === 1

    if (task1HasDate && task2HasDate && task3HasNoDate && isDeduped) {
      console.log(`  ✅ S11 Passed: Tugas terekstraksi presisi: Task 1 (15 Nov 2026), Task 2 (10 Des 2026), Task 3 due_at=NULL (tanpa tanggal karangan), serta deduplikasi berhasil.`)
      passed++
    } else {
      console.error(`  ❌ S11 Failed:`, {
        task1: { title: task1?.title, due_at: task1?.due_at },
        task2: { title: task2?.title, due_at: task2?.due_at },
        task3: { title: task3?.title, due_at: task3?.due_at },
        task3HasNoDate,
        isDeduped,
      })
      failed++
    }

    // =========================================================================
    // TEST 3: Skenario S12 (Jadwal Tidak Melewati Batas Harian - Property Test)
    // =========================================================================
    console.log(`\nTesting Skenario S12: Property test jadwal belajar (Batas harian dailyLimitMinutes TIDAK BOLEH terlampaui)...`)

    let propertyTestViolations = 0
    const iterations = 100

    for (let i = 0; i < iterations; i++) {
      // Acak kombinasi input
      const planDays = Math.floor(Math.random() * 14) + 1 // 1..14 hari
      const dailyLimitMinutes = (Math.floor(Math.random() * 8) + 1) * 30 // 30, 60, 90, ... 240 menit
      const sessionDuration = (Math.floor(Math.random() * 6) + 1) * 30 // 30, 60, ... 180 menit
      const preferredTime = (['morning', 'afternoon', 'evening'] as const)[i % 3]

      const planSlots = await executeProposeStudySlots(
        {
          plan_days: planDays,
          daily_limit_minutes: dailyLimitMinutes,
          session_duration_minutes: sessionDuration,
          preferred_time: preferredTime,
        },
        ctx
      )

      // Verifikasi Invariant: untuk setiap hari, total durasi sesi pada hari tersebut <= dailyLimitMinutes
      const dailyTotals = new Map<string, number>()
      for (const slot of planSlots.sessions) {
        const dayKey = slot.start_at.slice(0, 10)
        dailyTotals.set(dayKey, (dailyTotals.get(dayKey) || 0) + slot.duration_minutes)
      }

      for (const [day, totalMinutes] of dailyTotals.entries()) {
        if (totalMinutes > dailyLimitMinutes) {
          propertyTestViolations++
          console.error(`    Invarian terlanggar pada iterasi ${i}: Hari ${day} berdurasi ${totalMinutes} mnt > batas ${dailyLimitMinutes} mnt`)
        }
      }
    }

    if (propertyTestViolations === 0) {
      console.log(`  ✅ S12 Passed: Property test 100 iterasi lulus 100%. Tidak ada alokasi jadwal yang melebihi batas harian (0 pelanggaran).`)
      passed++
    } else {
      console.error(`  ❌ S12 Failed: Terjadi ${propertyTestViolations} pelanggaran batas harian.`)
      failed++
    }

    // =========================================================================
    // TEST 4: Tool Tambahan C4 (save_chat_answer_as_note, export_artifact, dll)
    // =========================================================================
    console.log(`\nTesting Fitur Ekstra C4: Simpan Jawaban Chat ke Catatan Studi & Ekspor Artifact...`)

    // 4A. Simpan Jawaban Asisten ke Catatan Studi (§10.2)
    const noteResult = await executeSaveChatAnswerAsNote(
      {
        title: 'Ringkasan Inti Teori Graph',
        content: '# Teori Graph\nGraf terdiri dari himpunan simpul V dan sisi E. Digunakan untuk pemodelan jaringan.',
      },
      ctx
    )
    const noteRes = noteResult.result as { note_id: string; title: string; is_saved: boolean }
    const dbNote = await prisma.artifact.findUnique({
      where: { id: noteRes.note_id },
      include: { versions: true },
    })

    if (dbNote && dbNote.isSaved && dbNote.versions.length > 0) {
      console.log(`  ✅ C4 Note Passed: Jawaban chat tersimpan sebagai catatan studi di pustaka (Artifact ready & isSaved=true).`)
      passed++
    } else {
      console.error(`  ❌ C4 Note Failed:`, dbNote)
      failed++
    }

    // 4B. Ekspor Artifact ke DOCX
    const exportResult = await executeExportArtifact(
      {
        artifact_id: noteRes.note_id,
        format: 'docx',
      },
      ctx
    )
    const expRes = exportResult.result as { export_id: string; format: string; status: string }
    if (expRes && expRes.format === 'docx') {
      console.log(`  ✅ C4 Export Passed: Ekspor dokumen DOCX berhasil dibuat via tool export_artifact.`)
      passed++
    } else {
      console.error(`  ❌ C4 Export Failed:`, exportResult)
      failed++
    }

    // 4C. Buat Ulang Artifact (regenerate_artifact)
    const regenResult = await executeRegenerateArtifact(
      {
        artifact_id: noteRes.note_id,
        instruction: 'Tambahkan contoh algoritma Dijkstra',
      },
      ctx
    )
    const regenRes = regenResult.result as { child_run_id: string; status: string }
    if (regenRes && regenRes.child_run_id) {
      console.log(`  ✅ C4 Regenerate Passed: regenerate_artifact membuat child run tanpa approval planning.`)
      passed++
    } else {
      console.error(`  ❌ C4 Regenerate Failed:`, regenResult)
      failed++
    }

    // 4D. Resolusi Review Flags (resolve_review_flags)
    const testFlag = await prisma.reviewFlag.create({
      data: {
        userId: testUserId,
        runId: runData.id,
        targetType: 'artifact',
        code: 'missing_citation',
        message: 'Periksa kembali sitasi halaman 3',
        status: 'open',
      },
    })

    const resolveFlagResult = await executeResolveReviewFlags(
      {
        flag_id: testFlag.id,
        action: 'accept',
        note: 'Sitasi telah diverifikasi akurat',
      },
      ctx
    )
    const flagRes = resolveFlagResult.result as { flag_id: string; status: string }
    const updatedFlag = await prisma.reviewFlag.findUnique({ where: { id: testFlag.id } })

    if (flagRes && updatedFlag?.status === 'resolved') {
      console.log(`  ✅ C4 ReviewFlag Passed: resolve_review_flags berhasil menyelesaikan catatan tinjauan kualitas.`)
      passed++
    } else {
      console.error(`  ❌ C4 ReviewFlag Failed:`, { resolveFlagResult, updatedFlag })
      failed++
    }

    // Tunggu antrean async selesai sebelum cleanup
    await new Promise((r) => setTimeout(r, 600))
  } catch (err) {
    console.error(`\n❌ Error fatal saat menjalankan integrasi C4:`, err)
    failed++
  } finally {
    // Cleanup data uji
    await prisma.reviewFlag.deleteMany({ where: { userId: testUserId } })
    await prisma.export.deleteMany({ where: { userId: testUserId } })
    await prisma.studySession.deleteMany({ where: { userId: testUserId } })
    await prisma.studyPlan.deleteMany({ where: { userId: testUserId } })
    await prisma.artifactVersion.deleteMany({ where: { artifact: { userId: testUserId } } })
    await prisma.artifact.deleteMany({ where: { userId: testUserId } })
    await prisma.workflowStepOutput.deleteMany({ where: { step: { run: { userId: testUserId } } } })
    await prisma.workflowStep.deleteMany({ where: { run: { userId: testUserId } } })
    await prisma.workflowEvent.deleteMany({ where: { run: { userId: testUserId } } })
    await prisma.workflowRunMaterial.deleteMany({ where: { run: { userId: testUserId } } })
    await prisma.workflowRun.deleteMany({ where: { userId: testUserId } })
    await prisma.chatMessage.deleteMany({ where: { userId: testUserId } })
    await prisma.chatThread.deleteMany({ where: { userId: testUserId } })
    await prisma.materialChunk.deleteMany({ where: { userId: testUserId } })
    await prisma.material.deleteMany({ where: { userId: testUserId } })
  }

  console.log(`\n======================================================`)
  console.log(`   FASE C4 INTEGRATION TEST RESULTS`)
  console.log(`   Passed: ${passed} | Failed: ${failed}`)
  console.log(`======================================================\n`)

  if (failed > 0) {
    process.exit(1)
  }
}

void runC4IntegrationTests()
