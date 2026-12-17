-- Dev seed data. Idempotent: fixed ids + ON CONFLICT DO NOTHING, so re-running inserts nothing.
-- Dev logins (password for each): admin@courtguardian.dev AdminPass123,
-- moderator@courtguardian.dev ModPass123, player@courtguardian.dev PlayerPass123.

INSERT INTO users (id, username, email, password, role) VALUES
  ('00000000-0000-4000-8000-000000000001', 'admin',     'admin@courtguardian.dev',     '$2b$10$.MRU.yRQYhYNQheflRvU0.y0QT2VYmoM.HoDHU2uQGk.UwggzRRIq', 'admin'),
  ('00000000-0000-4000-8000-000000000002', 'moderator', 'moderator@courtguardian.dev', '$2b$10$1HkA/Nb8pdpsjTfdTbgRdeN/n7uI8uRAdQ0ktlxgtGv.KATNXlb3q', 'moderator'),
  ('00000000-0000-4000-8000-000000000003', 'player',    'player@courtguardian.dev',    '$2b$10$iNDrr2VHom99qxWFHj8prOy.Gi0xoY2XDZrza/2c3CneRkxsft8mG', 'user')
ON CONFLICT DO NOTHING;

INSERT INTO courts (id, name, address, latitude, longitude, sport_types, surface_type, court_count, lighting,
                    verification_status, discovery_source, created_by) VALUES
  ('00000000-0000-4000-9000-000000000001', 'Central Park Tennis Center', '93rd St & West Dr, New York, NY 10025', 40.7896, -73.9617, '{Tennis}', 'Clay', 26, false, 'verified', 'manual', '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-9000-000000000002', 'Pier 2 Courts', 'Brooklyn Bridge Park, Brooklyn, NY 11201', 40.6990, -73.9970, '{Basketball,Pickleball}', 'Hard Court', 6, true, 'verified', 'manual', '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-9000-000000000003', 'Hudson River Park Courts', 'Pier 40, New York, NY 10014', 40.7295, -74.0110, '{Tennis,Basketball}', 'Hard Court', 4, true, 'pending', 'google_places', NULL),
  ('00000000-0000-4000-9000-000000000004', 'Golden Gate Park Tennis Center', '50 Tennis Dr, San Francisco, CA 94117', 37.7699, -122.4590, '{Tennis,Pickleball}', 'Hard Court', 16, true, 'verified', 'manual', '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-9000-000000000005', 'Dolores Park Courts', '19th St & Dolores St, San Francisco, CA 94114', 37.7596, -122.4269, '{Basketball,Tennis}', 'Hard Court', 6, false, 'pending', 'google_places', NULL),
  ('00000000-0000-4000-9000-000000000006', 'Ocean Beach Volleyball', 'Great Hwy, San Francisco, CA 94121', 37.7694, -122.5107, '{Volleyball}', 'Sand', 3, false, 'needs_review', 'user_submission', '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-9000-000000000007', 'Venice Beach Courts', '1800 Ocean Front Walk, Venice, CA 90291', 33.9850, -118.4730, '{Basketball,Volleyball}', 'Hard Court', 4, true, 'verified', 'manual', '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-9000-000000000008', 'Westwood Recreation Center', '1350 S Sepulveda Blvd, Los Angeles, CA 90025', 34.0530, -118.4470, '{Tennis,Pickleball,Badminton}', 'Hard Court', 8, true, 'pending', 'google_places', NULL),
  ('00000000-0000-4000-9000-000000000009', 'Zilker Park Courts', '2100 Barton Springs Rd, Austin, TX 78746', 30.2669, -97.7729, '{Volleyball,Tennis}', 'Sand', 5, false, 'verified', 'manual', '00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-9000-000000000010', 'Austin Pickleball Hub', '7800 Burnet Rd, Austin, TX 78757', 30.3500, -97.7380, '{Pickleball}', 'Hard Court', 12, true, 'pending', 'user_submission', '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-9000-000000000011', 'Piedmont Park Tennis Center', '400 Park Dr NE, Atlanta, GA 30306', 33.7851, -84.3738, '{Tennis}', 'Hard Court', 12, true, 'verified', 'manual', '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-9000-000000000012', 'Chastain Park Padel', '140 W Wieuca Rd NW, Atlanta, GA 30342', 33.8735, -84.3857, '{Padel,Tennis}', 'Artificial Turf', 4, true, 'pending', 'google_places', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO reviews (id, court_id, user_id, rating, comment) VALUES
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000003', 5, 'Clay courts in great shape. Book early on weekends.'),
  ('00000000-0000-4000-a000-000000000002', '00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000002', 4, 'Lovely setting, permit required.'),
  ('00000000-0000-4000-a000-000000000003', '00000000-0000-4000-9000-000000000002', '00000000-0000-4000-8000-000000000003', 5, 'Best skyline view of any court in the city.'),
  ('00000000-0000-4000-a000-000000000004', '00000000-0000-4000-9000-000000000004', '00000000-0000-4000-8000-000000000003', 4, 'Well run, lights until 10pm.'),
  ('00000000-0000-4000-a000-000000000005', '00000000-0000-4000-9000-000000000006', '00000000-0000-4000-8000-000000000002', 3, 'Windy, nets are not always up.'),
  ('00000000-0000-4000-a000-000000000006', '00000000-0000-4000-9000-000000000007', '00000000-0000-4000-8000-000000000003', 5, 'Competitive runs every evening.'),
  ('00000000-0000-4000-a000-000000000007', '00000000-0000-4000-9000-000000000010', '00000000-0000-4000-8000-000000000002', 4, NULL)
ON CONFLICT DO NOTHING;

INSERT INTO saved_courts (user_id, court_id) VALUES
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-9000-000000000001'),
  ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-9000-000000000007'),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-9000-000000000004')
ON CONFLICT DO NOTHING;
