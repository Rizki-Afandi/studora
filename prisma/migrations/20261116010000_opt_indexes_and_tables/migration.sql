-- Migration: Optimasi Basis Data & Hot Queries (Fase O4 / OPT-D01 s.d. OPT-D16)

-- 1. Tabel derivatif materi (OPT-L18)
CREATE TABLE IF NOT EXISTS "material_derivatives" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "material_id" uuid NOT NULL REFERENCES "materials"("id") ON DELETE CASCADE,
  "kind" text NOT NULL CHECK (kind IN ('outline', 'section_summaries', 'concept_candidates')),
  "prompt_version" text NOT NULL,
  "source_checksum" text NOT NULL,
  "content" jsonb NOT NULL,
  "tokens_used" integer,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("material_id", "kind", "prompt_version")
);

-- 2. Versi data pengguna untuk cache in-memory (OPT-D02)
CREATE TABLE IF NOT EXISTS "user_versions" (
  "user_id" text PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
  "v" bigint NOT NULL DEFAULT 0,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

-- 3. Penggunaan harian & penghitung token atomik (OPT-D04)
CREATE TABLE IF NOT EXISTS "usage_daily" (
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "day" date NOT NULL,
  "tokens" bigint NOT NULL DEFAULT 0,
  "runs" integer NOT NULL DEFAULT 0,
  "messages" integer NOT NULL DEFAULT 0,
  PRIMARY KEY ("user_id", "day")
);

-- 4. Kolom akumulator token alur kerja (OPT-D04)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'workflow_runs' AND column_name = 'tokens_used'
  ) THEN
    ALTER TABLE "workflow_runs" ADD COLUMN "tokens_used" bigint NOT NULL DEFAULT 0;
  END IF;
END $$;

-- 5. Indeks parsial hot paths (OPT-D06)
CREATE INDEX IF NOT EXISTS "tasks_user_status_due_idx" 
  ON "tasks" ("user_id", "status", "due_at") INCLUDE ("priority") 
  WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "tasks_user_study_plan_idx" 
  ON "tasks" ("user_id") 
  WHERE "source" = 'study_plan' AND "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "tasks_user_due_all_idx" 
  ON "tasks" ("user_id", "due_at") 
  WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "study_sessions_user_start_idx" 
  ON "study_sessions" ("user_id", "start_at") INCLUDE ("status", "duration_minutes");

CREATE INDEX IF NOT EXISTS "notifications_user_type_unread_idx" 
  ON "notifications" ("user_id", "type") 
  WHERE "read_at" IS NULL;

CREATE INDEX IF NOT EXISTS "materials_user_course_size_idx" 
  ON "materials" ("user_id", "course_id") INCLUDE ("size_bytes") 
  WHERE "deleted_at" IS NULL;

CREATE INDEX IF NOT EXISTS "material_chunks_material_id_idx" 
  ON "material_chunks" ("material_id");

CREATE INDEX IF NOT EXISTS "material_chunks_user_chunk_idx" 
  ON "material_chunks" ("user_id", "chunk_index");

CREATE INDEX IF NOT EXISTS "search_index_user_id_updated_idx" 
  ON "search_index" ("user_id", "updated_at" DESC);

CREATE INDEX IF NOT EXISTS "chat_threads_user_updated_all_idx" 
  ON "chat_threads" ("user_id", "updated_at" DESC);

CREATE INDEX IF NOT EXISTS "llm_usage_user_tokens_idx" 
  ON "llm_usage" ("user_id") INCLUDE ("input_tokens", "output_tokens");
