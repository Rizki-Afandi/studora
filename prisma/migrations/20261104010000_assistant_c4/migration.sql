-- AlterTable workflow_runs: add origin and thread_id
ALTER TABLE "workflow_runs"
  ADD COLUMN IF NOT EXISTS "origin" text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS "thread_id" uuid REFERENCES "chat_threads"("id") ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'workflow_runs_origin_check'
  ) THEN
    ALTER TABLE "workflow_runs"
      ADD CONSTRAINT "workflow_runs_origin_check"
      CHECK (origin IN ('manual', 'assistant'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "workflow_runs_thread_idx" ON "workflow_runs" ("thread_id") WHERE "thread_id" IS NOT NULL;

