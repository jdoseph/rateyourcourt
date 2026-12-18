-- Live court condition reports. Rows older than 6 hours are treated as expired by every query.
CREATE TABLE court_conditions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  court_id   uuid NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conditions text[] NOT NULL CHECK (
    cardinality(conditions) BETWEEN 1 AND 7
    AND conditions <@ ARRAY['busy','quiet','nets_down','wet','lights_on','lights_out','closed']::text[]
  ),
  note       text CHECK (char_length(note) <= 140),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX court_conditions_court_created_idx ON court_conditions (court_id, created_at DESC);
CREATE INDEX court_conditions_user_court_idx ON court_conditions (user_id, court_id, created_at DESC);
