-- Triggers for updated_at
CREATE TRIGGER set_chat_threads_updated_at
  BEFORE UPDATE ON chat_threads
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER set_chat_messages_updated_at
  BEFORE UPDATE ON chat_messages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Partial & Unique Indexes
CREATE UNIQUE INDEX chat_messages_thread_position ON chat_messages(thread_id, position);
CREATE INDEX chat_threads_user_active ON chat_threads(user_id, updated_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX assistant_actions_awaiting ON assistant_actions(user_id, expires_at) WHERE status = 'awaiting_confirmation';

-- CHECK Constraints
ALTER TABLE chat_threads
  ADD CONSTRAINT chat_threads_status_check CHECK (status IN ('active', 'archived'));

ALTER TABLE chat_messages
  ADD CONSTRAINT chat_messages_role_check CHECK (role IN ('user', 'assistant', 'system')),
  ADD CONSTRAINT chat_messages_status_check CHECK (status IN ('streaming', 'completed', 'failed'));

ALTER TABLE assistant_actions
  ADD CONSTRAINT assistant_actions_risk_check CHECK (risk IN ('safe', 'requires_confirmation', 'blocked')),
  ADD CONSTRAINT assistant_actions_status_check CHECK (status IN ('pending', 'awaiting_confirmation', 'confirmed', 'rejected', 'executed', 'failed', 'undone', 'expired'));

ALTER TABLE assistant_guard_events
  ADD CONSTRAINT assistant_guard_events_decision_check CHECK (decision IN ('in_scope', 'out_of_scope', 'clarify', 'error'));

