-- 009: content integrity for courts/reviews. Idempotent; safe to re-run.

-- Courts created through POST /api/courts only had lat/lng, so location search never found them.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'courts' AND column_name = 'lat')
     AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'courts' AND column_name = 'lng') THEN
    UPDATE courts SET latitude = lat, longitude = lng
    WHERE latitude IS NULL AND longitude IS NULL AND lat IS NOT NULL AND lng IS NOT NULL;
  END IF;
END $$;

-- Old sport_types verifications stored the array literal text, leaving rows like {'{"Tennis"}'}.
-- Split and strip those elements back into plain sport names.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_name = 'courts' AND column_name = 'sport_types' AND udt_name = '_text') THEN
    UPDATE courts c
    SET sport_types = fixed.arr,
        sport_type = COALESCE(c.sport_type, fixed.arr[1])
    FROM (
      SELECT id, array_agg(DISTINCT part) AS arr
      FROM (
        SELECT id, btrim(p, ' {}"') AS part
        FROM courts, unnest(sport_types) AS e, regexp_split_to_table(e, ',') AS p
        WHERE EXISTS (SELECT 1 FROM unnest(courts.sport_types) AS x WHERE x ~ '[{}"]')
      ) s
      WHERE part <> ''
      GROUP BY id
    ) fixed
    WHERE c.id = fixed.id;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_reviews_court_id ON reviews(court_id);

-- One review per user per court. Skipped (with a notice) while duplicates exist; dedupe, then re-run.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_reviews_court_user') THEN
    IF EXISTS (SELECT 1 FROM reviews GROUP BY court_id, user_id HAVING COUNT(*) > 1) THEN
      RAISE NOTICE 'uq_reviews_court_user not created: duplicate (court_id, user_id) reviews exist';
    ELSE
      CREATE UNIQUE INDEX uq_reviews_court_user ON reviews(court_id, user_id);
    END IF;
  END IF;
END $$;
