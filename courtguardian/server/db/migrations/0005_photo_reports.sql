-- One report per user per photo. Exactly one of the two photo FKs is set; reports go with their photo.
CREATE TABLE photo_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  court_photo_id integer REFERENCES court_photos (id) ON DELETE CASCADE,
  review_photo_id integer REFERENCES review_photos (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('spam', 'inappropriate', 'wrong_court', 'other')),
  note text CHECK (char_length(note) <= 500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'cleared')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(court_photo_id, review_photo_id) = 1),
  -- NULLs are distinct, so each constraint only binds rows of its own photo type.
  CONSTRAINT photo_reports_court_user_key UNIQUE (court_photo_id, user_id),
  CONSTRAINT photo_reports_review_user_key UNIQUE (review_photo_id, user_id)
);

CREATE INDEX photo_reports_user_id_idx ON photo_reports (user_id);
CREATE INDEX photo_reports_open_idx ON photo_reports (created_at) WHERE status = 'open';
