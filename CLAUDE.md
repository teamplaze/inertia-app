# Inertia — Claude Code Project Brief

## Project
Music artist crowdfunding and fan membership platform (The Inertia Project).
Next.js 14 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui, Supabase. Deployed on Vercel.

Three proof-of-concept campaigns are complete or live: Twist It, Babatunde, Gold Steps.
The codebase is moving into a build phase.

## Current goals (build phase)
Focus: remove the biggest pain points that come up while a project is live. Admin inputs will eventually
get a UI, but that is not needed yet — do not build one.

1. **Smoother data entry for new waves.**
   - **Wave/perks side: done.** `/new-wave` (`.claude/commands/new-wave.md`) generates one reviewable
     SQL script per wave. It has two modes: create (raw input → dev or prod script) and promote (dev CSV export →
     prod script). Built Nov 2026. First live test: the next Babatunde wave. See "Wave rollout procedure".
   - **Budget/milestone side: still open.** `project_milestones` and `budget_line_items` are still
     hand-entered. Separate command/skill from `/new-wave`; blocked on the goal 4 budget audit.
2. **Email list management and sync.** Simplify the tag scheme, give every new wave a segment, then write
   an artist-facing guide to the tags and how to send with them. The per-wave buyer tag is already automatic
   (below).
   - **Per-tier buyer tags: done (Nov 2026).** Purchases get `inertia_buyer_<slug of tiers.name>` via
     get-or-create at purchase time (KIT is the source of truth; no schema change). Donations get
     `inertia_donation`. The old buyer_wave_1/2/3 and nonbuyer_wave_1/2 TagKeys/IDs are unused, so they're
     goal 4 cleanup candidates. Verified live against the Babatunde KIT account (test steps 3, 11, 12).
     A tag only exists after the tier's first purchase; it is not created at wave launch.
   - **Per-wave segment: open.** Nothing creates segments today. First check whether the KIT v4 API can
     create segments at all (unverified; they may be UI-only). If it can't, segments become a manual
     per-wave step documented in the artist guide.
   - **Scope question for the tag simplification:** only buyers get per-wave tags. Nonbuyer and waitlist
     signups are not tagged by wave; decide whether they should be.
   - **Provider adapter: later, separate item.** The provider-agnostic design ("Inertia Email & Audience
     System — Design") puts the audience in Supabase with an adapter per ESP. Not built: tagging currently
     calls KIT directly from `src/lib/emailSync.ts`. Move it behind the adapter when that's built.
   - `PROJECT_ARTIST_MAP` is `{ 2: 'babatunde', 4: 'goldsteps' }`. It keys on project ID alone and isn't
     environment-aware: a dev project whose ID is 2 or 4 syncs to the live KIT account, which is acceptable
     (dev emails are team-owned or fake). Dev Babatunde is project 5, which is unmapped, so test steps 8–10
     skip KIT; step 11 tests KIT tagging directly.
   - Gold Steps KIT tag IDs are real (commit 901c64e), not `-1`. Gold Steps KIT is now disabled via
     `kitEnabled: false` in `ARTIST_KIT_CONFIG`.
3. **Email sending flow: done.**
   - (a) Templates: **done.** Themed email templates are built and edited directly in Loops, which
     replaces the hand-built MJML → Loops upload flow.
   - (b) Automated DRIP: **done.** The `backerJoined` Day 2/4/7 Loops workflow is live (set up via the
     Loops connector) and replaces the hand-sent Profile & Discord campaigns.
4. **Database and codebase audit.** Collaborative: propose removals with evidence, and never drop a column
   or delete a file unilaterally. Known candidates:
   - `TierCard.tsx` is unused (replaced by `WaveCard`).
   - Budget tables (`budget_categories`, `budget_line_items`), `increment_tier_stats`, and the two
     migration directories.

### Suggested build order
1. ~~Wave rollout generator / `/new-wave`~~: done.
2. ~~DRIP automation (goal 3b)~~: done.
3. **Goal 2 as a chain:** simplify the tag scheme → per-wave segment (check whether the KIT API can create
   segments; else a manual step in the guide) → write the artist guide. Per-wave buyer tags: done.
   The provider adapter is a separate, later item.
4. Goal 4 budget audit → then build the budget/milestone entry command.
5. ~~Goal 3a (Loops templates)~~: done.

## Workflow rules
- For non-trivial changes, start with a read-only assessment: report findings, make no edits.
  Implement only after the findings are reviewed.
- Implementation work uses exact field/column names, and respects any file exclusions given.
- Final gate before reporting done: `npx tsc --noEmit` must pass.
- Never assume the production schema matches dev. Check before shipping anything that needs new columns.

## Hard rules
- Never hardcode brand palette hex values in .tsx files — use BRAND.* (JS) or brand-* utilities (Tailwind).
- Never use Tailwind arbitrary values [#hex] for brand colors.
- Approved non-brand UI hex values (they exist because Tailwind v4 cannot infer color from CSS vars):
  #0f1111 (dark surface), #3f4948 (dark border), #bfdcd9 (focus ring), #ff8383 (error text).
  Do not introduce new hardcoded hex values beyond these without asking.
- BudgetBreakdown.tsx — removed. Replaced by MilestonesList.
- Textarea does not have a variant prop — use className for overrides.

## Design system
`DESIGN.md` (repo root) is the design source of truth: color roles, the project accent cascade,
typography, spacing, radius, component patterns and open design questions. Read it before building or
reskinning any UI. When a reskin settles a new pattern (e.g. stat tiles, tables), add it to `DESIGN.md`.
The rules below are the engineering side; if the two disagree, ask before changing either.

## Styling conventions
- Brand colors in JS/inline style contexts → BRAND.* from src/lib/colors.ts
- Brand colors in Tailwind → brand-* utilities (bg-brand-copper, text-brand-teal, etc.)
- Dark card surfaces → <DarkCard> from src/components/ui/card-dark.tsx
- Auth/dark form inputs → <Input variant="dark">
- Card style objects → regularCardStyle / gradientCardStyle from src/lib/cardStyles.ts

## Token locations
- src/lib/colors.ts — BRAND constants for all JS contexts
- src/globals.css — --color-brand-* for all Tailwind utilities
- src/components/ui/card-dark.tsx — DarkCard wrapper
- src/components/ui/input.tsx — Input CVA variants including "dark"
- src/lib/cardStyles.ts — regularCardStyle, gradientCardStyle

## Data layer

### Single source of truth
- All Supabase project queries go through src/lib/fetchProject.ts. Do not query `projects` directly in pages or components.
- src/app/[slug]/page.tsx and src/app/projects/[id]/page.tsx are thin wrappers (~22 lines each) around fetchProject. Keep them thin.

### Table and column conventions
- `projects`: id, created_at, artist_name, project_title (not `name`), project_image_url, funding_goal,
  current_funding, status, artist_profile_image_url, artist_bio, audio_preview_url, backer_count,
  artist_message_video_url, from_the_artist_message, slug, donation_link, spotify_artist_id,
  video_thumbnail_url, video_url, project_colors (array; first entry = accent), has_royalties, discord_invite_url
- `projects.status` is limited by the DB CHECK constraint `projects_status_check` to `Fundraising`, `Coming Soon`,
  `Completed` (migration record: supabase/migrations/20260920_normalize_project_status.sql, applied manually) and typed
  as `ProjectStatus` in src/types.ts. Use `ProjectStatus` instead of ad hoc string unions or casts.
- `profiles`: name column is `full_name` (not `display_name`)
- `tiers`: `name` holds the wave name (e.g. "Wave 1"); also `status` (constrained to `upcoming` / `active` / `closed`), `sale_start_at`, `sale_end_at`
- `tier_perks`: label, is_exclusive, sort_order, category (replaced the old flat `perks text[]` column)
- `contributions`: purchases — backer_email, tier_id, project_id, user_id, created_at
- `waitlist` table (partial unique indexes) + `waitlist_email_list` view
- `project_milestones`
- No generated Supabase types file exists in the repo; `projects` is typed by hand in src/types.ts.

### Rules
- After any CSV import with explicit IDs, fix the sequence:
  `SELECT setval(pg_get_serial_sequence('<table>', 'id'), (SELECT MAX(id) FROM <table));`
- Tier scheduling uses `sale_start_at` / `sale_end_at`, stored with explicit UTC offsets. New tiers are
  loaded as `active` by `/new-wave`; there is no auto-scheduler (see "Wave rollout procedure" and Open Issues).
- `has_royalties` (projects, default true) is data, not code. Never hardcode project IDs or artist names for it.
  Currently false for Twist It (slug: twist-it-video) and Gold Steps (slug: gold-steps-tour).
- `tiers.stripe_price_id`: confirmed unused — checkout and the webhook build everything inline via `price_data`
  and map a session back to a tier through `session.metadata.tierId`, never through a Stripe price. Stop creating
  a Stripe product/price and populating this column for new waves. Column itself is left in place for now
  (not dropped) in case something outside the repo still references old values.

## Wave rollout procedure

Run `/new-wave`. The full SQL template lives in `.claude/commands/new-wave.md`; don't duplicate it here.

### What the script does
One script, one transaction:
1. Close the project's currently active tier(s): `status = 'closed'`,
   `sale_end_at = LEAST(COALESCE(sale_end_at, now()), now())`.
2. Insert the new tier(s) as `'active'`, each with its `tier_perks`, via one `WITH ... RETURNING id` block per tier.

There is no separate flip step. Running the script ahead of launch is fine: waves aren't sold back to back,
so closing the prior wave at load time is intended. New tiers show "Closed" until `sale_start_at`; this is expected.

### Flow
`/new-wave` for dev → tweak by hand in dev if needed → export `tiers` + `tier_perks` CSV →
`/new-wave` promote → review → run in prod.

Project IDs: Babatunde dev = 5, prod = 2. Dev and prod tier IDs differ too.

### Rules
- Never insert `id` or `created_at`. Don't populate `stripe_price_id` (checkout doesn't read it). No `setval` needed.
- Timestamps in UTC with explicit offsets, converted with DST in mind (e.g. ET is `-04` during EDT, `-05` during EST).
- Multi-tier waves: 2+ active tiers render side by side (highest price left), with the compact donate card
  below. Tiers may share a name (e.g. "Act 6") and are told apart by description/price.
- A multi-item perk (e.g. a merch bundle) has no sub-bullet support in `WaveCard`; fold the contents into one label.
- `category` is free text. Only six values appear in the `PerksSection` explainer (`Inertia Perks`, `Physical`,
  `Events & Livestreams`, `Community`, `Exclusive Content`, `Recognition`); others still render in `WaveCard`.
- Pre-launch: `projects.status` must be `'Fundraising'`.
- Post-sale: cards don't close at `sale_end_at` on their own. Close them by hand or let the next `/new-wave`
  run close them. Open pages need a reload to see new tiers.

## Closing a project
1. Set `projects.status = 'Completed'` (the page shows the hero only) and set all its tiers to `status = 'closed'`.
2. Set `kitEnabled: false` for the artist in `ARTIST_KIT_CONFIG` (`src/lib/emailSync.ts`). Loops contacts are kept.
3. Optional: remove the artist's KIT API key from Vercel after deploying.
4. Leave the config and tag IDs in place; removing them is a goal 4 decision.

## Email and lifecycle sync

### Current architecture
- Loops.so — all transactional and post-purchase DRIP emails (Inertia-owned).
- KIT — broadcast ESP for artist campaigns (Inertia-managed on behalf of artists).
- src/lib/emailSync.ts — sync logic. `ARTIST_KIT_CONFIG` is the single source of truth for per-artist
  KIT API keys and tag IDs. Babatunde is configured with 11 tags plus per-tier buyer tags created at runtime;
  Gold Steps KIT is disabled (`kitEnabled: false`).
- Sync fires at four trigger points: sign-up, waitlist, purchase, profile completion.
- Sync state is tracked with the `email_sync_status` enum.
- Post-purchase DRIP (Babatunde): 3 emails (Day 2, 4, 7), triggered by the custom Loops event
  `backerJoined`, separate from the transactional receipt. Live.
- Email templates are themed and maintained in Loops; there is no MJML build step.

### API gotchas
- Loops: `userId` must be sent in the request body.
- KIT `applyTag`: subscriber ID goes in the URL path, not the body.
- Do not write `artistInterest` to KIT.

### Onboarding a new artist (current process)
1. Add an entry to ARTIST_KIT_CONFIG with `kitEnabled: true` and real KIT tag IDs, and map the project ID in
   `PROJECT_ARTIST_MAP`. Per-tier buyer tags need no setup; they're created in KIT on first purchase.
2. If the artist uses another ESP (Mailchimp, Beehiiv, Brevo…), migrate their list to KIT via CSV import.
   Do not build new per-ESP integrations — each one adds an API client, tag conventions, suppression logic, and maintenance.

### Under evaluation — do not build against these yet
- Loops stays the transactional/DRIP layer for now.
- Considering either partnering with additional email services or choosing a preferred partner the
  platform integrates with natively. OnPitch is the candidate being investigated for a tight integration.
- Goal: simplify the KIT tagging scheme and add a segment per new wave; per-wave buyer tags are already
  automatic (see Current goals, #2).
- Longer term: an in-house CRM layer in Supabase (contacts, segmentation, lifecycle state) with sending
  still delegated to external providers. Not viable until deliverability expertise or budget exists.

## Analytics and feature flags
- PostHog `purchase_completed` has two independent call sites for the same purchase:
  - Stripe webhook (src/app/api/webhooks/stripe/route.ts): server-side via `posthog-node`, production only,
    distinctId = userId ?? session.id, `source: 'webhook'`. Duplicate webhook deliveries are stopped upstream
    by the unique constraint on the contributions insert.
  - /success page (src/app/success/PurchaseCompletedEvent.tsx): client-side `posthog.capture`, `source: 'success_page'`,
    fires on every mount, so a page refresh fires it again.
  - Both include `stripe_session_id`, but nothing de-duplicates on it (see Open Issues).
- Feature flags live in src/lib/featureFlags.ts. `SHOW_SLOT_LIMITS` gates slot-limit display.

## Reskin status

### Complete
- Navigation, Footer, / (homepage)
- /projects/[id] (also served at /[slug]): ProjectHero, About (bio + artist-note accordion), MilestonesList,
  Support Levels (WaveCard + DonateCard, CountdownTimer, waitlist flow), PerksSection,
  Fan Stories, FAQSection (10 hardcoded Q&A)
- Auth pages: /sign-up, /login, /forgot-password, /reset-password
- /network, /account, /account/profile, /success
- /artist/dashboard. Users without artist or admin access are redirected to /.
- /admin/invite (artist invite page, src/app/admin/invite/page.tsx)

### Remaining
- None. Every page has been reskinned.

## Key patterns — reskin conventions

- `scrollbar-gutter` and the `data-scroll-locked` override in globals.css work as a pair; don't remove one without the other.

### AuthCard pattern (all auth + form pages)
Component: src/components/ui/auth-card.tsx
- Black full-screen bg, centered card
- Card: #0f1111 bg, 1px solid #3f4948 border, rounded-[12px], p-[var(--spacing-8)]
- max-w-[560px] default, overridable via className
- Top padding: pt-[96px] mobile / pt-[120px] desktop to clear fixed navigation
- No logo (navigation handles branding)

### Form pattern (all forms)
- noValidate on all <form> elements
- errors state object with per-field keys
- validate() function runs on submit before API call
- aria-invalid={!!errors.fieldName} on all inputs
- Error text: text-[#ff8383] hardcoded (not token — Tailwind v4 cannot infer color from CSS var)
- Success: teal alert box replaces form
- General API errors → errors.general

### Tailwind v4 known bugs — critical
1. text-[var(--font-size-*)] generates color: not font-size: — use hardcoded px instead:
   text-[32px] not text-[var(--font-size-h4)]
2. bg-[--token] without var() generates an empty rule — always use bg-[var(--token)]
3. text-[--token] (including text-[--color-text-*]) without var() generates an empty rule —
   always use text-[var(--token)] or hardcoded hex from the approved list
4. md:text-[var(--*)] responsive variants with CSS vars don't generate — use hardcoded px for all responsive font sizes
5. CLAUDE.md content is scanned as class candidates — keep `@source not "../../CLAUDE.md"` in globals.css

### Typography — heading sizes (hardcoded px)
- H2: text-[48px]
- H3: text-[40px]
- H4: text-[32px] desktop / text-[20px] mobile
- H5: text-[20px]
- H6: text-[18px] desktop / text-[16px] mobile
- Section headings: text-[20px] md:text-[32px]

### Icons
Material Symbols Rounded — installed via the `material-symbols` npm package, imported in globals.css.
Use class `material-symbols-rounded` with the icon name as text content.

### Section spacing (project page)
All sections: py-[var(--spacing-12)] md:py-[120px]
Horizontal: px-[var(--spacing-5)] md:px-[96px]

### Accent color cascade
Project accent set on <main> as inline style:
  style={{ '--color-project-accent': project.project_colors?.[0] }}
All child components reference directly:
  var(--color-project-accent, var(--color-bg-teal))
Never use intermediary tokens — they can't inherit the inline style cascade.

### Button component (src/components/ui/button.tsx)
Variants: primary, border, link, ghost, outline
Sizes: sm (14px), default (16px), lg (18px)
Primary: bg-[var(--interactive-bg-primary)] text-black
  hover: bg-[var(--interactive-bg-hover-primary)]
Border: border-2 border-white text-white
  hover: border teal text teal
All font sizes hardcoded px (not token)

### Input component (src/components/ui/input.tsx)
Dark surface: bg-[var(--input-bg-default)] #0f1111
Border: var(--input-border-default) #3f4948
Active: bg black, border white
Focus: border-2 #bfdcd9
Error: aria-invalid → red border + red text

### Select component (src/components/ui/select.tsx)
Fully restyled to dark design system
Chevron: Material Symbol keyboard_arrow_down 24px
18px Albert Sans, rounded-none
SelectContent: #0f1111 bg, dark border

### Textarea component (src/components/ui/textarea.tsx)
Dark surface matching Input
resize-none, min-h-[180px]
aria-invalid error state

### Commercial font
MADE Outer Sans commercial files in public/fonts/
4 weights: Regular(400), Medium(500), Bold(600), Black(700)
Loaded via localFont() in layout.tsx
CSS var: --font-made-outer-sans → --font-heading
Heading weight in use: 500. The base h1–h6 rule uses `--font-weight-semibold`, which is 500 despite its name;
components also add `font-medium` explicitly.

### Project page states
- Only projects with status `Fundraising` render the full page; every other status (`Coming Soon`, `Completed`) renders
  ProjectHero only. Gated by `isActiveFundraising` in src/app/projects/[id]/project-client-ui.tsx. ProjectHero's own
  funding UI is gated separately by `showFundingUI`.

### has_royalties flag
Column on projects table, default true. Read from data (see Data layer).
Controls the Inertia Perks description in PerksSection: false → omits the royalties mention.

### Fan Stories carousel rules
- 1-3 cards: static centered grid, no controls
- 4+ cards: carousel with CarouselControls
- Max 6 cards, randomized order via useMemo
- Mobile: single card full width, % translateX
- Desktop: fixed 394px cards, pixel translateX

### Homepage project cards
- 1-3 projects: static flex-row, flex-1 cards
- 4+ projects: carousel, 400px fixed cards
- Sort order: Fundraising → Coming Soon → Completed
- API: /api/projects/featured (no limit)

### In-app hub pattern (/account)
Not an AuthCard surface. Sidebar + content grid:
  container mx-auto px-4 py-12 max-w-7xl
  grid grid-cols-1 md:grid-cols-4 gap-8
Sidebar: col-span-1, #0f1111 bg, #3f4948 border, rounded-[12px], font-heading text-[20px] heading
Content: col-span-3, children

## Self-directed design decisions

These were made without a designer spec and are deliberate choices — do not revert mistaking them for placeholders.

### /account hub (2026-07-07)
- **Sidebar active state**: bg-white/10 — neutral on-dark tint; teal is reserved for actionable and
  success states, not nav selection highlights
- **Sort buttons**: variant="primary" active / variant="border" inactive — reuses existing button
  states, introduces no new patterns
- **Contribution amount color**: text-white — amount is factual display data; green/teal reserved for
  action confirmation, not financial values
- **Empty state (no contributions)**: icon + heading + subtext + CTA to /#featured-projects, inline in
  ContributionsTable; not extracted — two items too small to justify a shared component
- **Sidebar nav**: inline in layout.tsx — two links too few to justify a shared component
- **Profile card sections**: inline #0f1111 / #3f4948 style, not DarkCard — written before DarkCard was
  updated. DarkCard now has the same surface, border and radius (/artist/dashboard reskin), so new work can use it
- **Nav-clearance coupling**: pt-[96px] md:pt-[120px] is currently baked into AuthCard, so every AuthCard
  page gets it automatically. /account is the first non-AuthCard authenticated page to need clearance;
  /success, /artist/dashboard, and /admin/invite have the same need. Decision: apply locally per layout
  for now (pt-[96px] md:pt-[120px] on the outer container in account/layout.tsx, artist/dashboard/layout.tsx and
  admin/layout.tsx). With the reskin complete, all consumers are visible, so hoisting to a shared authenticated shell can
  now be decided; it has not been done.
  Current state: /account, /artist/dashboard and /admin/invite use the standard clearance; /success uses a
  flat pt-[120px] (no mobile variant).

### PerksSection (2026-07-09)
- **All six categories render unconditionally**: removed the `availableCategories.has(cat)` filter so
  CATEGORY_ORDER always renders in full regardless of which categories appear in tier_perks. Reasoning:
  the section is a platform-level explainer of what Inertia perk categories can include; per-project
  specifics live in the tier cards below. Consistent six-category layout also resolves the
  sparse-whitespace issue on projects with few perk categories, since md:py-[120px] was calibrated for
  three grid rows.
- **ALWAYS_SHOW removed**: was redundant once all six render unconditionally; "Inertia Perks" stays first
  by position in CATEGORY_ORDER.
- **Unknown-category warn**: tier_perks rows with a category outside CATEGORY_ORDER emit a console.warn in
  development naming the category and the tier(s) it came from. Silently skipped in production (no broken
  tile rendered).

## Open issues
- WaveCard: cards don't auto-close at sale_end_at, and newly inserted tiers need a page reload to appear.
  SQL to manually close: UPDATE tiers SET status='closed' WHERE sale_end_at < NOW() AND status='active'
- WaveCard: the two-card (multi-tier) layout is cramped at 768–1023px.
- Act 5 buyers and past donors were mis-tagged `buyer_wave_1` by the old fallback; needs a one-time KIT cleanup.
- Donors still also receive the general `buyer` tag.
- Focus ring color :root vs .dark mismatch (dark #bfdcd9, light #9ecac6 — confirm light value if light mode ships)
- Navigation mobile: further review may be needed
- `purchase_completed` can be double-counted: it fires from both the Stripe webhook and the /success page with no shared
  dedup key, and refreshing /success fires the client event again.
- /artist/dashboard: Total Backers reads `projects.backer_count`, but Total Raised sums `contributions`, so the two
  can drift.
- /artist/dashboard: the totals and the CSV export have no pagination and may undercount past Supabase's row cap
  (verify the project's setting).
- /artist/dashboard: donations count in Total Raised but have no Tier Performance row, so the tier totals don't
  add up to it.
- src/app/artist/dashboard/page.tsx queries `projects` directly instead of going through fetchProject.ts.
- Stripe webhook silently swallows RPC errors: `increment_tier_stats` and `increment_project_stats`
  (src/app/api/webhooks/stripe/route.ts, both via `.rpc()`) never check the returned `{ error }` — a
  failure logs nothing and the webhook still returns 200. `increment_project_stats` likely maintains
  `projects.current_funding`/`backer_count` (drives the public funding bar and dashboard total), so a
  silent failure there would let displayed funding drift from real contributions with no visibility.
  Neither function's body is in the repo (DB-only, both environments). Worth hardening (log on error,
  at minimum) as its own task — not a quick fix, since it touches the live payment path.
- Slot-limit feature (`SHOW_SLOT_LIMITS`, `tiers.total_slots`/`claimed_slots`, `increment_tier_stats`)
  confirmed fully dark today: flag is `false`, never enforced in checkout, no public-page reads. NOT a
  removal candidate — deliberately kept as foundation for a possible future limited-availability-perk
  feature (sales strategy work planned over the next few months). Do not drop these columns/function/flag
  without checking with Ian first. If revived: checkout currently does no sold-out check at all (only
  selects name/price/project_id), so enforcing a limit means adding that check, not just re-enabling the
  display flag; and the webhook's silent RPC failure (above) would need fixing before relying on
  `claimed_slots` for anything that gates a sale, since a failed increment would currently go unnoticed.
  Also: `Tier.total_slots` is typed as non-nullable `number` in src/types.ts but the wave rollout template
  allows `NULL` — fix when touching this.