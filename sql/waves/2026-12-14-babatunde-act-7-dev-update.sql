-- /new-wave: Babatunde Act 7 — DEV follow-up (project_id = 5)
-- Applies to the Act 7 tiers already loaded by 2026-12-14-babatunde-act-7-dev.sql:
--   * sale start moved to Mon 12/21/26 12:00 PM ET
--   * new descriptions
--   * sale_end_at = NULL (open-ended wave; hides the countdown timer)
--   * shared perks first (1-3) so the two cards line up; sort_order is set explicitly, safe to re-run

BEGIN;

UPDATE tiers SET description = 'Physical + Digital ($395 Value)', sale_end_at = NULL,
                 sale_start_at = '2026-12-21 17:00:00+00'  -- Mon 12/21/26 12:00 PM EST
WHERE project_id = 5 AND name = 'Act 7' AND price = 199;

UPDATE tiers SET description = 'Digital Only ($300 Value)', sale_end_at = NULL,
                 sale_start_at = '2026-12-21 17:00:00+00'  -- Mon 12/21/26 12:00 PM EST
WHERE project_id = 5 AND name = 'Act 7' AND price = 149;

UPDATE tier_perks p SET sort_order = v.sort_order
FROM tiers t, (VALUES
  ('Share of royalties upon album release',              1),
  ('Name in Album Liner Notes (Priceless)',              2),
  ('5 yr free access to private community ($300 value)', 3),
  ('Exclusive Album Vinyl Variant ($50 value)',          4),
  ('Tunde Tea ($20 value)',                              5),
  ('Signed Poster ($25 value)',                          6)
) AS v(label, sort_order)
WHERE p.tier_id = t.id AND t.project_id = 5 AND t.name = 'Act 7' AND p.label = v.label;

COMMIT;

-- Verify:
SELECT t.id, t.description, t.price, t.sale_start_at, t.sale_end_at, p.sort_order, p.label
FROM tiers t JOIN tier_perks p ON p.tier_id = t.id
WHERE t.project_id = 5 AND t.name = 'Act 7'
ORDER BY t.price DESC, p.sort_order;
