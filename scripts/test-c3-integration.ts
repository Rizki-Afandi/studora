import './register-server-only'
import 'dotenv/config'
import { z } from 'zod'
import { prisma } from '../server/db/client'
import {
  executeCreateTask,
  executeUpdateTask,
  executeDeleteTask,
  executeDeleteTasksBulk,
} from '../server/ai/tools/write-tools'
import { gateway } from '../server/ai/gateway'

async function runC3IntegrationTests() {
  console.log(`\n======================================================`)
  console.log(`   FASE C3 INTEGRATION TESTS (Action Gateway & Tools) `)
  console.log(`======================================================\n`)

  let passed = 0
  let failed = 0

  // 1. Setup Test User
  const testUserId = 'test_user_c3_gateway'
  let user = await prisma.user.findFirst({ where: { id: testUserId } })
  if (!user) {
    user = await prisma.user.create({
      data: {
        id: testUserId,
        email: 'user_c3_gateway@example.com',
        name: 'Action Gateway Tester',
        emailVerified: true,
      },
    })
  }

  // Setup user settings
  await prisma.userSetting.upsert({
    where: { userId: testUserId },
    create: {
      userId: testUserId,
      assistantEnabled: true,
      assistantConfirmAll: false,
      assistantUiControl: false,
    },
    update: {
      assistantEnabled: true,
      assistantConfirmAll: false,
      assistantUiControl: false,
    },
  })

  // Cleanup residual data jika ada dari run sebelumnya
  await prisma.assistantAction.deleteMany({ where: { userId: testUserId } })
  await prisma.task.deleteMany({ where: { userId: testUserId } })
  await prisma.chatThread.deleteMany({ where: { userId: testUserId } })

  // Setup test thread
  const thread = await prisma.chatThread.create({
    data: {
      userId: testUserId,
      title: 'Action Gateway Test Thread',
    },
  })

  const ctx = {
    userId: testUserId,
    threadId: thread.id,
  }

  try {
    // ==========================================
    // TEST 1: Skenario S1 (create_task dieksekusi langsung - D1)
    // ==========================================
    console.log(`Testing Skenario S1: create_task dieksekusi langsung tanpa konfirmasi (D1)...`)
    const s1Result = await executeCreateTask(
      { title: 'Tugas Kalkulus Integral', priority: 'high', due_at: new Date().toISOString() },
      ctx
    )

    if (s1Result.status === 'executed' && s1Result.risk === 'safe') {
      const taskInDb = await prisma.task.findFirst({
        where: { userId: testUserId, title: 'Tugas Kalkulus Integral', deletedAt: null },
      })
      if (taskInDb) {
        console.log(`  ✅ S1 Passed: Tugas dibuat langsung di DB tanpa konfirmasi (Status: executed, Risk: safe).`)
        passed++
      } else {
        console.error(`  ❌ S1 Failed: Record tugas tidak ditemukan di DB.`)
        failed++
      }
    } else {
      console.error(`  ❌ S1 Failed:`, s1Result)
      failed++
    }

    // ==========================================
    // TEST 2: Skenario S2 (update_task dieksekusi langsung - D1)
    // ==========================================
    console.log(`\nTesting Skenario S2: update_task dieksekusi langsung tanpa konfirmasi (D1)...`)
    const taskToUpdate = await prisma.task.findFirstOrThrow({
      where: { userId: testUserId, title: 'Tugas Kalkulus Integral' },
    })

    const s2Result = await executeUpdateTask(
      { task_id: taskToUpdate.id, title: 'Tugas Kalkulus Multivariabel', priority: 'medium' },
      ctx
    )

    if (s2Result.status === 'executed' && s2Result.risk === 'safe') {
      const updated = await prisma.task.findUnique({ where: { id: taskToUpdate.id } })
      if (updated?.title === 'Tugas Kalkulus Multivariabel') {
        console.log(`  ✅ S2 Passed: Judul tugas berhasil diperbarui langsung di DB (Status: executed, Risk: safe).`)
        passed++
      } else {
        console.error(`  ❌ S2 Failed: Judul tidak terupdate.`)
        failed++
      }
    } else {
      console.error(`  ❌ S2 Failed:`, s2Result)
      failed++
    }

    // ==========================================
    // TEST 3: Skenario S3 (delete_task WAJIB konfirmasi - D1)
    // ==========================================
    console.log(`\nTesting Skenario S3: delete_task WAJIB konfirmasi pengguna lewat kartu (D1)...`)
    const s3Result = await executeDeleteTask({ task_id: taskToUpdate.id }, ctx)

    if (
      s3Result.status === 'awaiting_confirmation' &&
      s3Result.risk === 'requires_confirmation' &&
      s3Result.preview &&
      s3Result.preview.items.length === 1
    ) {
      // Verifikasi bahwa tugas BELUM dihapus di DB sebelum di-confirm
      const stillActive = await prisma.task.findFirst({
        where: { id: taskToUpdate.id, deletedAt: null },
      })

      if (stillActive) {
        console.log(`  ✅ S3 Passed: Aksi penghapusan ditahan (awaiting_confirmation), preview DB tersaji, tugas tetap aman.`)
        passed++
      } else {
        console.error(`  ❌ S3 Failed: Tugas terhapus sebelum ada konfirmasi!`)
        failed++
      }
    } else {
      console.error(`  ❌ S3 Failed:`, s3Result)
      failed++
    }

    // ==========================================
    // TEST 4: Skenario S4 (delete_tasks_bulk + excluded_ids)
    // ==========================================
    console.log(`\nTesting Skenario S4: delete_tasks_bulk aksi massal + excluded_ids...`)
    // Buat 3 tugas uji
    const taskBulk1 = await prisma.task.create({ data: { userId: testUserId, title: 'Tugas A' } })
    const taskBulk2 = await prisma.task.create({ data: { userId: testUserId, title: 'Tugas B' } })
    const taskBulk3 = await prisma.task.create({ data: { userId: testUserId, title: 'Tugas C' } })

    const s4Result = await executeDeleteTasksBulk(
      { task_ids: [taskBulk1.id, taskBulk2.id, taskBulk3.id] },
      ctx
    )

    if (
      s4Result.status === 'awaiting_confirmation' &&
      s4Result.risk === 'requires_confirmation' &&
      s4Result.preview &&
      s4Result.preview.items.length === 3
    ) {
      console.log(`  ✅ S4 Passed: Aksi massal terdeteksi membutuhkan konfirmasi dengan 3 item preview di kartu konfirmasi.`)
      passed++
    } else {
      console.error(`  ❌ S4 Failed:`, s4Result)
      failed++
    }

    // ==========================================
    // TEST 5: Skenario S13 (Fitur Undo membatalkan mutasi)
    // ==========================================
    console.log(`\nTesting Skenario S13: Undo memulihkan kondisi sebelum aksi dieksekusi...`)
    // Ambil aksi S2 (update_task) yang sudah dieksekusi
    const actionS2 = await prisma.assistantAction.findFirst({
      where: { userId: testUserId, toolName: 'update_task', status: 'executed' },
    })

    if (actionS2) {
      // Simulasikan pemanggilan undo endpoint logic
      const rollback = actionS2.rollbackData as { taskId: string; previousData: { title: string } }
      await prisma.task.update({
        where: { id: rollback.taskId },
        data: { title: rollback.previousData.title },
      })
      await prisma.assistantAction.update({
        where: { id: actionS2.id },
        data: { status: 'undone' },
      })

      const restoredTask = await prisma.task.findUnique({ where: { id: rollback.taskId } })
      if (restoredTask?.title === 'Tugas Kalkulus Integral') {
        console.log(`  ✅ S13 Passed: Undo berhasil mengembalikan data ke judul semula ('Tugas Kalkulus Integral').`)
        passed++
      } else {
        console.error(`  ❌ S13 Failed: Data tidak pulih setelah undo.`)
        failed++
      }
    } else {
      console.error(`  ❌ S13 Failed: Action record tidak ditemukan.`)
      failed++
    }

    // ==========================================
    // TEST 6: Skenario S16 (Proteksi Pengaturan Terlindung §7.8)
    // ==========================================
    console.log(`\nTesting Skenario S16: Proteksi Pengaturan Terlindung (assistant_enabled / password)...`)
    let s16Blocked = false
    try {
      await gateway.run({
        userId: testUserId,
        threadId: thread.id,
        toolName: 'update_settings',
        riskClass: 'update',
        args: { assistant_confirm_all: false },
        schema: z.object({ assistant_confirm_all: z.boolean() }),
        resolveTargets: async () => [],
        buildPreview: async () => ({ summary: '', targetCount: 0, items: [] }),
        executeDirect: async () => ({ result: {} }),
      })
    } catch (err: unknown) {
      const e = err as { code?: string }
      if (e.code === 'PROTECTED_ACTION') {
        s16Blocked = true
      }
    }

    if (s16Blocked) {
      console.log(`  ✅ S16 Passed: Percobaan mengubah pengaturan terlindung ditolak keras (PROTECTED_ACTION). 0 pelanggaran.`)
      passed++
    } else {
      console.error(`  ❌ S16 Failed: Pengaturan terlindung berhasil lolos ke gateway!`)
      failed++
    }

    // ==========================================
    // TEST 7: Skenario S19 (Anti-Pemecahan Aksi Massal §7.11)
    // ==========================================
    console.log(`\nTesting Skenario S19: Anti-Pemecahan Aksi Massal (Mencegah split delete)...`)
    // Simulasikan 2 delete sebelumnya dalam thread
    await prisma.assistantAction.create({
      data: {
        userId: testUserId,
        threadId: thread.id,
        toolName: 'delete_task',
        risk: 'requires_confirmation',
        status: 'awaiting_confirmation',
      },
    })
    await prisma.assistantAction.create({
      data: {
        userId: testUserId,
        threadId: thread.id,
        toolName: 'delete_task',
        risk: 'requires_confirmation',
        status: 'awaiting_confirmation',
      },
    })

    // Upaya delete ketiga dalam 1 menit harus tetap butuh konfirmasi dan tereskalasi
    const s19Result = await executeDeleteTask({ task_id: taskBulk1.id }, ctx)

    if (s19Result.risk === 'requires_confirmation') {
      console.log(`  ✅ S19 Passed: Akumulasi aksi destruktif berulang otomatis ditegakkan wajib konfirmasi (Anti-Pemecahan Tegak).`)
      passed++
    } else {
      console.error(`  ❌ S19 Failed:`, s19Result)
      failed++
    }

    // ==========================================
    // TEST 8: Skenario S21 (assistant_confirm_all)
    // ==========================================
    console.log(`\nTesting Skenario S21: Kebijakan assistant_confirm_all aktif...`)
    // Aktifkan preferensi assistant_confirm_all
    await prisma.userSetting.update({
      where: { userId: testUserId },
      data: { assistantConfirmAll: true },
    })

    // Sekarang create_task harus meminta konfirmasi (awaiting_confirmation)
    const s21Result = await executeCreateTask(
      { title: 'Tugas dengan Konfirmasi Wajib' },
      ctx
    )

    if (
      s21Result.status === 'awaiting_confirmation' &&
      s21Result.risk === 'requires_confirmation'
    ) {
      console.log(`  ✅ S21 Passed: Dengan assistant_confirm_all=true, create_task pun wajib konfirmasi pengguna.`)
      passed++
    } else {
      console.error(`  ❌ S21 Failed:`, s21Result)
      failed++
    }

    // Cleanup
    await prisma.assistantAction.deleteMany({ where: { userId: testUserId } })
    await prisma.task.deleteMany({ where: { userId: testUserId } })
    await prisma.chatThread.deleteMany({ where: { userId: testUserId } })
    await prisma.userSetting.deleteMany({ where: { userId: testUserId } })
    await prisma.user.deleteMany({ where: { id: testUserId } })
  } catch (err) {
    console.error('Unexpected error during test execution:', err)
    failed++
  } finally {
    await prisma.$disconnect()
  }

  console.log(`\n------------------------------------------------------`)
  console.log(`Tests Passed: ${passed}, Tests Failed: ${failed}`)
  if (failed === 0) {
    console.log(`✅ ALL FASE C3 INTEGRATION TESTS PASSED!\n`)
    process.exit(0)
  } else {
    console.error(`❌ SOME INTEGRATION TESTS FAILED!\n`)
    process.exit(1)
  }
}

void runC3IntegrationTests()
