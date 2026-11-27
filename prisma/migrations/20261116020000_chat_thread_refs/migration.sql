-- Migration: Alias Entitas Per Thread (Fase O6 / OPT-T04)
-- Tabel chat_thread_refs untuk memetakan alias pendek (T1, S2, M3, dll.) ke UUID entitas

CREATE TABLE IF NOT EXISTS "chat_thread_refs" (
  "thread_id" uuid NOT NULL REFERENCES "chat_threads"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "alias" text NOT NULL,
  "entity_type" text NOT NULL CHECK ("entity_type" IN (
    'task', 'study_session', 'study_plan', 'material', 'artifact', 'quiz', 'course',
    'notification', 'workflow_run', 'review_flag', 'key_concept'
  )),
  "entity_id" uuid NOT NULL,
  "last_seen_at" timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY ("thread_id", "alias"),
  UNIQUE ("thread_id", "entity_type", "entity_id")
);

CREATE INDEX IF NOT EXISTS "chat_thread_refs_lookup_idx" 
  ON "chat_thread_refs" ("thread_id", "alias");

CREATE INDEX IF NOT EXISTS "chat_thread_refs_user_idx" 
  ON "chat_thread_refs" ("user_id", "last_seen_at");
