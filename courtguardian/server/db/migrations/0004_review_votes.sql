-- Helpful votes on reviews: one per user per review. Authors cannot vote on their own review (enforced in routes/reviewVotes.js).
CREATE TABLE review_votes (
  review_id  uuid NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, user_id) -- also serves per-review counts
);
CREATE INDEX review_votes_user_id_idx ON review_votes (user_id);
