-- AlterTable materials: add source column with check constraint
ALTER TABLE "materials"
  ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'upload';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'materials_source_check') THEN
    ALTER TABLE "materials" ADD CONSTRAINT "materials_source_check" CHECK (source IN ('upload', 'chat'));
  END IF;
END $$;

-- AlterTable chat_message_attachments: alter message_id to be nullable, add thread_id
ALTER TABLE "chat_message_attachments"
  ALTER COLUMN "message_id" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "thread_id" UUID;

-- AddForeignKey chat_message_attachments -> chat_threads
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chat_message_attachments_thread_id_fkey') THEN
    ALTER TABLE "chat_message_attachments"
      ADD CONSTRAINT "chat_message_attachments_thread_id_fkey"
      FOREIGN KEY ("thread_id") REFERENCES "chat_threads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "chat_message_attachments_thread_id_idx" ON "chat_message_attachments"("thread_id");

