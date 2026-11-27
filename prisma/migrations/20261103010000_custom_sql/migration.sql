-- ========================================================
-- 0002_custom_sql: Custom PostgreSQL Objects per backend-spec.md §7.2c
-- ========================================================

-- 1. Function and Triggers for set_updated_at()
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'updated_at'
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at ON %I;', tbl);
    EXECUTE format('CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at();', tbl);
  END LOOP;
END;
$$;

-- 2. Generated tsvector Columns
ALTER TABLE "material_chunks" DROP COLUMN IF EXISTS "tsv";
ALTER TABLE "material_chunks" ADD COLUMN "tsv" tsvector GENERATED ALWAYS AS (to_tsvector('indonesian', content)) STORED;

ALTER TABLE "search_index" DROP COLUMN IF EXISTS "tsv";
ALTER TABLE "search_index" ADD COLUMN "tsv" tsvector GENERATED ALWAYS AS (
  setweight(to_tsvector('indonesian', title), 'A') ||
  setweight(to_tsvector('indonesian', body), 'B')
) STORED;

-- 3. Specialized Indexes (HNSW, GIN, Trigram)
CREATE INDEX IF NOT EXISTS chunks_embedding_hnsw ON "material_chunks" USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS chunks_tsv_gin ON "material_chunks" USING gin (tsv);
CREATE INDEX IF NOT EXISTS search_tsv ON "search_index" USING gin (tsv);
CREATE INDEX IF NOT EXISTS search_title_trgm ON "search_index" USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS institutions_domains_gin ON "institutions" USING gin (email_domains);
CREATE INDEX IF NOT EXISTS institutions_name_trgm ON "institutions" USING gin (name gin_trgm_ops);

-- 4. Partial Indexes
CREATE INDEX IF NOT EXISTS materials_user_created ON "materials" (user_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS materials_user_course ON "materials" (user_id, course_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS workflow_runs_user_created ON "workflow_runs" (user_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS workflow_runs_user_status ON "workflow_runs" (user_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS artifacts_user_type ON "artifacts" (user_id, type, created_at DESC) WHERE deleted_at IS NULL AND is_saved;
CREATE INDEX IF NOT EXISTS tasks_user_due ON "tasks" (user_id, due_at) WHERE deleted_at IS NULL AND status <> 'done';
CREATE INDEX IF NOT EXISTS review_flags_open ON "review_flags" (user_id, run_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS notifications_user_unread ON "notifications" (user_id, created_at DESC) WHERE read_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS quiz_attempts_one_active ON "quiz_attempts" (quiz_id, user_id) WHERE status = 'in_progress';
CREATE UNIQUE INDEX IF NOT EXISTS workflow_templates_system_name ON "workflow_templates" (name) WHERE user_id IS NULL;

-- 5. CHECK Constraints (using DO block to safely add if not exists)
DO $$
BEGIN
  -- profiles
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_study_year_check') THEN
    ALTER TABLE "profiles" ADD CONSTRAINT "profiles_study_year_check" CHECK (study_year BETWEEN 1 AND 10);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_language_check') THEN
    ALTER TABLE "profiles" ADD CONSTRAINT "profiles_language_check" CHECK (language IN ('id','en'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_onboarding_step_check') THEN
    ALTER TABLE "profiles" ADD CONSTRAINT "profiles_onboarding_step_check" CHECK (onboarding_step BETWEEN 1 AND 3);
  END IF;

  -- courses
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'courses_color_check') THEN
    ALTER TABLE "courses" ADD CONSTRAINT "courses_color_check" CHECK (color IN ('blue','purple','green','amber','red','gray'));
  END IF;

  -- study_preferences
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_preferences_session_minutes_check') THEN
    ALTER TABLE "study_preferences" ADD CONSTRAINT "study_preferences_session_minutes_check" CHECK (session_minutes BETWEEN 15 AND 240);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_preferences_daily_limit_minutes_check') THEN
    ALTER TABLE "study_preferences" ADD CONSTRAINT "study_preferences_daily_limit_minutes_check" CHECK (daily_limit_minutes BETWEEN 15 AND 720);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_preferences_preferred_time_check') THEN
    ALTER TABLE "study_preferences" ADD CONSTRAINT "study_preferences_preferred_time_check" CHECK (preferred_time IN ('morning','afternoon','evening'));
  END IF;

  -- user_settings
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_settings_theme_check') THEN
    ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_theme_check" CHECK (theme IN ('light','dark','system'));
  END IF;

  -- materials
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'materials_size_bytes_check') THEN
    ALTER TABLE "materials" ADD CONSTRAINT "materials_size_bytes_check" CHECK (size_bytes > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'materials_status_check') THEN
    ALTER TABLE "materials" ADD CONSTRAINT "materials_status_check" CHECK (status IN ('uploading','queued','processing','ready','failed'));
  END IF;

  -- workflow_runs
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflow_runs_kind_check') THEN
    ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_kind_check" CHECK (kind IN ('standard','regenerate'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflow_runs_status_check') THEN
    ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_status_check" CHECK (status IN ('planning','awaiting_plan_approval','queued','running','paused','awaiting_review','completed','failed','cancelled'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflow_runs_progress_pct_check') THEN
    ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_progress_pct_check" CHECK (progress_pct BETWEEN 0 AND 100);
  END IF;

  -- workflow_steps
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'workflow_steps_status_check') THEN
    ALTER TABLE "workflow_steps" ADD CONSTRAINT "workflow_steps_status_check" CHECK (status IN ('pending','running','succeeded','failed','skipped','removed'));
  END IF;

  -- llm_usage
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'llm_usage_purpose_check') THEN
    ALTER TABLE "llm_usage" ADD CONSTRAINT "llm_usage_purpose_check" CHECK (purpose IN ('plan','agent','judge','embedding'));
  END IF;

  -- artifacts
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'artifacts_type_check') THEN
    ALTER TABLE "artifacts" ADD CONSTRAINT "artifacts_type_check" CHECK (type IN ('document_summary','key_concepts','study_notes','practice_quiz','study_plan'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'artifacts_status_check') THEN
    ALTER TABLE "artifacts" ADD CONSTRAINT "artifacts_status_check" CHECK (status IN ('generating','ready','needs_review','failed'));
  END IF;

  -- artifact_versions
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'artifact_versions_source_check') THEN
    ALTER TABLE "artifact_versions" ADD CONSTRAINT "artifact_versions_source_check" CHECK (source IN ('agent','user_edit','regenerate','restore'));
  END IF;

  -- quiz_questions
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'quiz_questions_type_check') THEN
    ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_type_check" CHECK (type IN ('multiple_choice','true_false','short_answer'));
  END IF;

  -- quiz_attempts
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'quiz_attempts_status_check') THEN
    ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_status_check" CHECK (status IN ('in_progress','completed','abandoned'));
  END IF;

  -- study_plans
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_plans_status_check') THEN
    ALTER TABLE "study_plans" ADD CONSTRAINT "study_plans_status_check" CHECK (status IN ('draft','approved','archived'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_plans_date_check') THEN
    ALTER TABLE "study_plans" ADD CONSTRAINT "study_plans_date_check" CHECK (end_date >= start_date);
  END IF;

  -- study_sessions
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_sessions_kind_check') THEN
    ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_kind_check" CHECK (kind IN ('review','quiz','recall','reading','other'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_sessions_duration_minutes_check') THEN
    ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_duration_minutes_check" CHECK (duration_minutes BETWEEN 5 AND 480);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_sessions_status_check') THEN
    ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_status_check" CHECK (status IN ('proposed','scheduled','in_progress','completed','skipped','missed'));
  END IF;

  -- tasks
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_kind_check') THEN
    ALTER TABLE "tasks" ADD CONSTRAINT "tasks_kind_check" CHECK (kind IN ('assignment','quiz','exam','project','revision','other'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_source_check') THEN
    ALTER TABLE "tasks" ADD CONSTRAINT "tasks_source_check" CHECK (source IN ('manual','study_plan'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tasks_status_check') THEN
    ALTER TABLE "tasks" ADD CONSTRAINT "tasks_status_check" CHECK (status IN ('open','in_progress','done'));
  END IF;

  -- study_logs
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_logs_source_check') THEN
    ALTER TABLE "study_logs" ADD CONSTRAINT "study_logs_source_check" CHECK (source IN ('session','quiz','manual'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'study_logs_minutes_check') THEN
    ALTER TABLE "study_logs" ADD CONSTRAINT "study_logs_minutes_check" CHECK (minutes > 0);
  END IF;

  -- review_flags
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'review_flags_target_type_check') THEN
    ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_target_type_check" CHECK (target_type IN ('quiz_question','study_session','key_concept','artifact'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'review_flags_code_check') THEN
    ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_code_check" CHECK (code IN ('answer_not_in_source','exceeds_daily_limit','missing_citation','low_confidence','overlapping_sessions'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'review_flags_status_check') THEN
    ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_status_check" CHECK (status IN ('open','resolved','dismissed'));
  END IF;

  -- notifications
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_type_check') THEN
    ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_check" CHECK (type IN ('workflow_completed','workflow_failed','review_needed','task_due_soon','study_reminder','material_ready','material_failed'));
  END IF;

  -- suggestions
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'suggestions_kind_check') THEN
    ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_kind_check" CHECK (kind IN ('create_study_plan','review_flagged_items','continue_quiz','upload_materials'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'suggestions_status_check') THEN
    ALTER TABLE "suggestions" ADD CONSTRAINT "suggestions_status_check" CHECK (status IN ('active','accepted','dismissed','expired'));
  END IF;

  -- exports
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exports_format_check') THEN
    ALTER TABLE "exports" ADD CONSTRAINT "exports_format_check" CHECK (format IN ('markdown','pdf','docx','csv'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exports_status_check') THEN
    ALTER TABLE "exports" ADD CONSTRAINT "exports_status_check" CHECK (status IN ('queued','ready','failed'));
  END IF;

  -- search_index
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'search_index_entity_type_check') THEN
    ALTER TABLE "search_index" ADD CONSTRAINT "search_index_entity_type_check" CHECK (entity_type IN ('material','artifact','task','quiz'));
  END IF;

  -- data_deletion_requests
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'data_deletion_requests_scope_check') THEN
    ALTER TABLE "data_deletion_requests" ADD CONSTRAINT "data_deletion_requests_scope_check" CHECK (scope IN ('content','account'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'data_deletion_requests_status_check') THEN
    ALTER TABLE "data_deletion_requests" ADD CONSTRAINT "data_deletion_requests_status_check" CHECK (status IN ('queued','running','done','failed'));
  END IF;
END;
$$;

