import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import 'dotenv/config'

const connectionString = process.env.DATABASE_URL
const pool = new Pool({ connectionString })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  console.log('Seeding initial data...')

  // 1. Agen (katalog statis)
  const agents = [
    {
      id: 'research',
      name: 'Agen Riset',
      description: 'Membaca berkas Anda dan menemukan bagian utama.',
      accepts: 'Berkas yang Anda unggah',
      handsOver: 'Bagian kunci ke Agen Analisis',
      canAccess: 'Hanya materi yang Anda pilih',
      beforeRun: 'Anda menyetujui rencana terlebih dahulu',
      isRequired: false,
      sortOrder: 1,
    },
    {
      id: 'analysis',
      name: 'Agen Analisis',
      description: 'Menemukan konsep kunci dan keterkaitannya satu sama lain.',
      accepts: 'Bagian kunci dari Agen Riset',
      handsOver: 'Daftar konsep ke agen penulis, kuis, dan perencana',
      canAccess: 'Hanya materi yang Anda pilih',
      beforeRun: 'Anda menyetujui rencana terlebih dahulu',
      isRequired: false,
      sortOrder: 2,
    },
    {
      id: 'study_assistant',
      name: 'Agen Asisten Belajar',
      description: 'Menulis ringkasan dan catatan belajar singkat.',
      accepts: 'Daftar konsep dari Agen Analisis',
      handsOver: 'Ringkasan dan catatan ke Agen Tinjauan Kualitas',
      canAccess: 'Hanya materi yang Anda pilih',
      beforeRun: 'Anda menyetujui rencana terlebih dahulu',
      isRequired: false,
      sortOrder: 3,
    },
    {
      id: 'quiz_maker',
      name: 'Agen Pembuat Kuis',
      description: 'Menulis soal latihan beserta kunci jawaban.',
      accepts: 'Daftar konsep dari Agen Analisis',
      handsOver: 'Soal dan kunci jawaban ke Agen Tinjauan Kualitas',
      canAccess: 'Hanya materi yang Anda pilih',
      beforeRun: 'Anda menyetujui rencana terlebih dahulu',
      isRequired: false,
      sortOrder: 4,
    },
    {
      id: 'planner',
      name: 'Agen Perencana',
      description: 'Menyusun jadwal revisi sesuai waktu Anda.',
      accepts: 'Konsep, kuis, dan preferensi waktu belajar Anda',
      handsOver: 'Jadwal revisi ke Agen Tinjauan Kualitas',
      canAccess: 'Materi pilihan dan jadwal belajar Anda',
      beforeRun: 'Anda menyetujui rencana terlebih dahulu',
      isRequired: false,
      sortOrder: 5,
    },
    {
      id: 'quality_review',
      name: 'Agen Tinjauan Kualitas',
      description: 'Memeriksa hasil terhadap sumber Anda dan menandai kekurangan.',
      accepts: 'Semua hasil dari agen lain',
      handsOver: 'Daftar item yang perlu Anda tinjau',
      canAccess: 'Materi pilihan dan hasil alur kerja ini',
      beforeRun: 'Selalu berjalan; tidak bisa dinonaktifkan',
      isRequired: true,
      sortOrder: 6,
    },
  ]

  for (const agent of agents) {
    await prisma.agent.upsert({
      where: { id: agent.id },
      update: agent,
      create: agent,
    })
  }
  console.log(`✓ Seeded ${agents.length} agents`)

  // 2. Template sistem
  const templates = [
    {
      name: 'Ringkasan materi',
      description: 'Ringkasan + konsep kunci',
      goalText: 'Ringkas materi yang saya pilih dan tandai konsep pentingnya.',
      outputTypes: ['summary', 'key_concepts'],
    },
    {
      name: 'Persiapan ujian',
      description: 'Ringkasan, kuis, dan rencana revisi',
      goalText: 'Siapkan saya untuk ujian: ringkasan, kuis latihan, dan rencana revisi 3 hari.',
      outputTypes: ['summary', 'practice_quiz', 'study_plan'],
    },
    {
      name: 'Kuis latihan cepat',
      description: 'Hanya kuis',
      goalText: 'Buat kuis latihan dari materi yang saya pilih.',
      outputTypes: ['practice_quiz'],
    },
    {
      name: 'Catatan belajar',
      description: 'Catatan terstruktur + konsep kunci',
      goalText: 'Buat catatan belajar terstruktur dari materi yang saya pilih.',
      outputTypes: ['study_notes', 'key_concepts'],
    },
  ]

  for (const t of templates) {
    const existing = await prisma.workflowTemplate.findFirst({
      where: { name: t.name, userId: null },
    })
    if (!existing) {
      await prisma.workflowTemplate.create({
        data: {
          name: t.name,
          description: t.description,
          goalText: t.goalText,
          outputTypes: t.outputTypes,
          userId: null,
        },
      })
    }
  }
  console.log(`✓ Seeded ${templates.length} system workflow templates`)

  // 3. Institusi contoh
  await prisma.institution.upsert({
    where: { slug: 'universitas-contoh' },
    update: {},
    create: {
      name: 'Universitas Contoh',
      slug: 'universitas-contoh',
      emailDomains: ['university.ac.id', 'mhs.university.ac.id'],
    },
  })
  console.log('✓ Seeded example institution')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })

