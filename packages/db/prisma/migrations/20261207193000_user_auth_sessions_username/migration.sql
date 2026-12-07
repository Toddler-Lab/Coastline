-- Forward-only migration (WP-35): add unique @username, password auth fields, and user_sessions.
-- Rollback: disable session login (re-enable DEMO_AUTH_ENABLED locally if needed) without dropping user history.

ALTER TABLE users
  ADD COLUMN username TEXT,
  ADD COLUMN phone TEXT,
  ADD COLUMN password_hash TEXT,
  ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN locale TEXT NOT NULL DEFAULT 'en';

-- Backfill deterministic lowercase usernames for all existing rows.
DO $$
DECLARE
  u RECORD;
  raw_base TEXT;
  clean_base TEXT;
  candidate TEXT;
  suffix INT;
BEGIN
  FOR u IN SELECT id, email, name FROM users ORDER BY created_at ASC, id ASC LOOP
    raw_base := coalesce(nullif(split_part(lower(coalesce(u.email, '')), '@', 1), ''), lower(u.name), 'user');
    clean_base := regexp_replace(raw_base, '[^a-z0-9._-]', '_', 'g');
    clean_base := regexp_replace(clean_base, '^[^a-z0-9]+', '');
    IF length(clean_base) < 3 THEN
      clean_base := 'u_' || left(replace(u.id::text, '-', ''), 8);
    END IF;
    clean_base := left(clean_base, 24);

    candidate := clean_base;
    suffix := 2;
    WHILE EXISTS (SELECT 1 FROM users WHERE username = candidate AND id <> u.id) LOOP
      candidate := left(clean_base, 24) || '_' || suffix::text;
      suffix := suffix + 1;
    END LOOP;

    UPDATE users SET username = candidate WHERE id = u.id;
  END LOOP;
END $$;

ALTER TABLE users
  ALTER COLUMN username SET NOT NULL;

CREATE UNIQUE INDEX users_username_key ON users (username);
CREATE UNIQUE INDEX users_phone_key ON users (phone);
ALTER TABLE users
  ADD CONSTRAINT users_username_format_check CHECK (username ~ '^[a-z0-9][a-z0-9._-]{2,29}$');

CREATE TABLE user_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  csrf_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ(6) NOT NULL,
  idle_expires_at TIMESTAMPTZ(6) NOT NULL,
  last_seen_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ(6),
  user_agent TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),

  CONSTRAINT user_sessions_pkey PRIMARY KEY (id)
);

CREATE UNIQUE INDEX user_sessions_token_hash_key ON user_sessions (token_hash);
CREATE INDEX user_sessions_user_id_revoked_at_idx ON user_sessions (user_id, revoked_at);
CREATE INDEX user_sessions_expires_at_idx ON user_sessions (expires_at);
