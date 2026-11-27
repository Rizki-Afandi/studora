import fs from 'node:fs'
import path from 'node:path'

interface AuditFinding {
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'INFO'
  rule: string
  file: string
  message: string
}

const findings: AuditFinding[] = []

function checkFile(relPath: string, checker: (content: string, fullPath: string) => void) {
  const fullPath = path.join(process.cwd(), relPath)
  if (!fs.existsSync(fullPath)) {
    findings.push({
      severity: 'CRITICAL',
      rule: 'FILE_EXISTENCE',
      file: relPath,
      message: `Berkas target ${relPath} tidak ditemukan.`,
    })
    return
  }
  const content = fs.readFileSync(fullPath, 'utf-8')
  checker(content, fullPath)
}

console.log('🤖 Menjalankan Audit Kontrak AI & UI Bridge (AFE-T07 / §8)...')

// 1. Audit Entities data-ai-entity & data-ai-id
checkFile('app/tugas/page.tsx', (content) => {
  if (!content.includes('data-ai-entity="task"')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.1',
      file: 'app/tugas/page.tsx',
      message: 'Item tugas wajib memiliki data-ai-entity="task".',
    })
  }
  if (!content.includes('data-ai-id=')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.1',
      file: 'app/tugas/page.tsx',
      message: 'Item tugas wajib memiliki data-ai-id={task.id}.',
    })
  }
})

checkFile('app/pustaka/page.tsx', (content) => {
  if (!content.includes('data-ai-entity="material"')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.1',
      file: 'app/pustaka/page.tsx',
      message: 'Baris materi wajib memiliki data-ai-entity="material".',
    })
  }
})

checkFile('app/perencana/page.tsx', (content) => {
  if (!content.includes('data-ai-entity="study_plan"') && !content.includes('data-ai-entity="study_session"')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.1',
      file: 'app/perencana/page.tsx',
      message: 'Perencana wajib memiliki data-ai-entity untuk sesi belajar.',
    })
  }
})

checkFile('app/agen/page.tsx', (content) => {
  if (!content.includes('data-ai-entity="agent"')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.1',
      file: 'app/agen/page.tsx',
      message: 'Kartu agen wajib memiliki data-ai-entity="agent".',
    })
  }
})

checkFile('app/riwayat/page.tsx', (content) => {
  if (!content.includes('data-ai-entity="workflow_run"')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.1',
      file: 'app/riwayat/page.tsx',
      message: 'Item riwayat wajib memiliki data-ai-entity="workflow_run".',
    })
  }
})

checkFile('app/notifikasi/page.tsx', (content) => {
  if (!content.includes('data-ai-entity="notification"')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.1',
      file: 'app/notifikasi/page.tsx',
      message: 'Item notifikasi wajib memiliki data-ai-entity="notification".',
    })
  }
})

checkFile('app/profil/page.tsx', (content) => {
  if (!content.includes('data-ai-entity="profile"')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.1',
      file: 'app/profil/page.tsx',
      message: 'Halaman profil wajib memiliki data-ai-entity="profile".',
    })
  }
  if (!content.includes('data-ai-field="profile.full_name"')) {
    findings.push({
      severity: 'MEDIUM',
      rule: 'AFE-T07.2',
      file: 'app/profil/page.tsx',
      message: 'Form profil wajib memiliki data-ai-field.',
    })
  }
})

// 2. Audit Kontrol Terlindung (data-ai-risk="protected")
checkFile('app/pengaturan/page.tsx', (content) => {
  if (!content.includes('data-ai-risk="protected"')) {
    findings.push({
      severity: 'CRITICAL',
      rule: 'AFE-T07.3',
      file: 'app/pengaturan/page.tsx',
      message: 'Pengaturan wajib menandai kontrol terlindung dengan data-ai-risk="protected".',
    })
  }
  const protectedCount = (content.match(/data-ai-risk="protected"/g) || []).length
  if (protectedCount < 5) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.3',
      file: 'app/pengaturan/page.tsx',
      message: `Jumlah kontrol terlindung (${protectedCount}) kurang dari ekspektasi minimal (5).`,
    })
  }
})

checkFile('src/ui/layout/AppShell.tsx', (content) => {
  if (!content.includes('data-ai-risk="protected"')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.3',
      file: 'src/ui/layout/AppShell.tsx',
      message: 'Tombol keluar pada navigasi wajib bertanda data-ai-risk="protected".',
    })
  }
})

// 3. Audit Tindakan Destruktif (data-ai-risk="destructive")
const destructiveFiles = [
  'app/tugas/page.tsx',
  'app/pustaka/page.tsx',
  'app/pustaka/[id]/page.tsx',
  'app/riwayat/page.tsx',
  'app/pengaturan/page.tsx',
  'app/ruang-kerja/berjalan/[runId]/page.tsx',
  'app/ruang-kerja/rencana/[runId]/page.tsx',
  'src/ui/domain/PlanStepper.tsx',
]

for (const f of destructiveFiles) {
  checkFile(f, (content) => {
    if (!content.includes('data-ai-risk="destructive"')) {
      findings.push({
        severity: 'HIGH',
        rule: 'AFE-T07.4',
        file: f,
        message: `Berkas ${f} memiliki aksi hapus/batal namun belum memiliki data-ai-risk="destructive".`,
      })
    }
  })
}

// 4. Audit Asisten Panel Snapshot Isolation (data-ai-hide)
checkFile('components/assistant/AssistantPanel.tsx', (content) => {
  if (!content.includes('data-ai-hide="true"')) {
    findings.push({
      severity: 'CRITICAL',
      rule: 'AFE-T07.5',
      file: 'components/assistant/AssistantPanel.tsx',
      message: 'Panel asisten wajib memiliki data-ai-hide="true" agar tidak masuk snapshot DOM AI.',
    })
  }
  if (!content.includes('role="dialog"') || !content.includes('aria-modal="true"')) {
    findings.push({
      severity: 'HIGH',
      rule: 'AFE-T07.6',
      file: 'components/assistant/AssistantPanel.tsx',
      message: 'Panel asisten dialog wajib memiliki role="dialog" dan aria-modal="true".',
    })
  }
})

// 5. Laporan Hasil Audit
console.log('\n--- HASIL AUDIT KONTRAK AI (AFE-T07) ---')
if (findings.length === 0) {
  console.log('✅ Semua pemeriksaan Kontrak AI & UI Bridge LULUS dengan sempurna (0 pelanggaran)!')
  process.exit(0)
} else {
  console.error(`Ditemukan ${findings.length} temuan:`)
  for (const f of findings) {
    console.error(`  [${f.severity}] ${f.rule} di ${f.file}: ${f.message}`)
  }
  process.exit(1)
}
