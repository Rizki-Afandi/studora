import 'server-only'
import { prisma } from '@/server/db/client'
import crypto from 'node:crypto'
import { AppError } from '@/server/http/errors'

export async function getFullUserProfile(userId: string) {
  const [user, profile, preferences, settings, notificationPreferences] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.profile.findUnique({
      where: { userId },
      include: { institution: { select: { id: true, name: true } } },
    }),
    prisma.studyPreference.findUnique({
      where: { userId },
      include: { primaryCourse: { select: { id: true, name: true, color: true } } },
    }),
    prisma.userSetting.findUnique({ where: { userId } }),
    prisma.notificationPreference.findUnique({ where: { userId } }),
  ])

  if (!user) {
    throw AppError.notFound('Pengguna tidak ditemukan')
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      email_verified: user.emailVerified,
      created_at: user.createdAt.toISOString(),
    },
    profile: profile
      ? {
          full_name: profile.fullName,
          institution: profile.institution,
          institution_name: profile.institutionName,
          major: profile.major,
          study_year: profile.studyYear,
          goals: profile.goals,
          language: profile.language,
          timezone: profile.timezone,
          plan: profile.plan,
        }
      : null,
    preferences: preferences
      ? {
          active_days: preferences.activeDays,
          session_minutes: preferences.sessionMinutes,
          daily_limit_minutes: preferences.dailyLimitMinutes,
          preferred_time: preferences.preferredTime,
          primary_course: preferences.primaryCourse,
        }
      : null,
    settings: settings
      ? {
          require_approval: settings.requireApproval,
          use_only_my_materials: settings.useOnlyMyMaterials,
          show_agent_log: settings.showAgentLog,
          default_output_note: settings.defaultOutputNote,
          theme: settings.theme,
          keep_history: settings.keepHistory,
          share_anonymous_usage: settings.shareAnonymousUsage,
        }
      : null,
    notification_preferences: notificationPreferences
      ? {
          workflow_done: notificationPreferences.workflowDone,
          review_needed: notificationPreferences.reviewNeeded,
          task_due: notificationPreferences.taskDue,
          study_reminder: notificationPreferences.studyReminder,
          email_enabled: notificationPreferences.emailEnabled,
        }
      : null,
    onboarding: {
      step: profile?.onboardingStep || 1,
      completed: !!profile?.onboardingCompletedAt,
    },
  }
}

export async function updateProfile(
  userId: string,
  data: {
    full_name?: string
    institution_id?: string | null
    institution_name?: string | null
    major?: string | null
    study_year?: number | null
    goals?: string[]
    language?: string
    timezone?: string
  }
) {
  return prisma.profile.upsert({
    where: { userId },
    update: {
      fullName: data.full_name,
      institutionId: data.institution_id,
      institutionName: data.institution_name,
      major: data.major,
      studyYear: data.study_year,
      goals: data.goals,
      language: data.language,
      timezone: data.timezone,
    },
    create: {
      userId,
      fullName: data.full_name || 'Mahasiswa',
      institutionId: data.institution_id,
      institutionName: data.institution_name,
      major: data.major,
      studyYear: data.study_year,
      goals: data.goals || [],
      language: data.language || 'id',
      timezone: data.timezone || 'Asia/Jakarta',
    },
  })
}

export async function updateStudyPreferences(
  userId: string,
  data: {
    active_days?: number[]
    session_minutes?: number
    daily_limit_minutes?: number
    preferred_time?: string
    primary_course_id?: string | null
  }
) {
  if (
    data.session_minutes &&
    data.daily_limit_minutes &&
    data.daily_limit_minutes < data.session_minutes
  ) {
    throw AppError.validation('Batas harian (menit) harus lebih besar atau sama dengan durasi sesi.')
  }

  return prisma.studyPreference.upsert({
    where: { userId },
    update: {
      activeDays: data.active_days,
      sessionMinutes: data.session_minutes,
      dailyLimitMinutes: data.daily_limit_minutes,
      preferredTime: data.preferred_time,
      primaryCourseId: data.primary_course_id,
    },
    create: {
      userId,
      activeDays: data.active_days || [1, 2, 3, 4, 5],
      sessionMinutes: data.session_minutes || 60,
      dailyLimitMinutes: data.daily_limit_minutes || 120,
      preferredTime: data.preferred_time || 'morning',
      primaryCourseId: data.primary_course_id,
    },
  })
}

export async function updateUserSettings(
  userId: string,
  data: {
    require_approval?: boolean
    use_only_my_materials?: boolean
    show_agent_log?: boolean
    default_output_note?: string | null
    theme?: string
    keep_history?: boolean
    share_anonymous_usage?: boolean
    assistant_enabled?: boolean
    assistant_confirm_all?: boolean
    assistant_ui_control?: boolean
  }
) {
  return prisma.userSetting.upsert({
    where: { userId },
    update: {
      requireApproval: data.require_approval,
      useOnlyMyMaterials: data.use_only_my_materials,
      showAgentLog: data.show_agent_log,
      defaultOutputNote: data.default_output_note,
      theme: data.theme,
      keepHistory: data.keep_history,
      shareAnonymousUsage: data.share_anonymous_usage,
      assistantEnabled: data.assistant_enabled,
      assistantConfirmAll: data.assistant_confirm_all,
      assistantUiControl: data.assistant_ui_control,
    },
    create: {
      userId,
      requireApproval: data.require_approval ?? true,
      useOnlyMyMaterials: data.use_only_my_materials ?? true,
      showAgentLog: data.show_agent_log ?? true,
      defaultOutputNote: data.default_output_note,
      theme: data.theme || 'light',
      keepHistory: data.keep_history ?? true,
      shareAnonymousUsage: data.share_anonymous_usage ?? false,
      assistantEnabled: data.assistant_enabled ?? true,
      assistantConfirmAll: data.assistant_confirm_all ?? false,
      assistantUiControl: data.assistant_ui_control ?? false,
    },
  })
}

export async function updateNotificationPreferences(
  userId: string,
  data: {
    workflow_done?: boolean
    review_needed?: boolean
    task_due?: boolean
    study_reminder?: boolean
    email_enabled?: boolean
  }
) {
  return prisma.notificationPreference.upsert({
    where: { userId },
    update: {
      workflowDone: data.workflow_done,
      reviewNeeded: data.review_needed,
      taskDue: data.task_due,
      studyReminder: data.study_reminder,
      emailEnabled: data.email_enabled,
    },
    create: {
      userId,
      workflowDone: data.workflow_done ?? true,
      reviewNeeded: data.review_needed ?? true,
      taskDue: data.task_due ?? true,
      studyReminder: data.study_reminder ?? true,
      emailEnabled: data.email_enabled ?? false,
    },
  })
}

export async function updateOnboardingStep(
  userId: string,
  step: number,
  payload: Record<string, unknown>
) {
  if (step === 1) {
    await updateProfile(userId, {
      full_name: payload.full_name as string,
      institution_id: (payload.institution_id as string) || null,
      institution_name: (payload.institution_name as string) || null,
      major: (payload.major as string) || null,
      study_year: payload.study_year ? Number(payload.study_year) : null,
    })
    return prisma.profile.update({
      where: { userId },
      data: { onboardingStep: 2 },
    })
  }

  if (step === 2) {
    const goals = (payload.goals as string[]) || []
    return prisma.profile.update({
      where: { userId },
      data: {
        goals,
        onboardingStep: 3,
      },
    })
  }

  if (step === 3) {
    await updateStudyPreferences(userId, {
      active_days: payload.active_days as number[],
      daily_limit_minutes: payload.daily_limit_minutes as number,
      session_minutes: payload.session_minutes as number,
      preferred_time: payload.preferred_time as string,
    })
    if (typeof payload.study_reminder === 'boolean') {
      await updateNotificationPreferences(userId, {
        study_reminder: payload.study_reminder,
      })
    }
    return prisma.profile.findUnique({ where: { userId } })
  }

  throw AppError.validation('Langkah onboarding tidak valid')
}

export async function completeOnboarding(userId: string) {
  const profile = await prisma.profile.update({
    where: { userId },
    data: {
      onboardingCompletedAt: new Date(),
    },
  })

  // Buat suggestion idempoten
  await prisma.suggestion.upsert({
    where: {
      userId_dedupeKey: {
        userId,
        dedupeKey: 'upload_materials_after_onboarding',
      },
    },
    update: {},
    create: {
      userId,
      kind: 'upload_materials',
      title: 'Unggah materi kuliah pertama Anda untuk memulai!',
      dedupeKey: 'upload_materials_after_onboarding',
      payload: {},
    },
  })

  return profile
}

export async function getUserUsage(userId: string) {
  const materials = await prisma.material.findMany({
    where: { userId, deletedAt: null },
    select: { sizeBytes: true },
  })
  const usedBytes = materials.reduce((acc, m) => acc + Number(m.sizeBytes), 0)

  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const runsTodayCount = await prisma.workflowRun.count({
    where: {
      userId,
      createdAt: { gte: todayStart },
      deletedAt: null,
    },
  })

  const tokensMonth = await prisma.llmUsage.aggregate({
    where: {
      userId,
      createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
    },
    _sum: {
      inputTokens: true,
      outputTokens: true,
    },
  })

  const totalTokens = (tokensMonth._sum.inputTokens || 0) + (tokensMonth._sum.outputTokens || 0)

  return {
    storage: {
      used_bytes: usedBytes,
      quota_bytes: 500 * 1024 * 1024, // 500 MB
    },
    runs_today: {
      used: runsTodayCount,
      limit: 20,
    },
    llm_tokens_month: totalTokens,
  }
}

export async function generateCalendarFeedToken(userId: string) {
  const rawToken = crypto.randomBytes(24).toString('hex')
  const hash = crypto.createHash('sha256').update(rawToken).digest('hex')

  await prisma.userSetting.update({
    where: { userId },
    data: { calendarFeedTokenHash: hash },
  })

  const baseUrl = process.env.APP_URL || 'http://localhost:3000'
  return {
    url: `${baseUrl}/api/v1/calendar/feed.ics?token=${rawToken}`,
  }
}

export async function revokeCalendarFeedToken(userId: string) {
  await prisma.userSetting.update({
    where: { userId },
    data: { calendarFeedTokenHash: null },
  })
  return { success: true }
}

export async function purgeUserData(userId: string, scope: 'content' | 'account') {
  if (scope === 'content') {
    await prisma.$transaction(async (tx) => {
      await tx.task.deleteMany({ where: { userId } })
      await tx.studyLog.deleteMany({ where: { userId } })
      await tx.studySession.deleteMany({ where: { userId } })
      await tx.studyPlan.deleteMany({ where: { userId } })
      await tx.quizAttempt.deleteMany({ where: { userId } })
      await tx.quiz.deleteMany({ where: { userId } })
      await tx.artifact.deleteMany({ where: { userId } })
      await tx.workflowRun.deleteMany({ where: { userId } })
      await tx.material.deleteMany({ where: { userId } })
      await tx.course.deleteMany({ where: { userId } })
      await tx.notification.deleteMany({ where: { userId } })
      await tx.activityLog.deleteMany({ where: { userId } })
    })
    return { status: 'queued', message: 'Konten dan riwayat berhasil dibersihkan.' }
  }

  // scope === 'account'
  await prisma.user.delete({ where: { id: userId } })
  return { status: 'done', message: 'Akun dan semua data berhasil dihapus permanen.' }
}

