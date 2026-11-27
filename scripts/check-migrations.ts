import fs from 'fs'
import path from 'path'

// Daftar nama objek terlindung (Database Protected Objects)
// Sesuai backend-spec §7.2 dan assistant-spec §12
export const PROTECTED_OBJECTS = {
  indexes: [
    'chunks_embedding_hnsw',
    'chunks_tsv_gin',
    'search_tsv',
    'search_title_trgm',
    'institutions_domains_gin',
    'institutions_name_trgm',
    'materials_user_created',
    'materials_user_course',
    'workflow_runs_user_created',
    'workflow_runs_user_status',
    'artifacts_user_type',
    'tasks_user_due',
    'review_flags_open',
    'notifications_user_unread',
    'quiz_attempts_one_active',
    'workflow_templates_system_name',
    'chat_threads_user_updated',
    'chat_messages_thread_idx',
    'assistant_actions_thread_idx',
    'assistant_actions_pending_idx',
    'assistant_guard_events_user_idx',
  ],
  columns: [
    'tsv', // generated tsvector column on material_chunks & search_index
    'assistant_enabled',
    'assistant_confirm_all',
    'assistant_ui_control',
  ],
  constraints: [
    'quiz_attempts_one_active',
    'chat_threads_status_check',
    'chat_messages_role_check',
    'assistant_actions_status_check',
  ],
  triggers: [
    'set_updated_at',
  ],
  tables: [
    'chat_threads',
    'chat_messages',
    'chat_message_attachments',
    'assistant_actions',
    'assistant_guard_events',
    'user_agent_settings',
  ],
}

export function checkMigrationSql(filePath: string, content: string): string[] {
  const folderName = path.basename(path.dirname(filePath))
  // Migrasi baseline 20261103010000_custom_sql adalah migrasi yang mengonversi kolom dummy Prisma menjadi generated tsvector dan memasang trigger
  if (folderName === '20261103010000_custom_sql') {
    return []
  }

  const violations: string[] = []
  const lines = content.split('\n')

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (line.startsWith('--') || line.length === 0) continue

    const upperLine = line.toUpperCase()

    // 1. Cek DROP INDEX terlindung
    if (upperLine.includes('DROP INDEX')) {
      for (const idx of PROTECTED_OBJECTS.indexes) {
        if (line.toLowerCase().includes(idx.toLowerCase())) {
          violations.push(
            `[${path.basename(path.dirname(filePath))}:${i + 1}] Terdeteksi 'DROP INDEX' pada indeks terlindung: ${idx}`
          )
        }
      }
    }

    // 2. Cek DROP COLUMN terlindung
    if (upperLine.includes('DROP COLUMN')) {
      for (const col of PROTECTED_OBJECTS.columns) {
        if (line.toLowerCase().includes(col.toLowerCase())) {
          violations.push(
            `[${path.basename(path.dirname(filePath))}:${i + 1}] Terdeteksi 'DROP COLUMN' pada kolom terlindung: ${col}`
          )
        }
      }
    }

    // 3. Cek DROP CONSTRAINT terlindung
    if (upperLine.includes('DROP CONSTRAINT')) {
      for (const c of PROTECTED_OBJECTS.constraints) {
        if (line.toLowerCase().includes(c.toLowerCase())) {
          violations.push(
            `[${path.basename(path.dirname(filePath))}:${i + 1}] Terdeteksi 'DROP CONSTRAINT' pada konstrain terlindung: ${c}`
          )
        }
      }
    }

    // 4. Cek DROP TRIGGER atau penghapusan set_updated_at
    if (upperLine.includes('DROP TRIGGER')) {
      for (const trg of PROTECTED_OBJECTS.triggers) {
        if (line.toLowerCase().includes(trg.toLowerCase())) {
          violations.push(
            `[${path.basename(path.dirname(filePath))}:${i + 1}] Terdeteksi 'DROP TRIGGER' pada trigger terlindung: ${trg}`
          )
        }
      }
    }

    // 5. Cek DROP TABLE terlindung
    if (upperLine.includes('DROP TABLE')) {
      for (const tbl of PROTECTED_OBJECTS.tables) {
        if (line.toLowerCase().includes(tbl.toLowerCase())) {
          violations.push(
            `[${path.basename(path.dirname(filePath))}:${i + 1}] Terdeteksi 'DROP TABLE' pada tabel terlindung: ${tbl}`
          )
        }
      }
    }
  }

  return violations
}

export function runMigrationCheck(): { passed: boolean; violations: string[]; count: number } {
  const migrationsDir = path.join(process.cwd(), 'prisma', 'migrations')
  if (!fs.existsSync(migrationsDir)) {
    console.log('[check-migrations] Direktori prisma/migrations tidak ditemukan.')
    return { passed: true, violations: [], count: 0 }
  }

  const entries = fs.readdirSync(migrationsDir, { withFileTypes: true })
  const migrationFolders = entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()

  const allViolations: string[] = []
  let checkedCount = 0

  for (const folder of migrationFolders) {
    const sqlPath = path.join(migrationsDir, folder, 'migration.sql')
    if (fs.existsSync(sqlPath)) {
      checkedCount++
      const content = fs.readFileSync(sqlPath, 'utf-8')
      const violations = checkMigrationSql(sqlPath, content)
      allViolations.push(...violations)
    }
  }

  return {
    passed: allViolations.length === 0,
    violations: allViolations,
    count: checkedCount,
  }
}

if (require.main === module) {
  console.log('=== Menjalankan Audit Kepatuhan Migrasi Database (backend §7.2 / assistant §12) ===')
  const result = runMigrationCheck()

  if (result.passed) {
    console.log(`✅ SUKSES: Memeriksa ${result.count} migrasi SQL. Tidak ditemukan DROP pada objek terlindung.`)
    process.exit(0)
  } else {
    console.error(`❌ GAGAL: Terdeteksi ${result.violations.length} pelanggaran pada migrasi database:`)
    for (const v of result.violations) {
      console.error(`  - ${v}`)
    }
    process.exit(1)
  }
}
