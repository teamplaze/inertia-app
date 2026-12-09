-- /new-wave: Babatunde Act 7 — DEV (project_id = 5)
-- Sale: Mon 2026-12-14 12:00 PM ET (EST) → Fri 2027-04-16 12:00 PM ET (EDT)
--       (2026-12-14 17:00:00+00 → 2027-04-16 16:00:00+00)
-- Tiers:
--   Act 7 / $395 Total Value / $199  (Physical + Digital package, 6 perks, all exclusive)
--   Act 7 / $300 Total Value / $149  (Digital package, 3 perks, all exclusive)

BEGIN;

-- 1. Close the currently active wave. Keep its recorded end time if that has already passed.
UPDATE tiers
SET status = 'closed',
    sale_end_at = LEAST(COALESCE(sale_end_at, now()), now())
WHERE project_id = 5 AND status = 'active';

-- 2a. Act 7 — $199
WITH t AS (
  INSERT INTO tiers (project_id, name, description, price, status, sale_start_at, sale_end_at, total_slots)
  VALUES (5, 'Act 7', '$395 Total Value', 199, 'active',
          '2026-12-14 17:00:00+00',  -- Mon 12/14/26 12:00 PM EST
          '2027-04-16 16:00:00+00',  -- Fri 4/16/27 12:00 PM EDT
          NULL)
  RETURNING id
)
INSERT INTO tier_perks (id, tier_id, label, is_exclusive, sort_order, created_at, category)
SELECT gen_random_uuid(), t.id, v.label, v.is_exclusive, v.sort_order, now(), v.category
FROM t, (VALUES
  ('Exclusive Album Vinyl Variant ($50 value)',          true, 1, 'Physical'),
  ('Share of royalties upon album release',              true, 2, 'Inertia Perks'),
  ('Name in Album Liner Notes (Priceless)',              true, 3, 'Recognition'),
  ('Tunde Tea ($20 value)',                              true, 4, 'Physical'),
  ('5 yr free access to private community ($300 value)', true, 5, 'Community'),
  ('Signed Poster ($25 value)',                          true, 6, 'Physical')
) AS v(label, is_exclusive, sort_order, category);

-- 2b. Act 7 — $149
WITH t AS (
  INSERT INTO tiers (project_id, name, description, price, status, sale_start_at, sale_end_at, total_slots)
  VALUES (5, 'Act 7', '$300 Total Value', 149, 'active',
          '2026-12-14 17:00:00+00',  -- Mon 12/14/26 12:00 PM EST
          '2027-04-16 16:00:00+00',  -- Fri 4/16/27 12:00 PM EDT
          NULL)
  RETURNING id
)
INSERT INTO tier_perks (id, tier_id, label, is_exclusive, sort_order, created_at, category)
SELECT gen_random_uuid(), t.id, v.label, v.is_exclusive, v.sort_order, now(), v.category
FROM t, (VALUES
  ('Share of royalties upon album release',              true, 1, 'Inertia Perks'),
  ('Name in Album Liner Notes (Priceless)',              true, 2, 'Recognition'),
  ('5 yr free access to private community ($300 value)', true, 3, 'Community')
) AS v(label, is_exclusive, sort_order, category);

COMMIT;

-- Verify (run after the script):
SELECT t.id, t.name, t.description, t.price, t.status, t.sale_start_at, t.sale_end_at, count(p.id) AS perks
FROM tiers t LEFT JOIN tier_perks p ON p.tier_id = t.id
WHERE t.project_id = 5
GROUP BY t.id ORDER BY t.id DESC LIMIT 5;
