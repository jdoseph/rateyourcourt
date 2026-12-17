-- 0001 baseline: the whole CourtGuardian schema. See server/db/SCHEMA.md.
-- Runs on an empty database, and inside the legacy upgrade (server/db/legacy/upgrade-legacy.sql).

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- One trigger function keeps every updated_at current.
CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TABLE users (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username              text NOT NULL,
  email                 text NOT NULL,
  password              text,                -- bcrypt hash; NULL for Google-only accounts
  google_id             text,
  avatar_url            text,
  avatar_colors         jsonb NOT NULL DEFAULT '{"start": "#3498db", "end": "#2c3e50"}',
  notification_settings jsonb NOT NULL DEFAULT '{}',
  privacy_settings      jsonb NOT NULL DEFAULT '{}',
  role                  text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  token_version         integer NOT NULL DEFAULT 0, -- bumped to revoke every issued JWT
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);
-- Index names contain "username"/"email"/"google": routes/auth.js reads err.constraint to word 23505 errors.
CREATE UNIQUE INDEX users_username_lower_key ON users (lower(username));
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));
CREATE UNIQUE INDEX users_google_id_key ON users (google_id);

CREATE TABLE courts (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 text NOT NULL,
  address              text,
  latitude             double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude            double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  -- Keep this list in sync with ALLOWED_SPORTS in server/constants.js.
  sport_types          text[] NOT NULL CHECK (
                         cardinality(sport_types) > 0
                         AND sport_types <@ ARRAY['Pickleball', 'Tennis', 'Volleyball', 'Basketball', 'Badminton', 'Padel']),
  surface_type         text,
  court_count          integer CHECK (court_count >= 1),
  lighting             boolean,
  phone_number         text,
  website_url          text,
  opening_hours        jsonb,
  price_level          smallint CHECK (price_level BETWEEN 1 AND 4),
  google_place_id      text UNIQUE,
  google_rating        numeric(2,1) CHECK (google_rating BETWEEN 0 AND 5),
  google_total_ratings integer CHECK (google_total_ratings >= 0),
  verification_status  text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'needs_review')),
  verification_count   integer NOT NULL DEFAULT 0,
  last_verified_at     timestamptz,
  discovery_source     text NOT NULL DEFAULT 'manual' CHECK (discovery_source IN ('manual', 'google_places', 'user_submission')),
  created_by           uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX courts_sport_types_idx ON courts USING gin (sport_types);
CREATE INDEX courts_location_idx ON courts (latitude, longitude);
CREATE INDEX courts_name_trgm_idx ON courts USING gin (name gin_trgm_ops);
CREATE INDEX courts_address_trgm_idx ON courts USING gin (address gin_trgm_ops);
CREATE INDEX courts_verification_status_idx ON courts (verification_status);
CREATE INDEX courts_created_by_idx ON courts (created_by);

CREATE TABLE reviews (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  court_id   uuid NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating     smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    text CHECK (char_length(comment) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reviews_court_user_key UNIQUE (court_id, user_id) -- also serves court_id lookups
);
CREATE INDEX reviews_user_id_idx ON reviews (user_id);

-- Rating aggregates for every court (zeros when unreviewed). Join it: JOIN court_stats s ON s.court_id = c.id
CREATE VIEW court_stats AS
SELECT c.id AS court_id,
       COALESCE(avg(r.rating), 0)::float8 AS average_rating,
       count(r.id)::int AS review_count,
       jsonb_build_object(
         '1', count(*) FILTER (WHERE r.rating = 1),
         '2', count(*) FILTER (WHERE r.rating = 2),
         '3', count(*) FILTER (WHERE r.rating = 3),
         '4', count(*) FILTER (WHERE r.rating = 4),
         '5', count(*) FILTER (WHERE r.rating = 5)
       ) AS rating_breakdown
FROM courts c
LEFT JOIN reviews r ON r.court_id = c.id
GROUP BY c.id;

CREATE TABLE saved_courts (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  court_id   uuid NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, court_id)
);
CREATE INDEX saved_courts_court_id_idx ON saved_courts (court_id);

-- file_path/thumbnail_path hold whatever the storage layer returns: a public URL or a /uploads/... path.
CREATE TABLE court_photos (
  id             integer PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY,
  court_id       uuid NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
  user_id        uuid REFERENCES users(id) ON DELETE SET NULL,
  file_path      text NOT NULL,
  thumbnail_path text,
  original_name  text,
  file_size      integer,
  is_approved    boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX court_photos_court_id_idx ON court_photos (court_id);
CREATE INDEX court_photos_user_id_idx ON court_photos (user_id);

CREATE TABLE review_photos (
  id             integer PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY,
  review_id      uuid NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id        uuid REFERENCES users(id) ON DELETE SET NULL,
  file_path      text NOT NULL,
  thumbnail_path text,
  original_name  text,
  file_size      integer,
  is_approved    boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX review_photos_review_id_idx ON review_photos (review_id);
CREATE INDEX review_photos_user_id_idx ON review_photos (user_id);

CREATE TABLE court_verifications (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  court_id          uuid NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
  user_id           uuid REFERENCES users(id) ON DELETE SET NULL,
  field_name        text NOT NULL,
  old_value         text,
  new_value         text NOT NULL,
  verification_type text NOT NULL DEFAULT 'correction' CHECK (verification_type IN ('correction', 'confirmation', 'addition')),
  status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  notes             text, -- from the submitter
  admin_notes       text, -- from the moderator who reviewed it
  reviewed_by       uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX court_verifications_court_id_idx ON court_verifications (court_id);
CREATE INDEX court_verifications_user_id_idx ON court_verifications (user_id);
CREATE INDEX court_verifications_status_idx ON court_verifications (status, created_at);

CREATE TABLE court_suggestions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  address      text NOT NULL,
  sport_type   text NOT NULL CHECK (sport_type IN ('Pickleball', 'Tennis', 'Volleyball', 'Basketball', 'Badminton', 'Padel')),
  latitude     double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude    double precision CHECK (longitude BETWEEN -180 AND 180),
  description  text,
  contact_info text,
  suggested_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes  text,
  reviewed_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX court_suggestions_status_idx ON court_suggestions (status, created_at);
CREATE INDEX court_suggestions_suggested_by_idx ON court_suggestions (suggested_by);

-- One row per snapped search area + sport; the upsert in services/discoveryStore.js targets the unique key.
CREATE TABLE discovery_areas (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  latitude        double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude       double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  radius          integer NOT NULL CHECK (radius > 0),
  sport_type      text NOT NULL,
  total_found     integer NOT NULL DEFAULT 0,
  last_discovered timestamptz NOT NULL DEFAULT now(),
  created_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT discovery_areas_search_key UNIQUE (latitude, longitude, radius, sport_type)
);
CREATE INDEX discovery_areas_last_discovered_idx ON discovery_areas (last_discovered);

CREATE TRIGGER users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER courts_updated_at BEFORE UPDATE ON courts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER reviews_updated_at BEFORE UPDATE ON reviews FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER court_suggestions_updated_at BEFORE UPDATE ON court_suggestions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
