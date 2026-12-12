# Sunlit Courtyard v3 Full Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the legacy multi-layered UI (10,732-line `styles/main.css`, 51 tab panels, drawer/rail/2-tier subtab chrome) with a clean, unified Sunlit Courtyard system aligned to the 9 Stitch screens.

**Architecture:** Consolidate navigation into a 5-tab floating pill dock (`Today`, `Quests`, `Worship`, `Knowledge`, `Badges`) with single-row pill switchers, a unified searchable Knowledge Library across all 26 data pools, opt-in Worship modules (`Fasting`, `Zakat & Sadaqah`, `Hifz & SRS`), and a rewritten `--sc-*` stylesheet supporting Light, Dark, OLED Night, and Arabic/Bangla RTL. Preserve all core state keys (`S.log`, `S.xp`, `S.lv`, `S.cs`, `S.bs`, `S.ua`, `S.journeys`, `S.dhikrCounters`, `S.quranLastRead`) for Supabase cloud sync and backup compatibility.

**Tech Stack:** Vanilla ES6/IIFE browser modules, Node `node:test` test suite, ESLint, CSS custom properties (`styles/tokens.css`), Capacitor `www/` bundler (`scripts/prepare-native.js`), PWA Service Worker (`sw.js`).

## Global Constraints
- Zero old teal/cream CSS layers or `!important` override patches in `styles/main.css`.
- No `#iqLeftRail`, `#iqDrawer`, `#segmentPageHeader`, `#iqSubtabsBar`, or `#bnavCenterFab` in `index.html`.
- Top header stays unified at `36px` baseline: clickable lantern emblem, starburst level crest + connected XP bar, streak pill.
- Preserve existing state schema keys (`S.*`) and core logic (`core/xp.js`, `core/prayers.js`, `core/quests.js`, `core/cloud-sync.js`, `core/backup.js`).
- Keep `node scripts/check-syntax.js`, `node scripts/check-precache.js`, `node --test`, and `npm run lint` passing after every task.

---

### Task 1: Consolidate Navigation Metadata & Tab Routing

**Files:**
- Modify: `data/tab-groups.js`
- Modify: `data/panel-sections.js`
- Modify: `core/tabs.js`
- Modify: `tests/panel-sections.test.js`
- Modify: `tests/cross-tab-routing.test.js`

**Interfaces:**
- Produces: `window.TAB_GROUPS` with 5 top-level dock keys (`ibadah`, `quests`, `worship`, `knowledge`, `profile_main`), `window.PANEL_SECTIONS`, `window.activateTab(tabId, btn)`, `window.switchCategory(catId, btn)`, `window.getWorshipSubSwitcherHtml(activeTab)`, `window.getBadgesSubSwitcherHtml(activeTab)`.

- [ ] **Step 1: Update `tests/panel-sections.test.js` and `tests/cross-tab-routing.test.js` for the 5-tab consolidated structure**

```js
// tests/panel-sections.test.js
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadFile } = require('./helpers/load.js');

const ROOT = path.join(__dirname, '..');

function loadSections() {
  return loadFile(path.join(ROOT, 'data', 'panel-sections.js'), {}).window.PANEL_SECTIONS;
}

test('PANEL_SECTIONS covers the 5 consolidated Stitch sections', () => {
  const s = loadSections();
  for (const key of ['home', 'quests', 'worship', 'knowledge', 'profile']) {
    assert.ok(Array.isArray(s[key]) && s[key].length > 0, 'missing section: ' + key);
  }
});

test('every listed panel id exists in index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const s = loadSections();
  const missing = [];
  for (const key of Object.keys(s)) {
    for (const p of s[key]) {
      if (!html.includes(`id="${p}"`)) missing.push(key + ':' + p);
    }
  }
  assert.deepEqual(missing, [], 'panels referenced but not in index.html: ' + missing.join(', '));
});

test('tabs.js consumes PANEL_SECTIONS and retired legacy panels are removed', () => {
  const src = fs.readFileSync(path.join(ROOT, 'core', 'tabs.js'), 'utf8');
  assert.ok(src.includes('PANEL_SECTIONS'), 'tabs.js must use PANEL_SECTIONS');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const retired of ['iqLeftRail', 'iqDrawer', 'segmentPageHeader', 'iqSubtabsBar', 'bnavCenterFab', 'panel-gallery', 'panel-healthlog', 'panel-goals']) {
    assert.ok(!html.includes(`id="${retired}"`), 'retired element still present: ' + retired);
  }
});
```

- [ ] **Step 2: Run tests to verify failure before updating routing & HTML**

Run: `node --test tests/panel-sections.test.js tests/cross-tab-routing.test.js`
Expected: FAIL because `index.html` and `data/panel-sections.js` still contain old sections/elements.

- [ ] **Step 3: Update `data/tab-groups.js` and `data/panel-sections.js`**

```js
// data/tab-groups.js
const TAB_GROUPS = {
  ibadah: [
    { id: 'today', icon: 'home', label: 'Today' }
  ],
  quests: [
    { id: 'journeys', icon: 'map', label: 'Quests' }
  ],
  worship: [
    { id: 'dhikr', icon: 'beads', label: 'Tasbih' },
    { id: 'morning', icon: 'sunrise', label: 'Adhkar' },
    { id: 'duas', icon: 'hand-heart', label: 'Duas' },
    { id: 'quran', icon: 'book-open', label: 'Quran' }
  ],
  knowledge: [
    { id: 'tafsir', icon: 'book-open', label: "Qur'an" },
    { id: 'fiqh', icon: 'scales', label: 'Fiqh' },
    { id: 'heart', icon: 'heart', label: 'Heart' },
    { id: 'seerah', icon: 'scroll', label: 'Seerah' }
  ],
  profile_main: [
    { id: 'overview', icon: 'user', label: 'Overview' },
    { id: 'trophies', icon: 'trophy', label: 'Badges' },
    { id: 'stats', icon: 'trending-up', label: 'Analytics' }
  ]
};
if (typeof window !== 'undefined') window.TAB_GROUPS = TAB_GROUPS;
```

```js
// data/panel-sections.js
(function() {
  window.PANEL_SECTIONS = {
    home: ['panel-today'],
    quests: ['panel-journeys'],
    worship: ['panel-dhikr', 'panel-morning', 'panel-evening', 'panel-duas', 'panel-situational', 'panel-quran', 'panel-fasting', 'panel-charity', 'panel-memorization'],
    knowledge: ['panel-knowledge'],
    profile: ['panel-overview', 'panel-trophies', 'panel-stats']
  };
})();
```

- [ ] **Step 4: Simplify `core/tabs.js`**
  - Remove `_updateSegmentHeader`, `_renderSubtabsBar`, `drillDown`, `drillUp`, `selectCategory`, and `syncIqDrawer` calls.
  - Map legacy tabs cleanly in `LEGACY_TAB_REMAP`:
    - `timer -> today` (and open Prayer & Qibla sheet if `window.openPrayerQiblaSheet` exists)
    - `quests -> journeys`
    - `profile -> overview`, `progress -> overview`, `goals -> overview`, `rewards -> trophies`
    - `hadith`, `allah_names`, `sunnahs`, `virtues`, `vices-return`, `character-path`, `family-life`, `community`, `service`, `wellness` -> `heart` (setting `window._knowledgeCat` + topic slug!)
    - `worship-rulings`, `wealth-oaths`, `aqeedah` -> `fiqh`
    - `stories`, `akhirah`, `jannah`, `jahannam`, `grave`, `signs`, `prophets`, `sahaba`, `women`, `scholars_names` -> `seerah`
  - Render `panel-knowledge` via `window.renderKnowledgeLibrary(cat)` when any Knowledge tab (`tafsir`, `fiqh`, `heart`, `seerah`) activates.

- [ ] **Step 5: Run routing tests and commit**

Run: `node --test tests/cross-tab-routing.test.js`
Expected: PASS (Task 1 routing assertions pass; `panel-sections.test.js` finishes passing after Task 2 trims `index.html`).

---

### Task 2: Clean Sunlit Courtyard HTML Shell (`index.html` & `core/precache-manifest.js`)

**Files:**
- Modify: `index.html`
- Modify: `core/precache-manifest.js`
- Modify: `tests/html.test.js`
- Delete: `features/guided-tour.js`, `features/muhasabah.js`, `features/gallery.js`, `features/health.js`, `features/personal-goals.js`, `tests/guided-tour.test.js`

**Interfaces:**
- Produces: Clean `index.html` containing only `#topBar`, 5 sections (`section-ibadah`, `section-quests`, `section-worship`, `section-knowledge`, `section-profile_main`) with 15 streamlined panels (`panel-today`, `panel-journeys`, `panel-dhikr`, `panel-morning`, `panel-evening`, `panel-duas`, `panel-situational`, `panel-quran`, `panel-fasting`, `panel-charity`, `panel-memorization`, `panel-knowledge`, `panel-overview`, `panel-trophies`, `panel-stats`), 5-tab floating pill `#bnav`, and slide-over sheets (`#iqChallengeSheet`, `#iqMasjidSheet`, `#iqNotifDrawer`, `#iqPrayerSheet`).

- [ ] **Step 1: Update `index.html`**
  - Remove `#iqLeftRail`, `#iqDrawer`, `#iqDrawerBackdrop`, `#segmentPageHeader`, `#iqSubtabsBar`, `#bnavCenterFab`, and retired `<script>` tags (`guided-tour.js`, `muhasabah.js`, `gallery.js`, `health.js`, `personal-goals.js`).
  - Add `<script src="features/knowledge-library.js?v=1" defer></script>`.
  - Add `#iqPrayerSheet` slide-over sheet hosting `#prayerNamesArea` / Qibla compass (`renderPrayerTimes()`).
  - Replace `#bnav` with the 5-tab Stitch floating pill dock:
    `Today` (`ibadah`) · `Quests` (`quests`) · `Worship` (`worship`) · `Knowledge` (`knowledge`) · `Badges` (`profile_main`).
  - Replace `section-knowledge`'s 26 panels with single `#panel-knowledge` (`<div id="knowledgeLibraryArea"></div>`).
  - Replace `section-profile_main`'s old panels with `#panel-overview` (`<div id="overviewArea"></div>`), `#panel-trophies`, `#panel-stats`.

- [ ] **Step 2: Update `core/precache-manifest.js` & remove retired feature files**
  - Remove deleted feature paths and add `"features/knowledge-library.js"`.
  - Delete `features/guided-tour.js`, `features/muhasabah.js`, `features/gallery.js`, `features/health.js`, `features/personal-goals.js`, and `tests/guided-tour.test.js`.

- [ ] **Step 3: Update `tests/html.test.js`**
  - Update assertions to verify the 5-tab Stitch shell, absence of legacy `#iqLeftRail`/`#iqDrawer`/`#segmentPageHeader`/`#bnavCenterFab`, and presence of `#iqPrayerSheet`, `#panel-knowledge`, and `#panel-overview`.

- [ ] **Step 4: Verify syntax, precache, and structural tests**

Run: `node scripts/check-syntax.js && node scripts/check-precache.js && node --test tests/panel-sections.test.js tests/html.test.js`
Expected: PASS

- [ ] **Step 5: Commit Task 1 & 2**

```bash
git add -A
git commit -m "refactor: consolidate 51 panels into 5-tab Sunlit Courtyard shell"
```

---

### Task 3: Build Unified Searchable Knowledge Library (`features/knowledge-library.js`)

**Files:**
- Create: `features/knowledge-library.js`
- Modify: `core/static.js`
- Modify: `core/actions.js`
- Create: `tests/knowledge-library.test.js`

**Interfaces:**
- Consumes: `window.TAFSIR_POOL`, `window.HADITHS`, `window.FIQH_POOL`, `window.SEERAH_POOL`, `window.NAMES`, `window.QURAN_SURAHS`, `window.renderTafsirBrowser`, `window.ensurePoolsForTab`, `window.ensureHadithLoaded`, `window.grantDailyXp`, `window.iqIcon`, `window.t`, `window.escapeHTML`.
- Produces: `window.renderKnowledgeLibrary(catId, topicId)` and `window.openKnowledgeTopic(topicId)`.

- [ ] **Step 1: Write unit test `tests/knowledge-library.test.js`**
  - Verify switching between `tafsir`, `fiqh`, `heart`, `seerah` renders the single-row 4-tab switcher, featured hero card, and module cards.
  - Verify instant search queries across loaded pools and returns matching cards with click-to-open topic reader.
  - Verify opening a topic (`40_hadith`, `names_99`, `seerah`, `aqeedah`, `purification`, etc.) renders entries safely with `escapeHTML`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/knowledge-library.test.js`
Expected: FAIL (`knowledge-library.js` does not exist yet).

- [ ] **Step 3: Implement `features/knowledge-library.js`**
  - Define 4 clean categories (`tafsir`: Qur'an, `fiqh`: Fiqh, `heart`: Heart, `seerah`: Seerah) mapping all 26 pools (`STORIES`, `AQEEDAH_POOL`, `IKHLAS_POOL`, `TAWAKKUL_POOL`, `PATIENCE_POOL`, `MANNERS_POOL`, `SEERAH_POOL`, `SAHABA_POOL`, `PROPHETS_POOL`, `WOMEN_POOL`, `SCHOLARS_POOL`, `AKHIRAH_POOL`, `JANNAH_POOL`, `JAHANNAM_POOL`, `GRAVE_POOL`, `SIGNS_POOL`, `FAMILY_POOL`, `MARRIAGE_POOL`, `PARENTING_POOL`, `COMMUNITY_POOL`, `NEIGHBORS_POOL`, `HEALTH_POOL`, `TIBB_POOL`, `SINS_POOL`, `REPENTANCE_POOL`, `HEART_POOL`, `FIQH_POOL`, `NAMES`, `HADITHS`, `SUNNAH_POOL`).
  - Provide instant cross-pool search input + inline topic reader drawer/accordion with back button and `+2 XP` daily reading award.

- [ ] **Step 4: Run test & commit**

Run: `node --test tests/knowledge-library.test.js`
Expected: PASS

```bash
git add features/knowledge-library.js tests/knowledge-library.test.js core/static.js core/actions.js
git commit -m "feat: add unified searchable Knowledge Library across all 26 topics"
```

---

### Task 4: Worship Single-Row Switcher, Opt-In Modules & Prayer/Qibla Sheet

**Files:**
- Modify: `core/static.js`
- Modify: `features/iq-shell.js`
- Modify: `core/render-prayers.js`
- Modify: `tests/iq-shell.test.js`

**Interfaces:**
- Consumes: `S.enabledModules` (`{ fasting: true, charity: true, memorization: true }`), `window.App.activateTab`.
- Produces: `window.getWorshipSwitcherHtml(activeTab)`, `window.openPrayerQiblaSheet()`, `window.toggleWorshipModule(key)`.

- [ ] **Step 1: Add `getWorshipSwitcherHtml(activeTab)` in `core/static.js`**
  - Prepend single-row 4-tab switcher (`Tasbih` · `Adhkar` · `Duas` · `Quran`) to `renderDhikrCounter()`, `renderMorning()`, `renderEvening()`, `renderDuas()`, `renderSituationalDhikr()`, and `renderQuran()` (`core/dynamic.js`).
  - Render opt-in **Devotions & Habits** cards (`Fasting`, `Zakat & Sadaqah`, `Hifz & SRS`) inside `renderDhikrCounter()` based on `S.enabledModules`.

- [ ] **Step 2: Clean `features/iq-shell.js` and wire `openPrayerQiblaSheet()`**
  - Remove all drawer/rail code (`renderIqDrawerTabs`, `openIqDrawer`, `syncIqDrawer`, `toggleIqDrawerGroup`, `iqDrawer`).
  - Update Today's Next Prayer button (`iq-hero-next-bar`) and Qibla chip to call `window.openPrayerQiblaSheet()`, which opens `#iqPrayerSheet` and runs `window.renderPrayerTimes()`.

- [ ] **Step 3: Run tests & commit**

Run: `node --test tests/iq-shell.test.js`
Expected: PASS

```bash
git add core/static.js core/dynamic.js features/iq-shell.js core/render-prayers.js tests/iq-shell.test.js
git commit -m "feat: add Worship single-row switcher, opt-in modules, and Prayer/Qibla sheet"
```

---

### Task 5: Badges Hub (`Overview`, `Badges`, `Analytics`) & Module Toggles

**Files:**
- Modify: `core/dynamic.js`
- Modify: `core/actions.js`

**Interfaces:**
- Produces: `window.renderOverview()`, updated `window.renderAch()`, updated `window.renderStats()`, and `window.getBadgesSwitcherHtml(activeTab)`.

- [ ] **Step 1: Implement `renderOverview()` in `core/dynamic.js`**
  - Single-row 3-tab switcher (`Overview` · `Badges` · `Analytics`).
  - `Progress & Badges` header + `Weekly Streak & Grace Mode` card.
  - `Spiritual Garden & Monthly Calendar` compact summary (`renderGarden()` + `renderCal()`).
  - **Customize Worship Modules** toggle cards (`Fasting`, `Zakat & Sadaqah`, `Hifz & SRS`).
  - **Settings & Account Hub:** Cloud Sync status & sign-out/sync controls, Theme (`Light` / `Dark` / `OLED`), Language (`EN` / `BN` / `AR`), Prayer Calculation Settings, Backup Export/Import, Notifications, and App PIN Lock.

- [ ] **Step 2: Add the same 3-tab switcher to `renderAch()` (`Badges`) and `renderStats()` (`Analytics`)**

- [ ] **Step 3: Verify tests & commit**

Run: `node --test`
Expected: All unit tests PASS.

```bash
git add core/dynamic.js core/actions.js
git commit -m "feat: unify Badges hub with Overview, Badges, and Analytics switcher"
```

---

### Task 6: Clean Sunlit Courtyard CSS Rewrite (`styles/tokens.css` & `styles/main.css`)

**Files:**
- Modify: `styles/tokens.css`
- Rewrite: `styles/main.css`
- Modify: `sw.js`

- [ ] **Step 1: Audit `styles/tokens.css`**
  - Ensure `:root` (Light), `[data-theme="dark"]`, and `[data-theme="oled"]` define all `--sc-*` surface, text, outline, primary, secondary, and lantern-gold tokens with WCAG 2.2 AA contrast.

- [ ] **Step 2: Rewrite `styles/main.css` cleanly (~1,800–2,400 lines)**
  - Organize into clean sections with zero legacy teal/cream CSS and zero `!important` override hacks:
    1. Reset, typography, centered `430px` courtyard shell
    2. `36px` unified Top Bar + 5-tab floating pill `#bnav`
    3. Shared Sunlit Courtyard primitives (`.iq-hero-emerald-card`, `.iq-single-switcher`, 3D gold buttons, tactile list cards, pills)
    4. `Today`, `Quests`, `Worship`, `Knowledge`, and `Badges` / Trophy Cabinet (preserving `.iq-badge-card`, rarity frames, and `.ach-card` untouched!)
    5. Slide-over sheets, modals (`#authOverlay`, `#introOverlay`, `#toastOverlay`), Dark/OLED overrides, `[dir="rtl"]`, and `prefers-reduced-motion`.

- [ ] **Step 3: Bump `sw.js` `MANIFEST_REV` and rebuild `www/`**

Run: `npm run prepare:native && node scripts/check-syntax.js && node scripts/check-precache.js && node --test && npm run lint`
Expected: PASS with 0 errors.

- [ ] **Step 4: Commit clean CSS rewrite**

```bash
git add styles/tokens.css styles/main.css sw.js
git commit -m "refactor: replace legacy CSS with clean Sunlit Courtyard design system"
```

---

### Task 7: Playwright Visual Audit, Polish & Push

**Files:**
- Verify live in Playwright (`127.0.0.1`) at `390x844` and `1280x800` across Light and Dark modes.

- [ ] **Step 1: Start local HTTP server and audit all 5 dock tabs + sub-tabs in Playwright**
  - Check `Today`, `Quests`, `Worship` (`Tasbih`, `Adhkar`, `Duas`, `Quran`), `Knowledge` (`Qur'an`, `Fiqh`, `Heart`, `Seerah` + search), and `Badges` (`Overview`, `Badges`, `Analytics`) for zero overlapping, zero horizontal scroll (`document.documentElement.scrollWidth <= window.innerWidth`), and zero console errors.

- [ ] **Step 2: Fix any visual or spacing issues uncovered during Playwright audit**

- [ ] **Step 3: Final verification & push**

Run: `npm run prepare:native && node scripts/check-syntax.js && node scripts/check-precache.js && node --test && npm run lint && git push origin main`
Expected: PASS and clean push to `origin/main`.
