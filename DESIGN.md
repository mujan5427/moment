# Design tokens — Inline-inspired theme (reference)

These color tokens are extracted from the live [Inline](https://inline.app) restaurant booking UI (computed CSS / CSS custom properties). They are a **visual reference** for moment: **one** chromatic brand color (orange), white surfaces, a restrained gray type scale, and green reserved only for overlap heatmap.

This is **not** a 1:1 clone of Inline branding, product chrome, or copy. Moment remains a lightweight scheduling poll (create → share → mark free days → heatmap). Use these values as a starting palette, not as a requirement to reproduce Inline’s layout.

**This file is the source of truth** for color semantics. **This PR is docs-only** — no components, Tailwind theme, or CSS change here. A follow-up implementation PR should apply the mapping below. The current UI still treats green as a second brand / generic success color in places this document now forbids.

Source: Inline booking page (`--primary`, `--primary-text`, `--background`, `--secondary`, plus computed surfaces and muted text). Screenshots of the booking flow (selected time chip, Complete booking CTA, calendar) were used as visual confirmation.

---

## Color tokens

Authoritative hex values from computed styles / CSS vars on the live booking page. Approximate `rgba(0,0,0,α)` notes are for how the gray was observed on white, not extra tokens.

The **Moment** column is the locked product use. Inline’s `--secondary` green is a success/positive accent on their site; moment must **not** copy that role.

| Name | Hex | CSS var / source | Usage (Inline) | Moment |
| --- | --- | --- | --- | --- |
| Primary | `#FF850E` | `--primary` | Selected time chip (e.g. 17:30), **Complete booking** CTA | **Only brand / theme / intent color** — primary CTAs, selected calendar days (user picking), focus rings, `accent-color` |
| Primary text | `#FFFFFF` | `--primary-text` | Text / icon on primary fills | Text / icon on orange fills |
| Page background | `#FFFFFF` | `--background` | Page / body background | Page / body background |
| Card surface | `#FFFFFF` | computed | Cards, dialogs, booking panel | Cards, dialogs, drawers |
| Subtle surface | `#F5F5F5` | ≈ `rgba(0,0,0,0.04)` on white | Unselected chips, quiet well / wash | Unselected cells, name chips, quiet wells — **not** a second brand color |
| Text primary | `#000000` | computed | Headings, body, selected labels | Headings, body, confirmation status (“Moment created”) |
| Text muted 75% | `#404040` | ≈ `rgba(0,0,0,0.75)` on white | Secondary body, section labels | Secondary body, section labels, muted confirmation |
| Text muted 60% | `#666666` | ≈ `rgba(0,0,0,0.60)` on white | Helper copy, captions | Helper copy, captions |
| Text muted 45% | `#8C8C8C` | ≈ `rgba(0,0,0,0.45)` on white | Placeholder, disabled, reference IDs | Placeholder, disabled, reference IDs |
| Border | `#CCCCCC` | ≈ `rgba(0,0,0,0.20)` on white | Chip / control outlines | Inputs, chips, calendar grid |
| Divider | `#E6E6E6` | ≈ `rgba(0,0,0,0.10)` on white | Hairline rules between sections | Section rules, drawer separators |
| Orange dark | `#EA6510` | orange-400 accent | Pressed / hover-darker orange | Pressed / hover-darker orange (still brand, not a second hue) |
| Error | `#F22D00` | red-400 | Validation / destructive emphasis | Validation / destructive emphasis (unchanged) |
| Secondary / green | `#34C782` | `--secondary` | Success / positive accent | **Overlap / heatmap outcome only.** Not brand. Not generic success chrome. |

---

## Semantic mapping for moment

Locked product/UX direction — not a proposal. Implement in a follow-up PR; do not guess extra green or orange uses.

### Hierarchy

1. **Orange `#FF850E` is the only brand / theme / intent color.** Primary CTAs, selected calendar days (the user picking dates), focus rings, and `accent-color`. One strong chromatic brand color.
2. **Green `#34C782` is reserved only for overlap / heatmap outcome.** Unanimous / most / some intensity ramp on the *result* calendar, and optionally the “Works for everyone” date pills (those are the same unanimous dates). Do not use green as a second brand color elsewhere.
3. **Neutrals carry success chrome and lists.** Confirmation text, copy toasts, and participant name chips use ink / muted ink / subtle surfaces. Overusing green washes fights the orange theme and makes the brand color unclear.
4. **Error stays `#F22D00`.** Validation and failed actions only.

### Role → token

| Moment role | Token | Hex | Notes |
| --- | --- | --- | --- |
| Primary CTA | Primary + primary text | `#FF850E` / `#FFFFFF` | Create Moment, Submit availability, copy-link primary button |
| CTA pressed / hover | Orange dark | `#EA6510` | Darker orange on press; keep white label |
| Selected calendar day (user picking) | Primary + primary text | `#FF850E` / `#FFFFFF` | Create/submit calendars only — the user’s chosen dates, not result heatmap cells |
| Focus ring / `accent-color` | Primary | `#FF850E` | `focus-visible` rings and browser `accent-color`; same brand orange |
| Unselected day cell | Subtle surface + text primary | `#F5F5F5` / `#000000` | Quiet fill, not a competing color |
| Out-of-range / disabled day | Text muted 45% | `#8C8C8C` | Low contrast, not interactive |
| Heatmap — unanimous | Secondary / green | `#34C782` | Strongest “everyone is free” fill on the **result** calendar; black label if white fails contrast |
| Heatmap — most / some | Green tints on white | derived from `#34C782` | Intensity ramp (mix toward white). Keep the green family. Never paint overlap cells orange. |
| Heatmap — empty | Subtle surface | `#F5F5F5` | Neutral empty cell |
| “Works for everyone” date pills (optional) | Secondary / green | `#34C782` | Allowed only because these pills **are** the unanimous heatmap dates. Do not green-wash the surrounding card, eyebrow, or page chrome. |
| Page / card | Page background, card surface | `#FFFFFF` | Light-only for MVP |
| Muted labels | Text muted 75% / 60% / 45% | `#404040` / `#666666` / `#8C8C8C` | Titles vs helpers vs placeholders |
| Borders | Border | `#CCCCCC` | Inputs, chips, calendar grid |
| Dividers | Divider | `#E6E6E6` | Section rules, drawer separators |
| Error | Error | `#F22D00` | Form errors, failed copy |
| “Moment created” status text | Text primary or muted 75% | `#000000` / `#404040` | **Not** success green |
| Copy toast (“已複製連結”) | Neutral surface | ink, or a subtle dark/light neutral | **Not** a green fill. Dark ink + white text, or surface/subtle + ink with a quiet ring, are fine. |
| Available participant name chips (day detail) | Subtle + ink | `#F5F5F5` / `#000000` | Same chip language as other lists (subtle + ink / muted ink). **Not** success-wash green. |

There is **no generic Success → green** mapping. Confirmation is typography and neutral surfaces. Green on toasts, status lines, or name lists reads as a second theme color and washes out orange.

Keep orange for **intent** (I pick this / I submit / focus) and green for **overlap outcome** (the group heatmap). Mixing both at full saturation on the same calendar, or scattering green chrome around orange CTAs, will fight for attention.

---

## Usage notes (light, mobile-first)

- **One brand color.** Orange is the only theme / intent color. If a control is not a primary action, a user-selected day, a focus ring, or `accent-color`, it should not be orange — and it should not be green either unless it is overlap heatmap (or the optional unanimous date pills).
- **Green is overlap, not success.** Reserve `#34C782` and its tints for the result calendar intensity ramp (unanimous / most / some) and, optionally, those unanimous date pills. Do **not** use green for “Moment created”, the copy toast, available-name chips, or other non-overlap chrome. Extra green washes compete with orange and make the brand color unclear.
- **Surfaces stay white.** Page, cards, and dialogs are `#FFFFFF`. Use `#F5F5F5` only as a quiet wash (unselected cells, name chips, inset wells), not as a second brand color.
- **White text on primary.** `#FFFFFF` on `#FF850E` (and on `#EA6510` when pressed). Do not put muted gray on orange fills.
- **Type hierarchy via the muted scale**, not extra colors: `#000000` → `#404040` → `#666666` → `#8C8C8C`.
- **Hairlines, not heavy boxes.** `#E6E6E6` between sections; `#CCCCCC` on interactive outlines.
- **Tap targets / mobile-first.** Booking UI chips and the full-width Complete booking bar are generous; moment calendars and CTAs should stay easy to hit on a phone (comfortable padding, full-width primary button on small viewports).
- **Docs-only in this change.** This file is the source of truth for a follow-up implementation PR. Do not restyle components, CSS variables, or Tailwind `@theme` here.

---

## Out of scope

- No theme CSS variables, Tailwind `@theme`, or component class changes in this PR.
- No Inline logo, wordmark, or booking-flow layout.
- Dark mode is unspecified; these tokens assume a light canvas.
