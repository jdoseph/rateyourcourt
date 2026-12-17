-- The court_stats view aggregated every court before filters applied; db/courts.js uses a per-row lateral instead.
DROP VIEW IF EXISTS court_stats;
