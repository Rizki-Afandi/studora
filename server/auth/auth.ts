import 'server-only'
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { prisma } from '@/server/db/client'

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || process.env.APP_URL || 'http://localhost:3000',
  trustedOrigins: [process.env.APP_URL || 'http://localhost:3000'],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          // Hook setelah user dibuat (satu transaksi): buat profil, preferensi, setting, notifikasi default
          await prisma.$transaction(async (tx) => {
            await tx.profile.create({
              data: {
                userId: user.id,
                fullName: user.name || 'Mahasiswa',
                goals: [],
                language: 'id',
                timezone: 'Asia/Jakarta',
                plan: 'student_free',
                onboardingStep: 1,
              },
            })

            await tx.studyPreference.create({
              data: {
                userId: user.id,
                activeDays: [1, 2, 3, 4, 5],
                sessionMinutes: 60,
                dailyLimitMinutes: 120,
                preferredTime: 'morning',
              },
            })

            await tx.userSetting.create({
              data: {
                userId: user.id,
                requireApproval: true,
                useOnlyMyMaterials: true,
                showAgentLog: true,
                theme: 'light',
                keepHistory: true,
                shareAnonymousUsage: false,
              },
            })

            await tx.notificationPreference.create({
              data: {
                userId: user.id,
                workflowDone: true,
                reviewNeeded: true,
                taskDue: true,
                studyReminder: true,
                emailEnabled: false,
              },
            })
          })
        },
      },
    },
  },
})

export type Session = typeof auth.$Infer.Session

