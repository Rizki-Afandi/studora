import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const dbUrl = process.env.QA_DATABASE_URL || 'postgresql://postgres:password@localhost:5432/ai_lms_qa?schema=public'

export async function setupQaAccounts() {
  const adapter = new PrismaPg({ connectionString: dbUrl })
  const prisma = new PrismaClient({ adapter })

  console.log('Seeding QA accounts into ai_lms_qa ...')

  const accounts = [
    { id: 'usr_qa_a_001', name: 'QA User A', email: 'qa_a@example.test' },
    { id: 'usr_qa_b_002', name: 'QA User B', email: 'qa_b@example.test' },
    { id: 'usr_qa_confirmall', name: 'QA Confirm All', email: 'qa_confirmall@example.test' },
    { id: 'usr_qa_uioff', name: 'QA UI Off', email: 'qa_uioff@example.test' },
    { id: 'usr_qa_assistoff', name: 'QA Assist Off', email: 'qa_assistoff@example.test' },
  ]

  for (const acc of accounts) {
    await prisma.user.upsert({
      where: { email: acc.email },
      update: {},
      create: {
        id: acc.id,
        name: acc.name,
        email: acc.email,
        emailVerified: true,
      },
    })

    await prisma.profile.upsert({
      where: { userId: acc.id },
      update: {},
      create: {
        userId: acc.id,
        fullName: acc.name,
        major: 'Teknik Informatika',
        studyYear: 3,
        timezone: 'Asia/Jakarta',
      },
    })

    await prisma.userSetting.upsert({
      where: { userId: acc.id },
      update: {},
      create: {
        userId: acc.id,
        assistantEnabled: acc.id !== 'usr_qa_assistoff',
        assistantUiControl: acc.id !== 'usr_qa_uioff',
        assistantConfirmAll: acc.id === 'usr_qa_confirmall',
      },
    })

    await prisma.studyPreference.upsert({
      where: { userId: acc.id },
      update: {},
      create: {
        userId: acc.id,
        dailyLimitMinutes: 120,
        activeDays: [1, 2, 3, 4, 5],
        preferredTime: 'evening',
      },
    })
  }

  console.log('✓ Akun QA berhasil disiapkan di basis data QA.')
  await prisma.$disconnect()
}

if (require.main === module) {
  setupQaAccounts().catch(console.error)
}
