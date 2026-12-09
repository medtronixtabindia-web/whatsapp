-- Counsellor lead routing + WhatsApp notification settings.

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS whatsapp_notification_phone TEXT;

CREATE TABLE IF NOT EXISTS account_round_robin_state (
  account_id UUID PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  cursor BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE account_round_robin_state ENABLE ROW LEVEL SECURITY;

-- The automation engine uses service_role. Keeping this table off the
-- browser-facing API prevents clients from manipulating assignment order.
REVOKE ALL ON account_round_robin_state FROM anon, authenticated;

CREATE OR REPLACE FUNCTION next_round_robin_agent(p_account_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cursor BIGINT;
  v_agent UUID;
BEGIN
  INSERT INTO account_round_robin_state (account_id, cursor)
  VALUES (p_account_id, 0)
  ON CONFLICT (account_id) DO NOTHING;

  SELECT cursor INTO v_cursor
  FROM account_round_robin_state
  WHERE account_id = p_account_id
  FOR UPDATE;

  SELECT user_id INTO v_agent
  FROM profiles
  WHERE account_id = p_account_id
    AND account_role = 'agent'
  ORDER BY created_at, user_id
  OFFSET (
    v_cursor % GREATEST(
      (SELECT COUNT(*) FROM profiles
       WHERE account_id = p_account_id AND account_role = 'agent'),
      1
    )
  )
  LIMIT 1;

  IF v_agent IS NOT NULL THEN
    UPDATE account_round_robin_state
    SET cursor = cursor + 1, updated_at = NOW()
    WHERE account_id = p_account_id;
  END IF;

  RETURN v_agent;
END;
$$;

REVOKE ALL ON FUNCTION next_round_robin_agent(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION next_round_robin_agent(UUID) TO service_role;

-- Admin-only setter used by Settings > Members. The number is intentionally
-- stored on the member profile because it is an internal notification target,
-- not a customer contact.
CREATE OR REPLACE FUNCTION set_member_whatsapp_notification_phone(
  p_user_id UUID,
  p_phone TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account_id UUID;
BEGIN
  SELECT account_id INTO v_account_id
  FROM profiles
  WHERE user_id = auth.uid()
    AND account_role IN ('owner', 'admin');

  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  UPDATE profiles
  SET whatsapp_notification_phone = NULLIF(regexp_replace(COALESCE(p_phone, ''), '[^0-9]', '', 'g'), ''),
      updated_at = NOW()
  WHERE user_id = p_user_id
    AND account_id = v_account_id
    AND account_role = 'agent';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Agent not found in this account' USING ERRCODE = '22023';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION set_member_whatsapp_notification_phone(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION set_member_whatsapp_notification_phone(UUID, TEXT) TO authenticated;
