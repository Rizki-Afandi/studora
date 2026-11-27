import 'server-only'
import { z } from 'zod'

const EnvSchema = z.object({
  // --- Aplikasi & Keamanan ---
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  DATABASE_URL: z.string().min(1).default('postgresql://postgres:password@localhost:5432/ai_lms?schema=public'),
  BETTER_AUTH_SECRET: z.string().min(1).default('secret-key-study-partner-ai-lms-super-secure'),
  BETTER_AUTH_URL: z.string().url().default('http://localhost:3000'),
  APP_URL: z.string().url().default('http://localhost:3000'),

  // --- Storage (S3 / MinIO / R2) ---
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default('ai-lms-materials'),
  S3_ACCESS_KEY_ID: z.string().default('minioadmin'),
  S3_SECRET_ACCESS_KEY: z.string().default('minioadmin'),
  S3_FORCE_PATH_STYLE: z.coerce.boolean().default(true),

  // --- AI & LLM Providers (Custom API Key & Base URL Support) ---
  LLM_PROVIDER: z.enum(['anthropic', 'openai', 'custom']).default('custom'),
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  CUSTOM_AI_API_KEY: z.string().optional(),
  CUSTOM_AI_BASE_URL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  AI_BASE_URL: z.string().optional(),

  // Nama model
  LLM_MODEL_REASONING: z.string().default('claude-3-5-sonnet-20241022'),
  LLM_MODEL_FAST: z.string().default('claude-3-5-haiku-20241022'),
  AI_MODEL_REASONING: z.string().default('claude-3-5-sonnet-20241022'),
  AI_MODEL_FAST: z.string().default('claude-3-5-haiku-20241022'),

  // --- Embedding / RAG ---
  EMBEDDING_PROVIDER: z.enum(['openai', 'custom', 'mock']).default('openai'),
  EMBEDDING_API_KEY: z.string().optional(),
  EMBEDDING_BASE_URL: z.string().optional(),
  EMBEDDING_MODEL: z.string().default('text-embedding-3-small'),
  EMBEDDING_DIM: z.coerce.number().default(1536),
  AI_MODEL_EMBEDDING: z.string().default('text-embedding-3-small'),

  // --- Email (Resend / SMTP / Mailpit) ---
  EMAIL_FROM: z.string().default('AI Study Partner <noreply@ai-studypartner.com>'),
  SMTP_URL: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),

  // --- Worker, Limits & Anggaran Penggunaan (§12 & §13.1) ---
  WORKER_CONCURRENCY: z.coerce.number().default(4),
  MAX_UPLOAD_MB: z.coerce.number().default(25),
  USER_STORAGE_QUOTA_MB: z.coerce.number().default(500),
  DAILY_RUN_LIMIT: z.coerce.number().default(20),
  MAX_ACTIVE_RUNS_PER_USER: z.coerce.number().default(2),
  RUN_TOKEN_BUDGET: z.coerce.number().default(400000),
})

export type Env = z.infer<typeof EnvSchema>

function loadEnv(): Env {
  const result = EnvSchema.safeParse(process.env)
  if (!result.success) {
    console.error('Environment validation error:', result.error.format())
    // Fallback in dev to safe defaults
    return EnvSchema.parse({})
  }
  return result.data
}

export const env = loadEnv()
