# Design tokens — Inline-inspired theme (reference)

These color tokens are extracted from the live [Inline](https://inline.app) restaurant booking UI (computed CSS / CSS custom properties). They are a **visual reference** for a later moment MVP restyle: orange primary actions, white surfaces, and a restrained gray type scale.

This is **not** a 1:1 clone of Inline branding, product chrome, or copy. Moment remains a lightweight scheduling poll (create → share → mark free days → heatmap). Use these values as a starting palette, not as a requirement to reproduce Inline’s layout.

**This file is reference-only.** Do not auto-restyle the app in this PR. No components, Tailwind theme, or CSS should change until a dedicated visual-alignment task.

Source: Inline booking page (`--primary`, `--primary-text`, `--background`, `--secondary`, plus computed surfaces and muted text). Screenshots of the booking flow (selected time chip, Complete booking CTA, calendar) were used as visual confirmation.

---

## Color tokens

Authoritative hex values from computed styles / CSS vars on the live booking page. Approximate `rgba(0,0,0,α)` notes are for how the gray was observed on white, not extra tokens.

| Name | Hex | CSS var / source | Usage (Inline) |
| --- | --- | --- | --- |
| Primary | `#FF850E` | `--primary` | Selected time chip (e.g. 17:30), **Complete booking** CTA |
| Primary text | `#FFFFFF` | `--primary-text` | Text / icon on primary fills |
| Page background | `#FFFFFF` | `--background` | Page / body background |
| Card surface | `#FFFFFF` | computed | Cards, dialogs, booking panel |
| Subtle surface | `#F5F5F5` | ≈ `rgba(0,0,0,0.04)` on white | Unselected chips, quiet well / wash |
| Text primary | `#000000` | computed | Headings, body, selected labels |
| Text muted 75% | `#404040` | ≈ `rgba(0,0,0,0.75)` on white | Secondary body, section labels |
| Text muted 60% | `#666666` | ≈ `rgba(0,0,0,0.60)` on white | Helper copy, captions |
| Text muted 45% | `#8C8C8C` | ≈ `rgba(0,0,0,0.45)` on white | Placeholder, disabled, reference IDs |
| Border | `#CCCCCC` | ≈ `rgba(0,0,0,0.20)` on white | Chip / control outlines |
| Divider | `#E6E6E6` | ≈ `rgba(0,0,0,0.10)` on white | Hairline rules between sections |
| Orange dark | `#EA6510` | orange-400 accent | Pressed / hover-darker orange |
| Error | `#F22D00` | red-400 | Validation / destructive emphasis |
| Secondary / green | `#34C782` | `--secondary` | Success / positive accent |

---

## Suggested semantic mapping for moment

When moment later adopts this palette, map tokens to product roles rather than copying Inline widgets. Current MVP still uses Tailwind defaults (indigo selected days, emerald heatmap); the table below is a **proposal only**.

| Moment role | Token | Hex | Notes |
| --- | --- | --- | --- |
| Primary CTA | Primary + primary text | `#FF850E` / `#FFFFFF` | Create Moment, Submit availability, copy-link primary button |
| CTA pressed / hover | Orange dark | `#EA6510` | Darker orange on press; keep white label |
| Selected calendar day | Primary + primary text | `#FF850E` / `#FFFFFF` | Same language as Inline’s selected time chip |
| Unselected day cell | Subtle surface + text primary | `#F5F5F5` / `#000000` | Quiet fill, not a competing color |
| Out-of-range / disabled day | Text muted 45% | `#8C8C8C` | Low contrast, not interactive |
| Heatmap — unanimous | Secondary / green | `#34C782` | Strongest “everyone is free” fill; white or black text by contrast |
| Heatmap — partial | Green tints on white | derived from `#34C782` | Ramp opacity / mix toward white; keep green family, not orange |
| Heatmap — empty | Subtle surface | `#F5F5F5` | Neutral empty cell |
| Heatmap accent (optional) | Orange dark / primary | `#EA6510` / `#FF850E` | Use sparingly (focus ring, “best day” marker) so orange stays reserved for *user* selection vs *group* overlap |
| Page / card | Page background, card surface | `#FFFFFF` | Light-only for MVP |
| Muted labels | Text muted 75% / 60% / 45% | `#404040` / `#666666` / `#8C8C8C` | Titles vs helpers vs placeholders |
| Borders | Border | `#CCCCCC` | Inputs, chips, calendar grid |
| Dividers | Divider | `#E6E6E6` | Section rules, drawer separators |
| Error | Error | `#F22D00` | Form errors, failed copy |
| Success | Secondary / green | `#34C782` | Copied toast, submitted confirmation |

Keep orange for **intent** (I pick this / I submit) and green for **outcome** (the group overlaps). Mixing both at full saturation on the same calendar will fight for attention.

---

## Usage notes (light, mobile-first)

- **Surfaces stay white.** Page, cards, and dialogs are `#FFFFFF`. Use `#F5F5F5` only as a quiet wash (unselected cells, inset wells), not as a second brand color.
- **Orange is for primary actions and selected states only.** One filled orange CTA per screen when possible. Selected days / chips use the same fill as the CTA so “chosen” reads consistently.
- **White text on primary.** `#FFFFFF` on `#FF850E` (and on `#EA6510` when pressed). Do not put muted gray on orange fills.
- **Type hierarchy via the muted scale**, not extra colors: `#000000` → `#404040` → `#666666` → `#8C8C8C`.
- **Hairlines, not heavy boxes.** `#E6E6E6` between sections; `#CCCCCC` on interactive outlines.
- **Tap targets / mobile-first.** Booking UI chips and the full-width Complete booking bar are generous; moment calendars and CTAs should stay easy to hit on a phone (comfortable padding, full-width primary button on small viewports).
- **Do not restyle in this change.** Tokens live here so a later PR can wire them into CSS variables / Tailwind without guessing hex from screenshots.

---

## Out of scope

- No theme CSS variables, Tailwind `@theme`, or component class changes in this PR.
- No Inline logo, wordmark, or booking-flow layout.
- Dark mode is unspecified; these tokens assume a light canvas.
