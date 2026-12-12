# Ibadah Quest — Sunlit Courtyard v3 Full Redesign Spec

**Date:** 2026-12-12  
**Status:** Approved for Implementation Planning  
**Target:** Full replacement of the legacy multi-layered UI (`styles/main.css` 10,732 lines, 51 tab panels, legacy drawer/rail/subtab chrome) with a clean, unified **Sunlit Courtyard** system synced to the 9 Stitch screens.

---

## 1. Goals & Non-Goals

### Goals
1. **Single UI System:** Remove all legacy teal/cream CSS layers, `!important` override patches, `#iqLeftRail`, `#iqDrawer`, `#segmentPageHeader`, and 2-tier `#iqSubtabsBar`.
2. **Zero Overlapping / Bloated Views:** Consolidate 51 DOM tab panels into 5 Stitch bottom-dock tabs (`Today`, `Quests`, `Worship`, `Knowledge`, `Badges`) with clean single-row pill switchers inside inner pages.
3. **Permanent Solution for Unused Sections:**
   - Merge all 26 Knowledge topics into a single searchable **Knowledge Library** across 4 categories (`Qur'an`, `Fiqh`, `Heart`, `Seerah`).
   - Keep secondary Worship trackers (`Fasting`, `Zakat & Sadaqah`, `Hifz & SRS`) as **opt-in toggleable modules** in Settings (`Customize Worship Modules`) instead of cluttering primary navigation.
4. **Full Theme & Language Support:** Preserve Light, Dark, and OLED Night themes mapped cleanly to `--sc-*` tokens, plus English, Bangla, and Arabic RTL support.
5. **Cloud Sync Compatibility:** Preserve existing user state keys (`S.log`, `S.xp`, `S.lv`, `S.cs`, `S.bs`, `S.ua`, `S.journeys`, `S.dhikrCounters`, `S.quranLastRead`, etc.) so Supabase sync and backup import/export stay backwards-compatible.

### Non-Goals
- Deleting `data/pools/*.js` content datasets (all Islamic pools remain indexed and searchable in the unified Knowledge Library).
- Rewriting core Supabase auth/sync (`core/cloud-sync.js`) or XP/prayer calculation engines (`core/xp.js`, `core/prayers.js`, `core/quests.js`).

---

## 2. Shell & Navigation Architecture

### 2.1 Top Status Bar (`36px` Unified Baseline)
Single sticky header (`<header class="top-bar iq-curved-header" id="topBar">`):
- **Left:**
  - Clickable Lantern Emblem (`button.iq-top-brand`, `36x36`, `assets/stitch/emblem-lantern.jpg`) → navigates to `Today` (`App.switchCategory('ibadah')`).
  - Level Crest + Connected XP Bar (`.iq-tb-crest-wrap`) → navigates to `Badges → Overview` (`App.activateTab('overview')`):
    - Starburst Crest (`36x36`, `#006399` fill, `#004B74` lip, level number centered).
    - Connected Sky-Blue XP Track (`h-3.5`, rank title on left, `{xp} XP` in monospace on right).
- **Right:**
  - Streak Pill (`#tbStreak`, `h-9`, Lantern Gold tint `#FFF4CC`, `#CC9600` lip, `{cs}d`) → navigates to `Quests`.
- **Removed from Shell:** `#iqLeftRail`, `#iqDrawer`, `#iqMenuBtn`, `#iqHeaderBackBtn`, `#tbSyncBadge` dot from header (sync status moves to `Badges → Overview`), `#iqTourHelpBtn`, `#iqNotifBtn`, `#segmentPageHeader`, `#iqSubtabsBar`.

### 2.2 Bottom Navigation (`5-Tab Floating Pill Dock`)
Fixed bottom floating pill (`nav.bnav#bnav`, `max-width: 398px`, `grid-template-columns: repeat(5, 1fr)`):
1. `Today` (`ibadah` → `today`)
2. `Quests` (`quests` → `journeys`)
3. `Worship` (`worship` → `dhikr`)
4. `Knowledge` (`knowledge` → `tafsir`)
5. `Badges` (`profile_main` → `overview`)

Center Crescent FAB (`#bnavCenterFab`) is removed so no floating button overlaps list cards or switchers.

### 2.3 Desktop Frame
On viewports `>= 480px`, `.iq-app-shell` renders as a centered `430px` courtyard column over `--sc-surface-container` without a separate left sidebar rail.

---

## 3. Section & Screen Breakdown

### 3.1 `Today` (Stitch Screen 1: *Today's Quests & Prayers*)
- Header: `Today's Quests`, Hijri date + Qibla bearing (`#prayer` sheet trigger), `{done}/5 Prayers` pill.
- Hero Card (`hero-courtyard.jpg`): Greeting + `Today's Focus`, Next Prayer + live countdown bar (tapping opens **Prayer Times & Qibla** slide-over sheet), 3-pillar Focus Ring (`Prayers`, `Dhikr`, `Quran`), primary 3D Lantern Gold `Log {NextPrayer} (+XP)` CTA + `Qada` toggle button.
- Daily Prayers 5-card interactive strip + **Masjid Check-ins** quick action + Daily Quests cards (with single-line `whitespace-nowrap` XP pills).

### 3.2 `Quests` (Stitch Screen 2: *Quest Map & Levels*)
- Hero Card (`hero-garden-map.jpg`): Level progression bar + XP summary.
- Single-row 3-tab switcher: `Stations` · `40-Day Journeys` · `Daily Quests`.
- Station progression cards, interactive 40-day habit journey grids, and daily quest completion list.

### 3.3 `Worship` (Stitch Screens 3, 5, 7: *Tasbih, Adhkar, Duas & Quran*)
- Header: `Worship` + `{dhikrToday}/{dhikrGoal} Dhikr` live pill.
- Single-row 4-tab switcher: `Tasbih` · `Adhkar` · `Duas` · `Quran`.
- **`Tasbih`:** Emerald hero (`hero-worship-dhikr.jpg`), cycle pill (`count / target`), interactive preset pills (`SubhanAllah`, `Alhamdulillah`, `Allahu Akbar`, `Istighfar`, etc.), 3D gold `Tap Dhikr (+1)`, `Reset`, `Next`, haptic toggle, Daily Adhkar quick cards, and **Opt-in Devotions & Habits** cards (`Fasting`, `Zakat & Sadaqah`, `Hifz & SRS` — shown according to user's module settings, defaulting to compact active modules).
- **`Adhkar`:** Morning Fortress emerald hero (`Ayat al-Kursi & 3 Quls`, live `{done}/{total}` progress), Daily & Situational quick cards (`Evening Adhkar`, `Before Sleep Duas`, `Situational Duas`), and interactive Morning/Evening Adhkar checklists.
- **`Duas`:** Daily & Situational Duas with Arabic, transliteration, translation, source verification links, and favorites.
- **`Quran`:** Reading Streaks hero (`hero-quran-arch.jpg`, last-read Surah + resume), 7-day reading streak strip, Khatam tracker, full 114-Surah reader with audio & ayah bookmarks.

### 3.4 `Knowledge` (Stitch Screens 6, 8: *Unified Searchable Library*)
Replaces all 26 separate DOM panels with 1 unified library view:
- Header: `Knowledge` + live `{namesCount}/99 Names` / progress pill.
- Instant Search Bar: Searches across all `data/pools/*` entries (`SEARCH_POOLS`) and displays clickable results inline (expanding the matched topic card/reader without switching to hidden panels).
- Single-row 4-category switcher: `Qur'an` · `Fiqh` · `Heart` · `Seerah`:
  - **`Qur'an`:** Featured Tafsir Ibn Kathir hero (`hero-knowledge-library.jpg`) + Surah Tafsir browser + quick jump cards (`40 Hadith Nawawi`, `Prophetic Seerah`, `99 Names`, `Purification & Salah`).
  - **`Fiqh`:** Featured `Pillars of Salah & Wudu` hero + `Purification (Taharah)`, `Zakat & Fasting Fiqh`, `6 Pillars of Iman`, and expandable rulings/pool reader (`FIQH_POOL`, `PURIFICATION`, `SALAHRULES`, `SAWMRULES`, `HAJJ_POOL`, `ZAKATRULES`, `TRADE`, `INHERITANCE`, `OATHS`, `AQEEDAH_POOL`).
  - **`Heart`:** `40 Hadith Nawawi`, `99 Names of Allah`, `Prophetic Ways (Sunnah)`, `Virtues`, `Vices & Repentance`, `Manners & Tazkiyah`, `Family`, `Community`, `Service`, and `Wellness` pools rendered cleanly inside an expandable topic reader.
  - **`Seerah`:** `Prophetic Seerah`, `Stories of the Prophets`, `Companions (Sahabah)`, `Great Women`, `Scholars`, `Hereafter`, `Jannah`, `Jahannam`, `Grave`, and `Signs of Qiyamah` pools.

### 3.5 `Badges` (Stitch Screens 4, 9: *Overview, Badges & Analytics*)
- Single-row 3-tab switcher: `Overview` · `Badges` · `Analytics`.
- **`Overview`:**
  - `Progress & Badges` header + `Weekly Streak & Grace Mode` card (7-day consistency strip + `Grace Mode` toggle).
  - `Spiritual Garden & Monthly Calendar` compact summary card.
  - **Settings & Account Hub:** `Cloud Sync & Account`, **Customize Worship Modules** (`Fasting`, `Zakat & Sadaqah`, `Hifz & SRS`), **Theme** (`Light` / `Dark` / `OLED Night`), **Language** (`English` / `বাংলা` / `العربية`), **Prayer Calculation Settings**, **Backup Export / Import**, **Notifications**, and **App PIN Lock**.
- **`Badges`:** `hero-badges-treasury.jpg` Trophy Cabinet + Achievement Showcase + filterable badge grid (`All` / `Unlocked` / `Locked`). Note: Collectible badge rarity frames and SVG artwork remain preserved untouched.
- **`Analytics`:** Stitch `Analytics` header (`{avgPct}% Avg`), 2-card KPI Row (`Best Streak`, `Total Hasanat`), `Weekly Breakdown` bars (`5 Daily Prayers`, `Quran Reading`, `Dhikr & Adhkar`), trend charts, and weekly comparison.

---

## 4. Retired Components & Files

The following legacy views/files are retired from active UI while preserving state compatibility:
- **DOM Chrome Removed:** `#iqLeftRail`, `#iqDrawer`, `#iqDrawerBackdrop`, `#segmentPageHeader`, `#iqSubtabsBar`, `#bnavCenterFab`.
- **Retired Panels:** 39 redundant panels in `index.html` (`panel-timer` moves to a slide-over sheet from Today; `panel-gallery`, standalone `panel-healthlog`, `panel-goals`, and 22 separate Knowledge panels).
- **Retired Features:** `features/guided-tour.js`, `features/muhasabah.js`, `features/gallery.js`, `features/health.js`, `features/personal-goals.js` (removed from `index.html` & `core/precache-manifest.js`).

---

## 5. Clean CSS System (`styles/tokens.css` & `styles/main.css`)

1. **`styles/tokens.css`:**
   - `--sc-*` tokens act as the single source of truth across `:root` (Light), `[data-theme="dark"]`, and `[data-theme="oled"]`.
   - Maintain WCAG 2.2 AA contrast (`>= 4.5:1` text, `>= 3:1` UI borders) in all 3 themes.
2. **`styles/main.css`:**
   - Rewrite cleanly (~1,800–2,500 lines instead of 10,732 lines), organized into:
     1. Base reset & courtyard shell (`430px` centered frame, `body`, typography)
     2. Top header (`36px` lantern, crest, XP bar, streak) & 5-tab floating bottom dock
     3. Shared Sunlit Courtyard primitives (emerald hero cards, 3D bottom-lipped gold buttons, single-row pill switchers, interactive list cards, tactile pills)
     4. Section specifics (`Today` prayer strip & ring, `Quests` journey grid, `Worship` Tasbih & Quran reader, `Knowledge` unified search & topic reader, `Badges` Trophy Cabinet & Analytics bars)
     5. Slide-over sheets, modals (`authOverlay`, `toastOverlay`), Dark/OLED overrides, RTL (`[dir="rtl"]`) rules, and `prefers-reduced-motion` rules.
   - Zero `!important` wars against legacy teal styles.

---

## 6. Verification & Testing Strategy

1. **Syntax & Precache:** `node scripts/check-syntax.js` and `node scripts/check-precache.js` pass with 0 missing scripts/assets.
2. **Test Suite Updates & Execution:** Update structural tests (`tests/html.test.js`, `tests/tabs.test.js`, `tests/iq-shell.test.js`, `tests/i18n.test.js`, `tests/guided-tour.test.js`) to match the consolidated 5-tab shell, unified Knowledge library, and retired legacy elements; keep all core logic tests (`xp`, `prayers`, `quests`, `dhikr`, `achievements`, `backup`, `cloud-sync`, `auth`, `tafsir-browser`) passing.
3. **Lint & Build:** `npm run lint` passes with 0 errors; `npm run prepare:native` refreshes `www/`.
4. **Visual Playwright Audit:** Inspect all 5 main tabs (`Today`, `Quests`, `Worship`, `Knowledge`, `Badges`) and sub-tabs in Light & Dark modes at `390x844` and desktop `1280x800` to confirm zero overlapping, zero horizontal overflow, and crisp Stitch alignment.
