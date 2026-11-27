import 'server-only'

export const LIMITS = {
  upload: {
    maxBytes: 25 * 1024 * 1024, // 25 MB
    maxFilesPerRequest: 5,
    acceptedMime: [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
      'text/markdown',
    ],
  },
  storageQuotaBytes: 500 * 1024 * 1024, // 500 MB
  document: { maxPages: 400, maxChunks: 2000 },
  run: {
    maxMaterials: 5,
    maxPerDay: 20,
    maxActivePerUser: 2,
    tokenBudget: 400_000,
  },
  quiz: { min: 3, max: 30, default: 5 },
  plan: { minDays: 1, maxDays: 14, default: 3 },
  planner: {
    windows: {
      morning: '08:00',
      afternoon: '13:00',
      evening: '19:00',
    },
    bufferMinutes: 10,
  },
  retention: {
    softDeleteDays: 30,
    exportHours: 24,
    uploadStaleHours: 24,
  },
  assistant: {
    maxMessageLength: 4000,
    maxAttachmentsPerMessage: 3,
    maxHistoryTurns: 20,
    maxThreadsPerUser: 50,
    actionExpirationMinutes: 10,
    dailyBudgetTokens: 200_000,
    rateLimitPerMinute: 30,
  },
} as const

