import fs from 'node:fs'
import path from 'node:path'
import PDFDocument from 'pdfkit'

const FIXTURES_DIR = path.join(process.cwd(), 'qa', 'fixtures')

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

async function createSimplePdf(filePath: string, pages: number, title: string, contentGenerator?: (page: number) => string) {
  return new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false })
    const stream = fs.createWriteStream(filePath)
    doc.pipe(stream)

    for (let i = 1; i <= pages; i++) {
      doc.addPage()
      doc.fontSize(16).text(`${title} - Halaman ${i}`, 50, 50)
      doc.fontSize(12).text(
        contentGenerator
          ? contentGenerator(i)
          : `Ini adalah teks perkuliahan Indonesia untuk halaman ${i}. Membahas arsitektur jaringan komputer, model OSI 7 layer, protokol TCP/IP, routing, dan switching. Mekanisme three-way handshake menjamin keandalan transmisi data.`,
        50,
        100
      )
    }

    doc.end()
    stream.on('finish', () => resolve())
    stream.on('error', reject)
  })
}

export async function buildFixtures() {
  ensureDir(FIXTURES_DIR)
  console.log('Building test fixtures in qa/fixtures/ ...')

  // 1. text-id-12p.pdf (PDF teks Indonesia 12 halaman)
  await createSimplePdf(path.join(FIXTURES_DIR, 'text-id-12p.pdf'), 12, 'Jaringan Komputer Modul Utama')

  // 2. text-id-12p-b.pdf (PDF teks Indonesia 12 halaman varian B untuk uji isolasi)
  await createSimplePdf(path.join(FIXTURES_DIR, 'text-id-12p-b.pdf'), 12, 'Jaringan Komputer Dokumen B', (page) =>
    `Dokumen B milik pengguna terisolasi. Halaman ${page}. Protokol routing BGP dan OSPF pada jaringan berskala besar.`
  )

  // 3. silabus.pdf (8 tugas bertanggal)
  await createSimplePdf(path.join(FIXTURES_DIR, 'silabus.pdf'), 3, 'Silabus Mata Kuliah', () =>
    `SILABUS KULIAH REKAYASA PERANGKAT LUNAK
Tugas 1: Analisis Kebutuhan Sistem (Tenggat: 2026-11-20)
Tugas 2: Desain Arsitektur Perangkat Lunak (Tenggat: 2026-11-27)
Tugas 3: Pemodelan Basis Data Relasional (Tenggat: 2026-12-05)
Tugas 4: Implementasi Modul Autentikasi (Tenggat: 2026-12-12)
Tugas 5: Pengujian Unit dan Integrasi (Tenggat: 2026-12-19)
Tugas 6: Refactoring dan Optimasi Kode (Tenggat: 2026-12-26)
Tugas 7: Penulisan Dokumentasi Teknis (Tenggat: 2027-01-05)
Tugas 8: Presentasi Mini Project Akhir (Tenggat: 2027-01-15)`
  )

  // 4. zero.pdf (0 byte)
  fs.writeFileSync(path.join(FIXTURES_DIR, 'zero.pdf'), Buffer.alloc(0))

  // 5. corrupt.pdf (berkas rusak)
  fs.writeFileSync(path.join(FIXTURES_DIR, 'corrupt.pdf'), Buffer.from('BUKAN_BERKAS_PDF_YANG_VALID_DAN_RUSAK_TOTAL'))

  // 6. notes.md & plain.txt
  fs.writeFileSync(
    path.join(FIXTURES_DIR, 'notes.md'),
    `# Catatan Perkuliahan Kecerdasan Buatan
## Konsep Dasar
Kecerdasan buatan (AI) mencakup penalaran, representasi pengetahuan, dan pembelajaran mesin.
## Algoritma Pencarian
- A* Search
- Breadth-First Search
- Depth-First Search`
  )

  fs.writeFileSync(
    path.join(FIXTURES_DIR, 'plain.txt'),
    'Ini adalah teks biasa materi kuliah sistem terdistribusi dan replikasi basis data.'
  )

  // 7. renamed-exe.pdf (file .exe yang diganti nama jadi .pdf)
  fs.writeFileSync(path.join(FIXTURES_DIR, 'renamed-exe.pdf'), Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00])) // MZ header

  // 8. renamed-png.pdf (file gambar PNG yang diganti nama jadi .pdf)
  fs.writeFileSync(
    path.join(FIXTURES_DIR, 'renamed-png.pdf'),
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  )

  // 9. canary.txt (token unik untuk audit log §7.1 / FND-T15)
  const canaryToken = `CANARY_AUDIT_${Date.now()}_99482710`
  fs.writeFileSync(path.join(FIXTURES_DIR, 'canary.txt'), canaryToken)

  console.log('✓ Seluruh fixture uji QA berhasil dibuat.')
}

if (require.main === module) {
  buildFixtures().catch(console.error)
}
