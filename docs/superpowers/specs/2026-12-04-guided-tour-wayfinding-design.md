# Guided Tour & Rail Wayfinding — Design Spec

**Date:** 2026-12-04
**Status:** Approved for implementation planning
**Approach:** A — standalone guided-tour module + light rail cleanup

## Problem

Users entering any tab struggle to understand where to go and how to explore. The existing 5-step onboarding (`features/onboarding.js`) covers configuration only — language, goals, location, reminders, first act — and teaches nothing about navigation. The app is mobile-first; the left rail is hidden below 1024px, so any wayfinding help must adapt to the real navigation on each screen size.

## Goals

1. Cleaner, better-organized left rail (keep all existing items — the user confirmed they are fine).
2. A game-style spotlight tour that teaches where to go and how to explore, adaptive to desktop and mobile.
3. Tour auto-plays once after setup onboarding, is skippable, and is replayable anytime.

## Non-Goals

- No redesign of colors, theme, or the "sacred minimalism" visual language.
- No removal of existing rail entries (brand, four destinations, Quick Access, All Sections, Level/Streak).
- No changes to the existing 5-step setup wizard's content.
- No new framework or runtime dependency.

## Architecture & Files

| File | Change |
|------|--------|
| `features/guided-tour.js` | **New.** IIFE module with `window.*` exports. Step table, target resolution, overlay render, navigation, persistence. |
| `styles/main.css` | New `.iq-tour-*` styles near the onboarding styles (≈line 3003): backdrop, spotlight ring, tooltip card, controls, dots, mobile bottom sheet. |
| `index.html` | Add `<div id="iqTourOverlay" style="display:none">`, `<script src="features/guided-tour.js?v=1" defer>`, header help button, and "Take the tour" replay button in rail footer. |
| `core/state.js` | Add `tour: { complete: false }` to fresh state; normalize defensively. |
| `core/precache-manifest.js` | Register `features/guided-tour.js` for offline use. |
| `features/onboarding.js` | In `completeOnboarding()`, after the welcome toast, defer a one-time `window.startGuidedTour()` call (~400 ms). |
| `tests/guided-tour.test.js` | **New.** Contract tests for step table, state flag, exports, overlay markup, i18n usage. |
| `tests/html.test.js` | Assert overlay element, deferred script, and replay buttons exist; no duplicate IDs. |

## Rail Cleanup (Section 2)

- Add a subtle "Sections" group label above the four main nav buttons, matching the existing "Quick Access" label.
- Add a small "Take the tour" replay button in the rail footer alongside "All Sections".
- Give the active sub-shortcut the same highlighted treatment as active main nav buttons (`.active` state already exists in CSS).
- Normalize touch targets to 44px, align the icon column, use uniform dividers/gaps, and keep Level/Streak cards equal width.
- Preserve every existing rail entry and all click handlers.

## Tour Steps (Section 3)

Each step has a `desktop` and `mobile` selector (or `null` for a centered card).

| # | Lesson | Desktop target | Mobile target |
|---|--------|----------------|---------------|
| 1 | Welcome — "1 minute to learn where to go" | centered | centered |
| 2 | Four destinations | `.iq-rail-nav` | `#iqMenuBtn` |
| 3 | Today's Focus — ring, next prayer, rhythm, Details | `#iqHeroChallenge` | `#iqHeroChallenge` |
| 4 | Log a prayer / Qada / info | `#prayerArea` | `#prayerArea` |
| 5 | Daily challenges — tap any card | `#iqFeedArea` | `#iqFeedArea` |
| 6 | Find anything — All Sections + search | `.iq-rail-browse-btn` | `.global-search` |
| 7 | Done — replay note | centered | centered |

Target resolution: `matchMedia('(min-width: 1024px)')` plus computed-style/offsetParent visibility check. A hidden or missing target falls back to a centered card with the same copy. Scroll target into view before highlighting.

## Tour UX & Persistence (Section 4)

- Overlay `z-index: 2100` — above app content/onboarding, below toasts (`10001`/`10002`) and auth (`100000`).
- Backdrop dims the page; active element gets a rounded spotlight ring (`box-shadow: 0 0 0 9999px …`) with a subtle pulse.
- Tooltip card: beside target on desktop, bottom sheet on phone, viewport-clamped. Shows step count, title, one short line, progress dots, and Back / Skip / Next ("Begin" on last step).
- Accessibility: `role="dialog" aria-modal="true"`, focus moved into and trapped within the tour, Arrow Left/Right navigation, Esc = Skip, `aria-live` step announcements, `prefers-reduced-motion` disables the pulse.
- i18n/RTL: all strings via `window.t()`; arrows use `.iq-mirror-icon`; logical properties for positioning so Arabic mirrors correctly.
- State: `S.tour.complete` gates auto-start. `startGuidedTour()` resets step to 0 but never touches setup state. Skip and finish both set `tour.complete = true`.

## Testing (Section 5)

- Automated: `node --test`, `node scripts/check-syntax.js`.
- New tests: step table shape (both targets per step), state flag + normalization, overlay markup, exported functions are real (no no-op stubs per repo enforcement), all tour strings routed through i18n.
- HTML tests: overlay, deferred script, replay buttons, no duplicate IDs.
- Manual: complete setup → tour auto-plays once → reload no replay → replay button works → 375px viewport spotlights header not hidden rail → Arabic RTL mirrors arrows/sheet → keyboard navigation works.

## Risks & Mitigations

- **Toast/auth layering:** tour at 2100 stays below `10001/10002/100000`, so welcome toast and auth overlays still surface correctly.
- **Target churn on mobile:** hero/feed cards render dynamically; resolve selectors at each step render, not once at tour start.
- **Focus trap conflicts:** only trap while tour is visible; release on skip/finish and restore focus to the replay trigger.
- **RTL spotlight geometry:** use `getBoundingClientRect()` (viewport coordinates) so mirroring does not invert the cutout.
