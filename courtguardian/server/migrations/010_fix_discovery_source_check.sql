-- Suggestion approval inserted discovery_source 'user_suggestion', which the 004 CHECK rejects.
-- Code now writes 'user_submission'. This re-asserts the constraint and normalizes any stray rows.
-- Idempotent: safe to run more than once.

UPDATE courts SET discovery_source = 'user_submission' WHERE discovery_source = 'user_suggestion';

DO $$
BEGIN
  ALTER TABLE courts DROP CONSTRAINT IF EXISTS courts_discovery_source_check;
  -- NOT VALID: enforce for new writes without failing on unexpected legacy values.
  ALTER TABLE courts ADD CONSTRAINT courts_discovery_source_check
    CHECK (discovery_source IN ('manual', 'google_places', 'user_submission')) NOT VALID;
END $$;
