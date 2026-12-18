-- A private note per saved court (shown on the profile Saved tab).
ALTER TABLE saved_courts ADD COLUMN note text CHECK (char_length(note) <= 280);
