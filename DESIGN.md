# Inertia — Design System

The source of truth for how Inertia looks. It documents the system that already exists in code
(`src/app/globals.css`, `src/lib/colors.ts`, `src/components/ui/`) and in the brand press kit
(`Inertia Press Kit/Inertia Colors.png`, `Typography.png`, logo files).

If code and this file disagree, see **Open questions** at the end before "fixing" either one.
Engineering rules (Tailwind v4 bugs, data layer, workflow) stay in `CLAUDE.md`.

---

## 1. Character

Inertia funds independent music. The look is a **dark stage**: black space, a single light source
(the spotlight gradients), and the artist's own color as the accent. The platform stays quiet so the
artist can be loud.

- **Dark only.** The app ships with `class="dark"` on `<html>` and a black body. Light-mode tokens
  exist in `:root` but are not a supported theme.
- **Square, not soft.** Buttons and inputs are `rounded-none`. Cards and containers use 12px.
- **One accent per screen.** On a project page the accent is the artist's color, and so it is on
  `/artist/dashboard`, because that page is about one project; elsewhere it is Inertia teal. Orange (copper) is the secondary brand color, not a second accent fighting the first.
- **White is the primary action.** The primary button is white with black text and turns teal on hover.

---

## 2. Color

### Core palette (press kit)

| Name   | Hex       | Role                                                    |
|--------|-----------|---------------------------------------------------------|
| Black  | `#000000` | Page background                                         |
| White  | `#ffffff` | Primary text, primary button, strong borders            |
| Teal   | `#3e958e` | Brand accent: hover, focus, active, success, fallback project accent |
| Orange | `#e18d46` | Secondary brand color ("copper"): spotlights, brand moments |

### Scales

Each scale runs 50 (lightest) → 900 (darkest). Available as Tailwind utilities (`bg-gray-900`,
`text-teal-500`, `border-orange-600`…) and in JS as `COLOR.*` from `src/lib/colors.ts`.

| Step | Gray      | Teal      | Orange    |
|------|-----------|-----------|-----------|
| 50   | `#dbdddd` | `#d8eae8` | `#f9e8da` |
| 100  | `#c3c7c7` | `#bfdcd9` | `#f5d9c1` |
| 200  | `#a5abaa` | `#9ecac6` | `#f0c6a2` |
| 300  | `#888f8e` | `#7eb8b4` | `#ebb384` |
| 400  | `#6a7372` | `#5ea7a1` | `#e6a065` |
| 500  | `#4c5756` | `#3e958e` | `#e18d46` |
| 600  | `#3f4948` | `#347c76` | `#bb763a` |
| 700  | `#333a39` | `#29635f` | `#965e2f` |
| 800  | `#262c2b` | `#1f4b47` | `#714723` |
| 900  | `#0f1111` | `#0c1e1c` | `#2d1c0e` |

### Semantic tokens (dark mode — what components should reference)

| Purpose            | Token                        | Value     |
|--------------------|------------------------------|-----------|
| Page background    | `--color-bg-100`             | `#000000` |
| Raised surface     | `--color-bg-200`             | `#0f1111` |
| Higher surface     | `--color-bg-300`             | `#262c2b` |
| Text, primary      | `--color-text-100`           | `#ffffff` |
| Text, secondary    | `--color-text-200`           | `#ededed` |
| Text, muted        | `--color-text-300`           | `#c3c7c7` |
| Border, soft       | `--color-border-soft`        | `#3f4948` |
| Border, default    | `--color-border-default`     | `#888f8e` |
| Border, strong     | `--color-border-strong`      | `#ffffff` |
| Focus ring         | `--color-border-focus`       | `#bfdcd9` |
| Error border       | `--input-border-error`       | `#cc1515` |
| Error text         | `--input-text-error`         | `#ff8383` |
| Success / funding  | `BRAND.green`, `brand-green` | `#22C55E` |

Component-level tokens (`--card-*`, `--wave-*`, `--milestone-*`, `--perks-*`, `--hero-*`,
`--accordion-*`, `--badge-*`, `--progress-*`, `--carousel-*`, `--callout-*`, `--input-*`,
`--interactive-*`) live in `globals.css`. Prefer them over raw values when building those components.

### How to use color in code

- **Tailwind:** `brand-*` utilities (`bg-brand-copper`, `text-brand-teal`, `bg-brand-darker`) or the
  scales (`bg-gray-900`). For semantic tokens, always wrap in `var()`: `bg-[var(--card-bg)]`.
- **JS / inline styles:** `BRAND.*`, `COLOR.*` or `BG.*` from `src/lib/colors.ts`.
- **Never** hardcode brand hex in `.tsx`, and never use `[#hex]` arbitrary values for brand colors.
- **Approved hardcoded hex** (Tailwind v4 can't infer color from CSS vars in these spots):
  `#0f1111` dark surface, `#3f4948` dark border, `#bfdcd9` focus ring, `#ff8383` error text.
  Ask before adding any other.

### Color roles — what each color is *not* for

- **Teal** is for action, focus and success. It is not a nav-selection highlight (use `bg-white/10`)
  and not a color for money amounts (amounts are white).
- **Green `#22C55E`** is functional only (funding progress / confirmation), not decoration.
- **Orange** is for brand atmosphere (spotlights, image overlays), not for buttons or links.

### Project accent (artist color)

Every project page sets the artist's color on `<main>`:

```tsx
<main style={{ '--color-project-accent': project.project_colors?.[0] }}>
```

Children read it directly, with teal as the fallback:

```css
var(--color-project-accent, var(--color-bg-teal))
```

Never pass it through an intermediary token defined in `:root`. Those resolve at the root and can't
see the inline value. (The existing `--card-border-accent`, `--hero-fill` etc. work only because each
component re-declares the full `var(...)` chain.)

`/artist/dashboard` also uses the artist's color, because the page is about one project. It sets the
same variable on the outer `<div>` in `page.tsx` (the layout doesn't know the project), with no hex
fallback: when a project has no colors, children fall back to teal. There it drives the progress fill,
the `Fundraising` badge border, the project name, button hover and focus fills/borders, the loading
spinner and the footer glow. The focus ring stays `#bfdcd9`.

The footer renders in the root layout, outside the page, so it can't see the variable on that `<div>`.
`ProjectAccent` (`src/components/dashboard/ProjectAccent.tsx`) also sets it on the document root while
the dashboard is open and removes it on leaving. The inline style stays so the page content has the
right color on first paint.

`Button` defaults to teal for hover and focus, so pages that use the artist's color override it at the
call site through `className`, writing out the full `var(--color-project-accent,var(--color-bg-teal))`
chain. Don't change `button.tsx` for this.

Accent drives: active wave border, progress fill, perk/callout icon backgrounds, completed milestones,
carousel active dot.

---

## 3. Backgrounds & gradients

From the press kit. Available as Tailwind utilities (`bg-teal-spotlight-top`…) and as `BG.*` in JS.

| Name                  | Use                                       |
|-----------------------|-------------------------------------------|
| Teal spotlight, top   | Light falling from above: hero / page top |
| Teal spotlight, bottom| Glow rising from below: section endings   |
| Orange spotlight, top | Warm variant of the top light             |
| Orange spotlight, bottom | Warm variant of the bottom glow        |
| Artist spotlight      | Same shape, using the project accent color |
| Image background      | Photo with orange→teal overlay fading to black |
| Artist background     | Artist photo fading to black              |

Every spotlight fades to pure black. A top spotlight is centered at the top edge (`at 50% 0%`); a
bottom one is centered below the box (`at 50% 116.83%`) so the glow rises from the bottom edge. The four spotlight utilities are defined but not yet used by any
component. The artist spotlight is inline in `ProjectHero.tsx` (`textPanelGradient`, project accent,
lighting from the top); the artist background has no code utility yet.

---

## 4. Typography

### Families

| Role                       | Family          | Token            | Loaded in                                  |
|----------------------------|-----------------|------------------|--------------------------------------------|
| Headings, buttons, display | MADE Outer Sans | `font-heading`   | `localFont()` in `layout.tsx`, files in `public/fonts/` (commercial license) |
| Body, inputs, UI text      | Albert Sans     | `font-body`      | `localFont()` in `layout.tsx`, files in `public/fonts/`, weights 400 and 600 |

MADE Outer Sans file weights: Regular 400, Medium 500, Bold 600, Black 700.

### Headings (MADE Outer Sans, line-height 120%)

| Level | Desktop | Mobile | Tailwind (hardcoded px — see CLAUDE.md Tailwind bugs) |
|-------|---------|--------|---------------------------------|
| H1    | 80px    | 48px   | `text-[48px] md:text-[80px]`    |
| H2    | 48px    | 32px   | `text-[32px] md:text-[48px]`    |
| H3    | 40px    | 24px   | `text-[24px] md:text-[40px]`    |
| H4    | 32px    | 20px   | `text-[20px] md:text-[32px]`    |
| H5    | 20px    | 18px   | `text-[18px] md:text-[20px]`    |
| H6    | 18px    | 16px   | `text-[16px] md:text-[18px]`    |

Section headings on the project page: `text-[20px] md:text-[32px]` (H4 scale).
Weight: **500** (Medium, `font-medium`) for headings and buttons. This is a deliberate decision
(2026-12-08): the press kit says 600, but the shipped UI uses 500, and 500 is the standard.
Don't "correct" it to 600.

### Body (Albert Sans, line-height 150%)

| Style    | Desktop | Mobile | Weights      |
|----------|---------|--------|--------------|
| Large    | 20px    | 18px   | 400, 600     |
| Base     | 18px    | 16px   | 400, 600     |
| Small    | 14px    | 14px   | 400, 600     |
| Smallest | 12px    | 12px   | 400, 600     |

Base body is 18px on desktop. Inputs use 18px too.

For 600 body text use `font-[600]`. The theme sets `--font-weight-semibold` to 500, so `font-semibold`
(like `font-medium`) resolves to 500, and Albert Sans only loads 400 and 600: it renders as regular.

### Interactive (MADE Outer Sans, line-height 120%)

| Button | Desktop | Mobile |
|--------|---------|--------|
| Large  | 18px    | 16px   |
| Base   | 16px    | 14px   |
| Small  | 14px    | 12px   |

The `Button` component currently uses the desktop size at every breakpoint.

### Rules

- Font sizes are **hardcoded px** in Tailwind classes, never `text-[var(--font-size-*)]`
  (Tailwind v4 emits `color:` for that).
- Money and counts use body font; there is no monospace face in the system.

---

## 5. Spacing & layout

### Scale (4px base)

`--spacing-{n}` = n × 4px for 0–10, then 12 (48), 14 (56), 16 (64), 18 (72), 20 (80), 22 (88),
24 (96), 26 (104), 28 (112), 30 (120). Use as `p-[var(--spacing-5)]`.

### Page patterns

| Pattern                 | Value                                                  |
|-------------------------|--------------------------------------------------------|
| Project-page section    | `py-[var(--spacing-12)] md:py-[120px]`, `px-[var(--spacing-5)] md:px-[96px]` |
| Fixed-nav clearance     | `pt-[96px] md:pt-[120px]`                              |
| Navigation              | Fixed; full-width on mobile, 600px floating pill on desktop, 16px from top |
| Auth / form card width  | `max-w-[560px]`                                        |
| In-app hub (`/account`) | `container mx-auto px-4 py-12 max-w-7xl`, `grid md:grid-cols-4 gap-8` (sidebar 1, content 3) |

### Radius

| Element                         | Radius |
|---------------------------------|--------|
| Buttons, inputs, selects, textarea | 0 (`rounded-none`) |
| Cards, accordions, callouts, sidebar | 12px |
| Badges, alerts                  | 4px    |
| Progress bars                   | fully round (100px) |

---

## 6. Components

All in `src/components/ui/` unless noted.

### Button — `button.tsx`
Square, MADE Outer Sans, weight 500, 150ms color transition.

| Variant   | Rest                          | Hover / focus                    |
|-----------|-------------------------------|----------------------------------|
| `primary` | White bg, black text          | Teal bg, black text              |
| `border`  | Transparent, 2px white border, white text | Teal border           |
| `link`    | White text, 2px white underline | Teal underline                 |
| `ghost`   | Transparent                   | `bg-white/10`                    |

Focus-visible: 2px ring in `--color-border-focus` (`#bfdcd9`), 4px offset.
Disabled: gray-200 bg / gray-600 text.
Sizes: `sm` 14px (12×8 padding), `default` 16px (20×12), `lg` 18px (20×16).
`default` and `outline` variants are legacy aliases; use `primary` and `border` in new work.

### Input — `input.tsx` (also Select, Textarea)
Square, 12px padding, Albert Sans 18px.
Rest: `#0f1111` bg, 1px `#3f4948` border. Active: black bg, white border.
Keyboard focus: 2px `#bfdcd9` border. Error (`aria-invalid`): `#cc1515` border, `#ff8383` text.
Select chevron: Material Symbol `keyboard_arrow_down`, 24px. Textarea: `resize-none`, min 180px tall.

### Cards
- **Standard dark card:** `#0f1111` bg, 1px `#3f4948` border, 12px radius, 20px padding
  (32px for large). Text white / `#ededed` / `#c3c7c7`.
- **Accent card** (active wave, highlighted): same, border in project accent.
- **AuthCard** (`auth-card.tsx`): standard dark card centered on black, 32px padding, max 560px,
  nav clearance built in.
- `DarkCard` (`card-dark.tsx`) is a thin wrapper around `Card` and matches the standard dark card
  surface, border and radius. `Card`'s built-in padding is 24px.
- **Card title:** a real `<h2>`, `font-heading font-medium text-[20px] text-white`.
- `regularCardStyle` / `gradientCardStyle` (`src/lib/cardStyles.ts`) are still the pre-reskin card
  styles. See Open questions.

### Stat tiles
Set by `/artist/dashboard`. Several tiles share one standard dark card; a tile has no surface of its own.
- **Label:** body 14px, `--color-text-300`, sentence case, above the value.
- **Value:** body `font-[600]`, `text-[20px] md:text-[32px]`, line-height 1.2, white. Money and counts
  are never copper, teal or the accent. The `$` sits inline at the same size and color.
- **Layout:** left-aligned at every breakpoint. Stacked below `lg`, three columns from `lg`, separated
  by 1px `--card-border-default` dividers. The money column sizes to its content so large amounts
  don't overflow.
- No icons and no filler captions.

### Table — `table.tsx`
Set by `/artist/dashboard`. The defaults carry the style, so don't restyle cells one by one. The table
sits directly in the card, with no bordered wrapper of its own.
- **Header cells:** body 14px, weight 400, `--color-text-300`, no background.
- **Body cells:** body 16px, `--color-text-200`. Use `text-white` for the row's key values (names,
  money, counts) and add `font-[600]` for the main amount.
- **Rows:** 1px `--card-border-default` divider, `bg-white/5` on hover. Header and empty rows use
  `hover:bg-transparent`.
- **Currency:** `en-US`. Totals and prices keep two decimals. Individual contributions show whole
  dollars, rounded for display only; exports stay exact. Funding goals are whole dollars.
- **Dates:** `en-US`, short month ("Dec 8, 2026").
- **Empty:** one centered full-width row, `--color-text-300`. A failed load shows error text
  (`#ff8383`, `role="alert"`), never the empty row.
- **Narrow screens:** cells don't wrap; the table scrolls horizontally in its container.

### Other components
Accordion (12px, `#3f4948` border → white when expanded), Badge (4px, gray-300 border, teal
highlight), Alert (4px, translucent dark), Progress (8px track, `white/20`, accent fill), Carousel
controls (16px dots, white-bordered arrows), TextCallout (accent icon circle, black icon).

### Forms
`noValidate`, per-field `errors` object, `validate()` before the API call, `aria-invalid` on every
input, error text `text-[#ff8383]`, a teal alert box replaces the form on success, API errors go to
`errors.general`.

---

## 7. Iconography & imagery

- **Icons:** Material Symbols **Rounded** (`material-symbols` package). Markup:
  `<span className="material-symbols-rounded">arrow_forward</span>`. Size icons with font-size.
  Material Symbols is the house set (26 files). `lucide-react` is still used in 14 files, mostly
  older surfaces; prefer Material Symbols in new and reskinned work.
- **Logo:** INERTIA wordmark, in `Inertia Press Kit/`: Black, White and Teal, each Default and
  Underline. On the dark UI use White or Teal. The navigation carries the logo; pages don't repeat it.
- **Photography:** artist-first, low-key, dark backgrounds, faded to black at the edges so it sits
  on the stage.

---

## 8. Motion

Restrained. Color transitions on interactive elements at **150ms**. Carousels slide with
`translateX`. No decorative animation, parallax or entrance effects.

---

## 9. Accessibility

- Every interactive element has a visible keyboard focus state (`#bfdcd9` ring or border).
- Forms mark invalid fields with `aria-invalid` and show text, not only color.
- Muted text is `#c3c7c7` minimum on black; don't go darker for readable copy.
- Viewport allows zoom up to 3×.

---

## 10. Open questions

Inconsistencies found while writing this file. Each needs a decision before changing code.

1. ~~Heading weight~~ **Decided 2026-12-08:** 500 (Medium), as implemented. See Typography.
2. ~~Teal spotlight bottom is orange~~ **Fixed 2026-12-08:** `bg-teal-spotlight-bottom` and
   `BG.tealSpotlightBottom` now use teal `#3e958e`, centered below the box so the glow rises from the
   bottom. `bg-orange-spotlight-bottom` / `BG.orangeSpotlightBottom` got the same position fix.
   The press kit's CSS captions still carry the old copy-paste values; trust the kit images.
3. ~~`brand-teal-selected` disagrees~~ **Fixed 2026-12-08:** Tailwind `--color-brand-teal-selected`
   was `#4A6B68`, a leftover from the pre-rebrand palette (old teal `#64918E`, old copper `#CB945E`)
   that commit fc3ba1a missed. It now matches `BRAND.tealSelected`: teal-600 `#347c76`.
4. **Old card styles.** `cardStyles.ts` predates the reskin and doesn't match the `#0f1111` /
   `#3f4948` card pattern. `DarkCard` was fixed in the `/artist/dashboard` reskin and now matches it.
5. **Light-mode focus ring.** `:root` uses `#9ecac6`, `.dark` uses `#bfdcd9`. Only matters if light
   mode ever ships.
6. **shadcn defaults.** The shadcn `--background`, `--primary`, `--card`… tokens are still the stock
   slate values and are used by unreskinned components. Remaining reskin: only
   `/admin/invite`.
7. **Responsive button sizes.** The kit defines smaller mobile button text; `Button` doesn't apply it.
8. **Press kit labels** the orange swatch "Teal". Cosmetic, kit only.
