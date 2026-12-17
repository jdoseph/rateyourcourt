-- Converts a legacy-shaped database (pre-baseline, like the original local `courtguardian`)
-- to the 0001 baseline, keeping every row and id. server/db/migrate.js runs it in ONE transaction:
--   1. the part above the BASELINE marker (moves the old tables to schema "legacy"),
--   2. migrations/0001_baseline.sql (builds the new schema in a fresh "public"),
--   3. the part below the marker (copies and cleans the data, then drops "legacy").
-- Columns that may or may not exist in a given legacy copy are read through to_jsonb(row)->>'col'.
-- Timestamps without time zone are read in the session TimeZone, as Postgres casts them.

ALTER SCHEMA public RENAME TO legacy;
CREATE SCHEMA public;
GRANT USAGE ON SCHEMA public TO PUBLIC;
-- Keep pg_trgm if the legacy DB had it, else DROP SCHEMA legacy CASCADE would remove it.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    ALTER EXTENSION pg_trgm SET SCHEMA public;
  END IF;
END $$;

-- ==== BASELINE ====

-- Canonical sport names (constants.js ALLOWED_SPORTS), matched case-insensitively.
CREATE TEMP TABLE allowed_sport (name text PRIMARY KEY) ON COMMIT DROP;
INSERT INTO allowed_sport VALUES ('Pickleball'), ('Tennis'), ('Volleyball'), ('Basketball'), ('Badminton'), ('Padel');

INSERT INTO users (id, username, email, password, google_id, avatar_url, avatar_colors,
                   notification_settings, privacy_settings, role, token_version, created_at, updated_at)
SELECT u.id, u.username, u.email, NULLIF(u.password, ''), NULLIF(j->>'google_id', ''), j->>'avatar_url',
       COALESCE(NULLIF(j->'avatar_colors', 'null'),'{"start": "#3498db", "end": "#2c3e50"}'),
       COALESCE(NULLIF(j->'notification_settings', 'null'), '{}'),
       COALESCE(NULLIF(j->'privacy_settings', 'null'), '{}'),
       CASE WHEN j->>'role' IN ('user', 'moderator', 'admin') THEN j->>'role' ELSE 'user' END,
       COALESCE((j->>'token_version')::int, 0),
       COALESCE(u.created_at, now()),
       COALESCE((j->>'updated_at')::timestamptz, u.created_at, now())
FROM legacy.users u, LATERAL (SELECT to_jsonb(u) AS j) x;

-- sport_types: every allowed sport named in sport_types (array, corrupted '{"Tennis"}' text, or
-- comma list) or sport_type, in first-mention order. Fails the upgrade if a court has none.
INSERT INTO courts (id, name, address, latitude, longitude, sport_types, surface_type, court_count, lighting,
                    phone_number, website_url, opening_hours, price_level, google_place_id, google_rating,
                    google_total_ratings, verification_status, verification_count, last_verified_at,
                    discovery_source, created_by, created_at, updated_at)
SELECT c.id, c.name, NULLIF(j->>'address', ''),
       COALESCE(j->>'latitude', j->>'lat')::float8,
       COALESCE(j->>'longitude', j->>'lng')::float8,
       (SELECT array_agg(m.name ORDER BY m.pos)
          FROM (SELECT a.name, min(p.pos) AS pos
                  FROM regexp_split_to_table(concat_ws(',', j->>'sport_types', j->>'sport_type'), ',')
                       WITH ORDINALITY AS p(part, pos)
                  JOIN allowed_sport a ON lower(btrim(p.part, E' {}[]"\\')) = lower(a.name)
                 GROUP BY a.name) m),
       NULLIF(j->>'surface_type', ''),
       CASE WHEN (j->>'court_count')::int >= 1 THEN (j->>'court_count')::int END,
       (j->>'lighting')::boolean,
       NULLIF(j->>'phone_number', ''),
       NULLIF(j->>'website_url', ''),
       NULLIF(j->'opening_hours', 'null'),
       CASE WHEN (j->>'price_level')::int BETWEEN 1 AND 4 THEN (j->>'price_level')::int END,
       NULLIF(j->>'google_place_id', ''),
       CASE WHEN (j->>'google_rating')::numeric BETWEEN 0 AND 5 THEN (j->>'google_rating')::numeric END,
       CASE WHEN (j->>'google_total_ratings')::int >= 0 THEN (j->>'google_total_ratings')::int END,
       CASE WHEN j->>'verification_status' IN ('pending', 'verified', 'needs_review') THEN j->>'verification_status'
            WHEN j->>'verification_status' = 'rejected' THEN 'needs_review'
            ELSE 'pending' END,
       COALESCE((j->>'verification_count')::int, 0),
       (j->>'last_verified_at')::timestamptz,
       CASE WHEN j->>'discovery_source' IN ('manual', 'google_places', 'user_submission') THEN j->>'discovery_source'
            WHEN j->>'discovery_source' = 'user_suggestion' THEN 'user_submission'
            ELSE 'manual' END,
       (j->>'created_by')::uuid,
       COALESCE((j->>'created_at')::timestamptz, now()),
       COALESCE((j->>'updated_at')::timestamptz, (j->>'created_at')::timestamptz, now())
FROM legacy.courts c, LATERAL (SELECT to_jsonb(c) AS j) x;

INSERT INTO reviews (id, court_id, user_id, rating, comment, created_at, updated_at)
SELECT r.id, r.court_id, r.user_id, r.rating, r.comment, COALESCE(r.created_at, now()),
       COALESCE((to_jsonb(r)->>'updated_at')::timestamptz, r.created_at, now())
FROM legacy.reviews r;

INSERT INTO saved_courts (user_id, court_id, created_at)
SELECT s.user_id, s.court_id, COALESCE((j->>'created_at')::timestamptz, (j->>'saved_at')::timestamptz, now())
FROM legacy.saved_courts s, LATERAL (SELECT to_jsonb(s) AS j) x;

INSERT INTO court_photos (id, court_id, user_id, file_path, thumbnail_path, original_name, file_size, is_approved, created_at)
SELECT p.id, p.court_id, p.user_id, COALESCE(j->>'file_path', j->>'photo_url'), COALESCE(j->>'thumbnail_path', j->>'thumbnail_url'),
       COALESCE(j->>'original_name', j->>'original_filename'), (j->>'file_size')::int,
       COALESCE((j->>'is_approved')::boolean, true), COALESCE((j->>'created_at')::timestamptz, now())
FROM legacy.court_photos p, LATERAL (SELECT to_jsonb(p) AS j) x;

INSERT INTO review_photos (id, review_id, user_id, file_path, thumbnail_path, original_name, file_size, is_approved, created_at)
SELECT p.id, p.review_id, p.user_id, COALESCE(j->>'file_path', j->>'photo_url'), COALESCE(j->>'thumbnail_path', j->>'thumbnail_url'),
       COALESCE(j->>'original_name', j->>'original_filename'), (j->>'file_size')::int,
       COALESCE((j->>'is_approved')::boolean, true), COALESCE((j->>'created_at')::timestamptz, now())
FROM legacy.review_photos p, LATERAL (SELECT to_jsonb(p) AS j) x;

-- Explicit ids were copied: move the identity counters past them.
SELECT setval(pg_get_serial_sequence('court_photos', 'id'), GREATEST((SELECT max(id) FROM court_photos), 1));
SELECT setval(pg_get_serial_sequence('review_photos', 'id'), GREATEST((SELECT max(id) FROM review_photos), 1));

INSERT INTO court_verifications (id, court_id, user_id, field_name, old_value, new_value, verification_type,
                                 status, notes, admin_notes, reviewed_by, reviewed_at, created_at)
SELECT v.id, v.court_id, v.user_id, v.field_name,
       COALESCE(j->>'old_value', j->>'current_value'),
       COALESCE(j->>'new_value', j->>'proposed_value', ''),
       COALESCE(j->>'verification_type', 'correction'),
       COALESCE(j->>'status', 'pending'),
       COALESCE(j->>'evidence', CASE WHEN j ? 'old_value' THEN j->>'notes' END),
       COALESCE(j->>'admin_notes', CASE WHEN j ? 'current_value' THEN j->>'notes' END),
       (j->>'reviewed_by')::uuid, (j->>'reviewed_at')::timestamptz, COALESCE((j->>'created_at')::timestamptz, now())
FROM legacy.court_verifications v, LATERAL (SELECT to_jsonb(v) AS j) x;

INSERT INTO court_suggestions (id, name, address, sport_type, latitude, longitude, description, contact_info,
                               suggested_by, status, admin_notes, reviewed_by, reviewed_at, created_at, updated_at)
SELECT s.id, s.name, s.address, a.name, (j->>'latitude')::float8, (j->>'longitude')::float8,
       j->>'description', j->>'contact_info',
       COALESCE(j->>'suggested_by', j->>'submitted_by')::uuid,
       COALESCE(j->>'status', 'pending'), j->>'admin_notes',
       (j->>'reviewed_by')::uuid, (j->>'reviewed_at')::timestamptz,
       COALESCE((j->>'created_at')::timestamptz, now()),
       COALESCE((j->>'updated_at')::timestamptz, (j->>'created_at')::timestamptz, now())
FROM legacy.court_suggestions s
CROSS JOIN LATERAL (SELECT to_jsonb(s) AS j) x
LEFT JOIN allowed_sport a ON lower(a.name) = lower(s.sport_type);

INSERT INTO discovery_areas (id, latitude, longitude, radius, sport_type, total_found, last_discovered, created_by)
SELECT d.id, d.latitude, d.longitude, d.radius, d.sport_type, COALESCE(d.total_found, 0),
       COALESCE(d.last_discovered, now()), (to_jsonb(d)->>'created_by')::uuid
FROM legacy.discovery_areas d;

-- Every legacy row must have landed (an INSERT above would also fail on a NOT NULL or CHECK).
DO $$
DECLARE
  t text;
  old_n bigint;
  new_n bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY['users', 'courts', 'reviews', 'saved_courts', 'court_photos', 'review_photos',
                           'court_verifications', 'court_suggestions', 'discovery_areas'] LOOP
    EXECUTE format('SELECT count(*) FROM legacy.%I', t) INTO old_n;
    EXECUTE format('SELECT count(*) FROM public.%I', t) INTO new_n;
    IF old_n <> new_n THEN
      RAISE EXCEPTION 'legacy upgrade: % has % rows, expected %', t, new_n, old_n;
    END IF;
  END LOOP;
END $$;

DROP SCHEMA legacy CASCADE;
