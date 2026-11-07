---
description: Generate the SQL to launch a new wave (tiers + tier_perks) for review. Never runs it.
argument-hint: <raw wave details> | promote <tiers.csv> <tier_perks.csv>
---

# /new-wave

Generate a single, reviewable SQL script that launches a new wave. Ian reviews it and runs it himself in the
Supabase SQL editor. **You never execute SQL, never query the database, and never read `.env` files or use
service-role keys.** Your only outputs are the script file and a short summary.

Input: $ARGUMENTS

## Modes

- **Create** (default): raw wave details → script for the environment Ian names (dev or prod).
- **Promote**: `promote <tiers.csv> <tier_perks.csv>` → takes the final rows exported from dev (after Ian's
  manual tweaks) and produces the equivalent prod script. The CSV values are final: copy labels, descriptions,
  prices, flags, sort orders, categories, and timestamps exactly. Do not "fix" wording.

## Reference data

| Project | Dev project_id | Prod project_id |
|---|---|---|
| Babatunde (Tunde) | 5 | 2 |

For any other project, check CLAUDE.md. If the ID is still unknown, put `<PROJECT_ID>` in the script and include
`SELECT id, project_title, status FROM projects;` for Ian to look it up. Never guess an ID.

Known `tier_perks.category` values: `Physical`, `Digital`, `Community`, `General`, `Recognition`,
`Exclusive Content`. If a perk doesn't fit, pick the closest and say so. Warn about unknown categories, but
don't block on them.

## Gather inputs (create mode)

Required: environment (dev/prod), project, and for each tier: `name`, `description`, `price`, perks, plus the sale
start/end shared by all tiers in the wave (or set per tier). If anything required is missing or ambiguous, ask
once, listing every gap together, before generating anything.

Defaults (state them in the summary):
- `total_slots`: `NULL` (unlimited)
- `status`: `'active'`. The card stays locked until `sale_start_at`.
- `is_exclusive`: as Ian specifies. If he doesn't say, ask; don't default.
- `sort_order`: input order starting at 1. A headline perk Ian wants listed first on one tier only (e.g. an
  in-person add-on) gets `0`.

A wave can have several tiers. They may share the same `name` (e.g. "Act 6"), told apart by `description` and
price. The page renders 2+ active tiers side by side, highest price on the left, with the compact donate card
below. Warn if two tiers share both name and description.

## Timezones

Ian gives times in ET or PT. Convert each one to an explicit timestamp with the correct offset **for that date**,
checking whether DST is in effect (US DST ends the first Sunday in November and starts the second Sunday
in March). Write timestamps in UTC (`'2026-11-03 17:00:00+00'`), and put the local time in a comment beside
each one. If Ian gives a duration ("48 hours later"), compute the end from the start.

## Script shape

One transaction. It always closes the project's currently active tier(s) and inserts the new wave as active.
Waves are not sold back to back, so closing the previous wave at load time is intended.

```sql
-- /new-wave: <Project> <Wave name> — <ENV>
-- Sale: <local start> → <local end>  (<UTC start> → <UTC end>)
-- Tiers: <name / description / price> for each

BEGIN;

-- 1. Close the currently active wave. Keep its recorded end time if that has already passed.
UPDATE tiers
SET status = 'closed',
    sale_end_at = LEAST(COALESCE(sale_end_at, now()), now())
WHERE project_id = <id> AND status = 'active';

-- 2. One block per tier
WITH t AS (
  INSERT INTO tiers (project_id, name, description, price, status, sale_start_at, sale_end_at, total_slots)
  VALUES (<id>, '<name>', '<description>', <price>, 'active', '<start UTC>', '<end UTC>', NULL)
  RETURNING id
)
INSERT INTO tier_perks (id, tier_id, label, is_exclusive, sort_order, created_at, category)
SELECT gen_random_uuid(), t.id, v.label, v.is_exclusive, v.sort_order, now(), v.category
FROM t, (VALUES
  ('<label>', <true|false>, <n>, '<category>')
) AS v(label, is_exclusive, sort_order, category);

COMMIT;

-- Verify (run after the script):
SELECT t.id, t.name, t.description, t.price, t.status, t.sale_start_at, t.sale_end_at, count(p.id) AS perks
FROM tiers t LEFT JOIN tier_perks p ON p.tier_id = t.id
WHERE t.project_id = <id>
GROUP BY t.id ORDER BY t.id DESC LIMIT 5;
```

Rules:
- Never include `tiers.id`, `tier_perks` IDs from a CSV, `created_at`, `claimed_slots`, `stripe_price_id`
  (checkout doesn't read it), or the legacy `perks` column. The database assigns IDs, so no `setval` fix is needed.
- Escape single quotes in labels and descriptions by doubling them (`'Tunde''s'`).
- Keep the `VALUES` rows aligned in columns so the script is easy to review.
- In promote mode, map each CSV `tier_id` to its own `WITH` block and swap in the prod `project_id`. Show
  Ian the dev → prod mapping in the summary.

## Save and report

Save to `sql/waves/<YYYY-MM-DD>-<project-slug>-<wave-slug>-<env>.sql` (date = sale start date). Create the folder
if needed. Don't modify any other file.

Then reply with:
1. The file path and the full script.
2. A summary table: tier | price | perks count | exclusive count | start (local) | end (local).
3. Assumptions and warnings: defaults applied, category guesses, duplicate name+description, DST notes.
4. Pre-launch checklist:
   - `projects.status` must be `'Fundraising'` or the page shows the hero only.
   - Until `sale_start_at`, the new cards show "Closed", which is expected.
   - Pages already open need a reload to see newly inserted tiers.
   - Cards don't close themselves at `sale_end_at`. Close the tiers by hand after the sale, or the next
     `/new-wave` run will close them.
   - KIT tag: buyers get `inertia_buyer_<slug of tiers.name>`, created in KIT on first purchase. Tiers sharing a
     name share the tag, so the tier name *is* the tag name — choose it deliberately.
   - For dev: if Ian will tweak the rows by hand, remind him to export `tiers` and `tier_perks` as CSV afterward
     and run `/new-wave promote` for prod.
