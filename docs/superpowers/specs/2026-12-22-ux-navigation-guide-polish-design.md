# Ibadah Quest — UX, Navigation, Guide & Visual Polish Design Spec

**Date:** 2026-12-22
**Status:** Implemented & verified (580/580 tests passing)
**Scope:** User-friendliness, expressive smoothness, clear navigation & responsive desktop layout, zero-friction onboarding + interactive guide, and Sunlit Courtyard visual elevation.

---

## 1. Summary of Decisions

| Area | Decision |
| :--- | :--- |
| **Visual Direction** | **Elevate Sunlit Courtyard** — preserve the emerald, lantern gold, and warm-stone identity (plus Light/Dark/OLED and EN/BN/AR RTL). Focus on cleaner hierarchy, card breathing room, and sharper header/dock/sub-tab polish. |
| **Core Navigation** | Keep the **5-tab bottom dock** (`Today`, `Quests`, `Practice`, `Knowledge`, `Profile`) on mobile. Fix inner wayfinding with sticky sub-navigation, active pill indicators, and contextual back/breadcrumb headers when drilling into nested views. |
| **Desktop / Tablet (`>=1024px`)** | Add a **clean left navigation rail** (hiding the bottom dock on desktop) paired with a **wider 2-column responsive grid** instead of a narrow `430px` phone column. |
| **Practice & Profile Decluttering** | Keep Practice's primary bar to **4 clean tabs** (`Dhikr`, `Duas & Adhkar`, `Quran`, `Hadith`) with optional trackers (`Fasting`, `Charity/Zakat`, `Memorization`) tucked into a clean **More / Habits** group. Split Profile into **4 sub-tabs** (`Overview`, `Trophies`, `Analytics`, `Settings`) so Overview is calm and scannable. |
| **First-Time Entry** | **Zero-Friction Guest-First:** Welcome (with a subtle "Already have progress? Sign in or Restore" link) → 1-screen Quick Setup (Language, City/Prayer Method, Quran Script) → Today + 5–6 step Spotlight Tour. Cloud Sync stays optional with a gentle nudge later / in Settings. |
| **In-App Guide** | **Spotlight Walkthrough + Replayable Quick Guide:** 5–6 step adaptive spotlight tour on first entry (targets bottom dock on mobile, left rail on desktop), plus a `?` button in the top bar (and Settings) to open a scannable **Quick Guide / App Map** or replay the tour anytime. |
| **Smoothness & Motion** | **Expressive & rewarding:** playful spring transitions for tab/panel switches and bottom sheets, animated XP/progress bar fills, celebratory micro-animations on logging prayers & completing quests, scroll restoration per tab — all respecting `prefers-reduced-motion`. |

---

## 2. Detailed Architecture

### 2.1 Navigation & Responsive Shell (`>=1024px` + Mobile)
- **Mobile (`<1024px`):**
  - Polished sticky top bar (`#topBar`): Lantern `IQ` home button, Level crest + animated XP track, Streak pill, and a compact `?` Quick Guide button.
  - Polished floating 5-tab bottom dock (`#bnav`) with a smooth sliding/spring active pill indicator and crisp icon/label contrast.
- **Desktop / Tablet (`>=1024px`):**
  - Persistent Sunlit Courtyard **left navigation rail** (`#iqDesktopRail`, ~232px wide) displaying brand crest, the 5 primary pillars, quick status (Level/Streak), and a "Quick Guide / Replay Tour" footer button. Bottom dock hides cleanly at `>=1024px`.
  - Main content expands to a responsive max-width (`~1040px`) with balanced 2-column grids on `Today` (Hero + Prayers / Quests + Feed), `Quests`, `Knowledge`, and `Profile`.
- **Inner Wayfinding & Sticky Sub-Tabs:**
  - Sticky pill switchers for `Practice` (`Dhikr · Duas & Adhkar · Quran · Hadith`, plus a clean `More` chip/sheet for `Fasting`, `Charity & Zakat`, `Memorization`), `Knowledge` (`Qur'an · Fiqh · Heart · Seerah`), and `Profile` (`Overview · Trophies · Analytics · Settings`).
  - Contextual back/breadcrumb bar whenever a user enters a nested view (e.g., `Practice › Evening Adhkar`, `Practice › Situational Duas`, `Quran › Surah Al-Kahf`, `Knowledge › Topic Reader`) so users never feel lost.
  - Per-tab scroll position memory in `core/tabs.js` so switching tabs and returning feels native.

### 2.2 Zero-Friction Entry, Spotlight Tour & Quick Guide
- **Entry Flow (`features/intro-setup.js`):**
  - Fix `iqBeginFromWelcome()` so tapping **"Begin Your Quest"** goes straight to `introSetupView` (1-screen Quick Setup) instead of forcing `Auth.show('login')`.
  - Keep the subtle **"Already have progress? Cloud Sync or Restore"** link on Welcome for returning users.
  - Finishing or skipping Quick Setup enters `Today` and triggers the one-time Spotlight Tour (gated by `S.tour.complete`).
- **Spotlight Walkthrough (`features/guided-tour.js`):**
  - 6 adaptive steps that resolve real visible selectors for mobile vs. desktop (`#bnav` vs. `#iqDesktopRail`, `#iqHeroChallenge`, `#prayerArea`, `#homeQuestArea`, Practice/Knowledge switchers, and `#iqGuideBtn`).
  - Viewport-clamped Sunlit Courtyard tooltip card (bottom sheet on mobile, anchored popover on desktop), smooth spotlight ring with subtle pulse, progress dots, Back / Skip / Next ("Begin"), keyboard support (`Esc`, Left/Right arrows), focus trap, and full EN/BN/AR RTL support.
- **Quick Guide Sheet (`?` button):**
  - Accessible anytime from the top bar (`#iqGuideBtn`), desktop rail footer, and Profile → Settings.
  - Shows a clean 5-pillar visual map ("Where to find everything"), quick tips for Qada/Streaks/Cloud Sync, and a 1-tap **"Replay Interactive Tour"** button.

### 2.3 Expressive Smoothness & Micro-Interactions
- **Tab & Panel Transitions:** Smooth CSS enter transitions (opacity + subtle 8px spring translate) when switching sections or inner panels, without blocking rapid taps.
- **Rewarding Feedback:**
  - Animated XP bar fill + floating `+XP` pulse when logging a prayer, completing a daily quest, or hitting a Dhikr milestone.
  - Crisp tactile press/spring states on prayer cards, 3D gold buttons, Tasbih tapper, and quest checkboxes.
  - Subtle celebratory sparkle/ring completion burst when all 5 daily prayers or a Daily Quest finishes.
- **Reduced Motion:** All spring/burst animations gracefully degrade under `@media (prefers-reduced-motion: reduce)`.

### 2.4 Visual Hierarchy & Breathing Room
- **Today:** Clearer vertical rhythm and spacing between the Courtyard Hero, 5-prayer strip, Daily Quests, and utility cards; collapse secondary/low-priority noise so the top half of the screen breathes.
- **Practice:** Cleaner spacing around the Dhikr counter, Dua/Adhkar cards, and Quran reader header; consistent card radius, border contrast, and pill typography.
- **Profile:** Moving Settings (`Account & Cloud Sync`, `Worship Modules`, `Theme`, `Language`, `Prayer Calculation`, `Backup`, `Notifications`, `PIN Lock`) into its own `panel-settings` sub-tab leaves `Overview` focused on Streak/Grace Mode, Spiritual Garden, and Monthly Calendar.
- **Header & Dock:** Unified optical alignment, cleaner glass/stone surface contrast in Light, Dark, and OLED Night themes, and consistent active-state treatment.

---

## 3. Phased Implementation Plan

### Phase 1 — Navigation, Responsive Desktop Rail & Decluttering
- **Files:** `index.html`, `data/tab-groups.js`, `data/panel-sections.js`, `core/tabs.js`, `core/dynamic.js`, `core/static.js`, `styles/main.css`
- **Work:**
  1. Add `settings` as a 4th Profile tab (`panel-settings`) and move `overviewSettingsArea` out of `panel-overview`.
  2. Clean up Practice's primary switcher (4 core tabs + clean `More` access for Fasting/Charity/Memorization) and add a reusable contextual back/breadcrumb bar for nested views.
  3. Add `#iqDesktopRail` and responsive `>=1024px` 2-column layout rules; hide `#bnav` on desktop.
  4. Add per-tab scroll restoration and clean active-state sync between rail, dock, and sticky sub-tabs.
- **Verification:** `npm test`, `npm run check-syntax`, `npm run lint`; test tab switching, deep links, back button, and desktop (`1280px`) vs. mobile (`390px`) layouts.

### Phase 2 — Zero-Friction Onboarding, Spotlight Tour & Quick Guide
- **Files:** `features/intro-setup.js`, `features/guided-tour.js` *(new)*, `core/state.js`, `core/precache-manifest.js`, `sw.js`, `index.html`, `styles/main.css`, `tests/guided-tour.test.js` *(new)*
- **Work:**
  1. Remove the forced login redirect from `iqBeginFromWelcome()` so guest-first Quick Setup works offline and friction-free.
  2. Add `tour: { complete: false }` normalization in `core/state.js`.
  3. Build `features/guided-tour.js` with the 6-step adaptive spotlight tour + the Quick Guide / App Map sheet.
  4. Add `#iqGuideBtn` (`?`) to the top bar, rail footer, and Settings; register `features/guided-tour.js` in `index.html`, `core/precache-manifest.js`, and bump `MANIFEST_REV` in `sw.js`.
- **Verification:** Add unit/contract tests in `tests/guided-tour.test.js`; run `npm test` and `npm run check-precache`.

### Phase 3 — Expressive Smoothness & Tactile Micro-Interactions
- **Files:** `styles/main.css`, `core/tabs.js`, `core/render-prayers.js`, `core/dynamic.js`, `features/iq-shell.js`
- **Work:**
  1. Add spring-eased panel/tab transitions and smooth sheet open/close animations.
  2. Add animated XP track fill, subtle `+XP` feedback badge, and celebratory completion micro-animation on prayer & quest completion.
  3. Ensure `prefers-reduced-motion` disables decorative motion while keeping state changes crisp.
- **Verification:** Verify 60fps smooth feel with no layout shifts or stuck overlays; run `npm test` and `npm run check-syntax`.

### Phase 4 — Visual Hierarchy, Header/Dock Polish & Full QA
- **Files:** `styles/tokens.css`, `styles/main.css`, `styles/sections.css`
- **Work:**
  1. Refine card spacing, section rhythm, elevation borders, and typography scale across Today, Practice, Knowledge, and Profile.
  2. Polish the top bar, floating bottom dock active indicator, and sticky sub-tab bars across Light, Dark, OLED Night, and Arabic RTL.
  3. Run full test suite (`npm test`, `npm run check-syntax`, `npm run check-precache`, `npm run lint`) and visually inspect both mobile and desktop viewports.
