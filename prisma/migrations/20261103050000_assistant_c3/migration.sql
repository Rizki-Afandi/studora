-- AlterTable assistant_actions: add rollback_data
ALTER TABLE "assistant_actions"
  ADD COLUMN IF NOT EXISTS "rollback_data" JSONB;

