-- Migration 008: auth hardening and schema drift. Idempotent; safe to re-run.

-- Columns the code already uses but no earlier migration creates.
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- Bumped on password change; JWTs carry it, so older tokens stop working.
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;

-- Google-only accounts have no password.
ALTER TABLE users ALTER COLUMN password DROP NOT NULL;

-- Unique google_id and case-insensitive unique email. Each is skipped (with a notice) if duplicates
-- already exist; merge those rows by hand, then re-run this file.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'users_google_id_unique') THEN
    IF EXISTS (SELECT google_id FROM users WHERE google_id IS NOT NULL GROUP BY google_id HAVING COUNT(*) > 1) THEN
      RAISE NOTICE 'users_google_id_unique not created: duplicate google_id values exist';
    ELSE
      CREATE UNIQUE INDEX users_google_id_unique ON users (google_id) WHERE google_id IS NOT NULL;
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'users_email_lower_unique') THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT LOWER(email) FROM users GROUP BY LOWER(email) HAVING COUNT(*) > 1) THEN
    RAISE NOTICE 'users_email_lower_unique not created: case-insensitive duplicate emails exist';
  ELSE
    CREATE UNIQUE INDEX users_email_lower_unique ON users (LOWER(email));
  END IF;
END $$;
