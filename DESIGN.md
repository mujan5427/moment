# Design tokens — Inline-inspired theme (reference)

These color tokens are extracted from the live [Inline](https://inline.app) restaurant booking UI (computed CSS / CSS custom properties). They are a **visual reference** for moment: **one** chromatic brand color (orange), white surfaces, a restrained gray type scale. The result heatmap is an **orange intensity ramp** of that same brand hue — not a second theme color.

This is **not** a 1:1 clone of Inline branding, product chrome, or copy. Moment remains a lightweight scheduling poll (create → share → mark free days → heatmap). Use these values as a starting palette, not as a requirement to reproduce Inline’s layout.

**This file is the source of truth** for color semantics. Implementation (Tailwind `@theme`, heatmap, unanimous pills) must match the mapping below.

Source: Inline booking page (`--primary`, `--primary-text`, `--background`, `--secondary`, plus computed surfaces and muted text). Screenshots of the booking flow (selected time chip, Complete booking CTA, calendar) were used as visual confirmation. Heatmap orange ramp and the unanimous star are Moment product choices, not copied from Inline.

---

## Color tokens

Authoritative hex values from computed styles / CSS vars on the live booking page. Approximate `rgba(0,0,0,α)` notes are for how the gray was observed on white, not extra tokens.

The **Moment** column is the locked product use. Inline’s `--secondary` green is a success/positive accent on their site; moment must **not** copy that role, and must **not** use it on the overlap heatmap either.

| Name | Hex | CSS var / source | Usage (Inline) | Moment |
| --- | --- | --- | --- | --- |
| Primary | `#FF850E` | `--primary` | Selected time chip (e.g. 17:30), **Complete booking** CTA | **Only brand / theme / intent color** — primary CTAs, selected calendar days (user picking), focus rings, `accent-color`. Also the **unanimous heatmap fill** (black label — see mapping) |
| Primary text | `#FFFFFF` | `--primary-text` | Text / icon on primary fills | Text / icon on orange **intent** fills (CTAs, selected picking days). **Not** heatmap cell labels |
| Page background | `#FFFFFF` | `--background` | Page / body background | Page / body background |
| Card surface | `#FFFFFF` | computed | Cards, dialogs, booking panel | Cards, dialogs, drawers |
| Subtle surface | `#F5F5F5` | ≈ `rgba(0,0,0,0.04)` on white | Unselected chips, quiet well / wash | Unselected cells, name chips, quiet wells, heatmap empty cells — **not** a second brand color |
| Text primary | `#000000` | computed | Headings, body, selected labels | Headings, body, confirmation status (“Moment created”), **heatmap cell labels** (including unanimous) |
| Text muted 75% | `#404040` | ≈ `rgba(0,0,0,0.75)` on white | Secondary body, section labels | Secondary body, section labels, muted confirmation |
| Text muted 60% | `#666666` | ≈ `rgba(0,0,0,0.60)` on white | Helper copy, captions | Helper copy, captions |
| Text muted 45% | `#8C8C8C` | ≈ `rgba(0,0,0,0.45)` on white | Placeholder, disabled, reference IDs | Placeholder, disabled, reference IDs |
| Border | `#CCCCCC` | ≈ `rgba(0,0,0,0.20)` on white | Chip / control outlines | Inputs, chips, calendar grid |
| Divider | `#E6E6E6` | ≈ `rgba(0,0,0,0.10)` on white | Hairline rules between sections | Section rules, drawer separators |
| Orange dark | `#EA6510` | orange-400 accent | Pressed / hover-darker orange | Pressed / hover-darker orange (still brand, not a second hue) |
| Error | `#F22D00` | red-400 | Validation / destructive emphasis | Validation / destructive emphasis (unchanged) |
| Unanimous star | `#E23B32` | Moment-only | — | Warm red ★ on unanimous heatmap cells. Distinct from brand orange and from error `#F22D00` |
| Secondary / green | `#34C782` | `--secondary` | Success / positive accent | **Not used.** Do not paint heatmap, pills, toasts, or chrome with this green |

---

## Semantic mapping for moment

Locked product/UX direction — not a proposal. Do not reintroduce green as a heatmap or success color.

### Hierarchy

1. **Orange `#FF850E` is the only brand / theme / intent color.** Primary CTAs, selected calendar days (the user picking dates), focus rings, and `accent-color`.
2. **The result heatmap uses the same orange, as an intensity ramp mixed toward white.** Unanimous / most / some on the *result* calendar, and the “Works for everyone” date pills (those are the same unanimous dates). This is overlap **density**, not a second brand hue.
3. **Picking vs result are split by label color and badges, not by hue.** Selected picking days: orange fill + **white** label. Heatmap unanimous days: orange fill + **black** label + red ★. Partial days: lighter orange tints + dark orange ink + `n/total` badges.
4. **Neutrals carry success chrome and lists.** Confirmation text, copy toasts, and participant name chips use ink / muted ink / subtle surfaces.
5. **Error stays `#F22D00`.** Validation and failed actions only. The heatmap star `#E23B32` is not an error color.

### Role → token

| Moment role | Token | Hex | Notes |
| --- | --- | --- | --- |
| Primary CTA | Primary + primary text | `#FF850E` / `#FFFFFF` | Create Moment, Submit availability, copy-link primary button |
| CTA pressed / hover | Orange dark | `#EA6510` | Darker orange on press; keep white label |
| Selected calendar day (user picking) | Primary + primary text | `#FF850E` / `#FFFFFF` | Create/submit calendars only — the user’s chosen dates, not result heatmap cells |
| Focus ring / `accent-color` | Primary | `#FF850E` | `focus-visible` rings and browser `accent-color`; same brand orange |
| Unselected day cell | Subtle surface + text primary | `#F5F5F5` / `#000000` | Quiet fill, not a competing color |
| Out-of-range / disabled day | Text muted 45% | `#8C8C8C` | Low contrast, not interactive |
| Heatmap — unanimous | Primary + text primary | `#FF850E` / `#000000` | Strongest “everyone is free” fill on the **result** calendar. **Black label** (white fails contrast on this orange, and white-on-orange is reserved for picking / CTAs) |
| Heatmap — most / some / few | Orange tints on white | derived from `#FF850E` | Intensity ramp mixed toward white: most ≈ 42%, some ≈ 22%, few ≈ 12%. Dark orange ink on the tints. Keep the orange family |
| Heatmap — empty | Subtle surface | `#F5F5F5` | Neutral empty cell |
| Heatmap — unanimous star | Unanimous star | `#E23B32` | Warm red ★ on a white badge. Not error red, not brand orange |
| “Works for everyone” date pills | Primary + text primary | `#FF850E` / `#000000` | Same fill as unanimous heatmap cells. **Regular (not bold) type.** Do not wash the surrounding card, eyebrow, or page chrome |
| Page / card | Page background, card surface | `#FFFFFF` | Light-only for MVP |
| Muted labels | Text muted 75% / 60% / 45% | `#404040` / `#666666` / `#8C8C8C` | Titles vs helpers vs placeholders |
| Borders | Border | `#CCCCCC` | Inputs, chips, calendar grid |
| Dividers | Divider | `#E6E6E6` | Section rules, drawer separators |
| Error | Error | `#F22D00` | Form errors, failed copy |
| “Moment created” status text | Text primary or muted 75% | `#000000` / `#404040` | **Not** a chromatic success fill |
| Copy toast (“已複製連結”) | Neutral surface | ink, or a subtle dark/light neutral | **Not** a green or orange fill. Dark ink + white text, or surface/subtle + ink with a quiet ring, are fine |
| Available participant name chips (day detail) | Subtle + ink | `#F5F5F5` / `#000000` | Same chip language as other lists (subtle + ink / muted ink) |

There is **no generic Success → green** mapping, and **no Success → orange** mapping either. Confirmation is typography and neutral surfaces.

Keep **white-on-orange** for **intent** (I pick this / I submit / focus) and **black-on-orange plus badges** for **overlap outcome** (the group heatmap). Do not reintroduce `#34C782` on the result calendar or unanimous pills.

---

## Usage notes (light, mobile-first)

- **One brand hue.** Orange is the only chromatic theme color. Heatmap cells reuse that hue as a density ramp; they are not a second brand.
- **Picking vs heatmap.** White label = user selected this day. Black label + ★ / `n/total` = group overlap. Same fill can appear in both calendars; the label and badge carry the mode.
- **Green is unused.** `#34C782` is documented only as Inline’s source `--secondary`. Do **not** use it for heatmap, pills, “Moment created”, the copy toast, available-name chips, or other chrome.
- **Unanimous pills stay regular weight.** Date text in “Works for everyone” / 「大家都有空」 uses normal type, not semibold/bold.
- **Star is warm red `#E23B32`.** Small white badge, red star. Distinct from `#FF850E` and from error `#F22D00`.
- **Surfaces stay white.** Page, cards, and dialogs are `#FFFFFF`. Use `#F5F5F5` only as a quiet wash (unselected cells, name chips, inset wells), not as a second brand color.
- **White text on primary intent fills.** `#FFFFFF` on `#FF850E` (and on `#EA6510` when pressed) for CTAs and picking-calendar selected days. Heatmap cells use black / dark orange ink instead.
- **Type hierarchy via the muted scale**, not extra colors: `#000000` → `#404040` → `#666666` → `#8C8C8C`.
- **Hairlines, not heavy boxes.** `#E6E6E6` between sections; `#CCCCCC` on interactive outlines.
- **Tap targets / mobile-first.** Booking UI chips and the full-width Complete booking bar are generous; moment calendars and CTAs should stay easy to hit on a phone (comfortable padding, full-width primary button on small viewports).

---

## Out of scope

- No Inline logo, wordmark, or booking-flow layout.
- Dark mode is unspecified; these tokens assume a light canvas.
- Do not use Inline `--secondary` green `#34C782` in the Moment UI.
