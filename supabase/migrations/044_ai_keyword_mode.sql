-- Explicit, customer-controlled AI mode for WhatsApp conversations.
-- The normal admission flow remains the default; a customer must type AI
-- before messages are routed to the local AI provider.
ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS ai_mode_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ai_mode_started_at timestamptz;

COMMENT ON COLUMN conversations.ai_mode_enabled IS
  'True when the WhatsApp customer explicitly enabled AI mode.';

