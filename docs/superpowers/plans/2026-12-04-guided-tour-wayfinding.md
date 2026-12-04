# Guided Tour & Rail Wayfinding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an adaptive, replayable spotlight tour that teaches navigation, and tidy the left rail without removing any existing item.

**Architecture:** A standalone IIFE module (`features/guided-tour.js`) owns a 7-step table with separate desktop/mobile selectors, resolves the visible target at each step, and renders a spotlight overlay with Back/Skip/Next. State is gated by `S.tour.complete`; the existing 5-step setup wizard only calls `startGuidedTour()` once after completion. The rail keeps all entries and gains a "Sections" label plus replay buttons in the rail footer and header.

**Tech Stack:** Vanilla JS IIFE + `window.*` exports, Node built-in test runner, existing CSS custom properties, no new dependencies.

## Global Constraints

- Mobile-first: the left rail is `display:none` below 1024px; never spotlight a hidden element.
- Keep every existing rail entry and click handler; cleanup is organizational only.
- All user-visible tour strings must go through `window.t()` (untranslated keys fall back to English — existing `I18N.t` behavior). Do not edit `data/i18n.js` dictionaries.
- Tour overlay `z-index: 2100` — above app content and onboarding (`2000`), below toasts (`10001`/`10002`) and auth (`100000`).
- No framework or runtime dependency; script loaded with `defer` and registered in `core/precache-manifest.js`.
- No no-op stub functions (`() => {}` / `function () {}`) — repo enforces this.
- Verify with `node scripts/check-syntax.js` and `node --test` before every commit.

---

### Task 1: State flag and offline registration

**Files:**
- Modify: `core/state.js:47`
- Modify: `core/precache-manifest.js:118`
- Test: `tests/guided-tour.test.js` (new)

**Interfaces:**
- Consumes: `freshState()` from `core/state.js`.
- Produces: `S.tour.complete` boolean, default `false`; normalized states always have it.

- [ ] **Step 1: Write the failing test**

Create `tests/guided-tour.test.js` with:

```js
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { loadFile } = require('./helpers/load.js');

const ROOT = path.join(__dirname, '..');

test('freshState exposes tour.complete = false', () => {
  const s = loadFile(path.join(ROOT, 'core', 'state.js'), {
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    window: {}
  });
  const fresh = s.window.freshState();
  assert.equal(fresh.tour && fresh.tour.complete, false);
});

test('normalizeState fills a missing tour flag', () => {
  const s = loadFile(path.join(ROOT, 'core', 'state.js'), {
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    window: {}
  });
  const normalized = s.window.normalizeState({ log: {}, td: {} });
  assert.equal(normalized.tour.complete, false);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test tests/guided-tour.test.js`
Expected: FAIL — `fresh.tour` is undefined.

- [ ] **Step 3: Add the state flag**

In `core/state.js`, replace:

```js
      onboarding:{complete:false,step:0},
```

with:

```js
      onboarding:{complete:false,step:0},
      tour:{complete:false},
```

Also add the missing export next to `window.freshState = freshState;` at `core/state.js:271`:

```js
  window.normalizeState = normalizeState;
```

`normalizeState()` already copies every key from `freshState()` into stored state (`for (var k of Object.keys(d)) if (!(k in p)) p[k] = d[k];`), so no other state change is needed.

- [ ] **Step 4: Register the script for offline use**

In `core/precache-manifest.js`, replace:

```js
  "features/onboarding.js",
```

with:

```js
  "features/onboarding.js",
  "features/guided-tour.js",
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `node --test tests/guided-tour.test.js`
Expected: PASS (2 tests).

- [ ] **Step 6: Commit**

```bash
git add core/state.js core/precache-manifest.js tests/guided-tour.test.js
git commit -m "feat(tour): add tour completion state and offline registration"
```

---

### Task 2: HTML skeleton and rail cleanup

**Files:**
- Modify: `index.html:158-184` (rail), `index.html:199-206` (header), `index.html:471-474` (overlay + script)
- Modify: `styles/main.css` (rail cleanup block near line 7251)
- Test: `tests/html.test.js`

**Interfaces:**
- Consumes: `window.startGuidedTour({replay:true})` (implemented in Task 3).
- Produces: `#iqTourOverlay` element, `#iqTourHelpBtn`, `.iq-tour-replay` button, rail `.iq-rail-group-title` "Sections".

- [ ] **Step 1: Write the failing test**

Add to `tests/html.test.js`:

```js
test('guided tour overlay, script and replay entries exist', () => {
  assert.ok(html.includes('id="iqTourOverlay"'), 'tour overlay element missing');
  assert.ok(html.includes('src="features/guided-tour.js?v=1" defer'), 'tour script must be deferred');
  assert.ok(html.includes('id="iqTourHelpBtn"'), 'header help button missing');
  assert.ok(html.includes('class="iq-rail-browse-btn iq-tour-replay"'), 'rail replay button missing');
  assert.ok((html.match(/id="iqTourOverlay"/g) || []).length === 1, 'duplicate tour overlay id');
});

test('rail keeps a Sections label and all original destinations', () => {
  assert.ok(html.includes('data-i18n-text="Sections">Sections'), 'rail Sections label missing');
  for (const cat of ['ibadah', 'worship', 'knowledge', 'profile_main']) {
    assert.ok(html.includes('data-cat="' + cat + '"'), 'rail destination missing: ' + cat);
  }
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test tests/html.test.js`
Expected: FAIL — overlay/script/buttons absent.

- [ ] **Step 3: Add the rail Sections label**

In `index.html`, replace:

```html
    <div class="iq-rail-nav" role="tablist" aria-label="Sections">
```

with:

```html
    <div class="iq-rail-group-title" data-i18n-text="Sections">Sections</div>
    <div class="iq-rail-nav" role="tablist" aria-label="Sections">
```

- [ ] **Step 4: Add the rail replay button**

In `index.html`, replace:

```html
    <div class="iq-rail-footer">
      <button type="button" class="iq-rail-browse-btn" onclick="window.openIqDrawer && window.openIqDrawer()"><svg class="iq-bento-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg><span data-i18n-text="All Sections">All Sections</span></button>
    </div>
```

with:

```html
    <div class="iq-rail-footer">
      <button type="button" class="iq-rail-browse-btn" onclick="window.openIqDrawer && window.openIqDrawer()"><svg class="iq-bento-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg><span data-i18n-text="All Sections">All Sections</span></button>
      <button type="button" class="iq-rail-browse-btn iq-tour-replay" onclick="window.startGuidedTour && window.startGuidedTour({replay:true})" aria-label="Take the tour" data-i18n-text="Take the tour"><svg class="iq-bento-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.7.3-.9.8-.9 1.7"/><path d="M12 17h.01"/></svg><span data-i18n-text="Take the tour">Take the tour</span></button>
    </div>
```

- [ ] **Step 5: Add the header help button**

In `index.html`, replace:

```html
      <button type="button" class="iq-icon-btn" id="iqNotifBtn" onclick="window.openNotifDrawer && window.openNotifDrawer()" aria-label="Open notifications"><img class="iq-icon iq-notif-icon" src="assets/icons/emoji_u1f514.png" alt="🔔" width="24" height="24" decoding="async"></button>
```

with:

```html
      <button type="button" class="iq-icon-btn iq-tour-help" id="iqTourHelpBtn" onclick="window.startGuidedTour && window.startGuidedTour({replay:true})" aria-label="Take the tour" title="Take the tour"><svg class="iq-bento-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.3c-.7.3-.9.8-.9 1.7"/><path d="M12 17h.01"/></svg></button>
      <button type="button" class="iq-icon-btn" id="iqNotifBtn" onclick="window.openNotifDrawer && window.openNotifDrawer()" aria-label="Open notifications"><img class="iq-icon iq-notif-icon" src="assets/icons/emoji_u1f514.png" alt="🔔" width="24" height="24" decoding="async"></button>
```

- [ ] **Step 6: Add overlay element and script tag**

In `index.html`, replace:

```html
<div id="onboardingOverlay" style="display:none"></div>
<script src="features/onboarding.js?v=2" defer></script>
```

with:

```html
<div id="onboardingOverlay" style="display:none"></div>
<div id="iqTourOverlay" style="display:none"></div>
<script src="features/onboarding.js?v=2" defer></script>
<script src="features/guided-tour.js?v=1" defer></script>
```

- [ ] **Step 7: Add rail cleanup CSS**

Append after the `@media (min-width: 1024px)` block at `styles/main.css:7251-7258`:

```css
/* Guided tour rail entry + wayfinding rhythm */
.iq-rail-nav .iq-rail-group-title { margin-bottom: 2px; }
.iq-rail-sub-btn { min-height: 44px; }
.iq-rail-browse-btn { min-height: 44px; }
.iq-rail-footer { flex-direction: column; gap: 6px; }
.iq-rail-browse-btn.iq-tour-replay {
  border-color: transparent;
  background: transparent;
  color: var(--text3, var(--text2));
}
.iq-rail-browse-btn.iq-tour-replay:hover {
  border-color: var(--accent-border);
  background: var(--accent-bg);
  color: var(--accent-dark);
}
```

Note: `.iq-rail-group-title` already exists at line 7144; `.iq-rail-sub-btn.active` already exists at line 7192 — do not duplicate them. The existing `<1024px` rule hides `.iq-rail-quick-group`, `.iq-rail-footer` and `.iq-rail-summary`, so all rail changes are desktop-only by design.

- [ ] **Step 8: Run the tests**

Run: `node --test tests/html.test.js`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add index.html styles/main.css tests/html.test.js
git commit -m "feat(tour): add overlay skeleton, replay entries and rail cleanup"
```

---

### Task 3: Guided tour module core

**Files:**
- Create: `features/guided-tour.js`
- Test: `tests/guided-tour.test.js`

**Interfaces:**
- Consumes: `window.t`, `window.escapeHTML`, `iqIcon`, `S`, `saveState` (all optional/guarded).
- Produces: `window.startGuidedTour(opts?)`, `window.nextTourStep()`, `window.prevTourStep()`, `window.skipTour()`, `window.isTourActive()`, `window.__iqTourSteps`, `window.__iqTourResolve`.

- [ ] **Step 1: Write the failing tests**

Append to `tests/guided-tour.test.js`:

```js
function loadTour(overrides) {
  return loadFile(path.join(ROOT, 'features', 'guided-tour.js'), Object.assign({
    S: { tour: { complete: false } },
    saveState: () => {},
    document: {
      activeElement: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      getElementById: () => null,
      querySelector: () => null
    },
    window: {
      t: (k) => k,
      matchMedia: () => ({ matches: false }),
      innerWidth: 390,
      innerHeight: 780,
      addEventListener: () => {},
      removeEventListener: () => {}
    }
  }, overrides || {}));
}

test('tour step table is complete and adaptive', () => {
  const s = loadTour();
  const steps = s.window.__iqTourSteps;
  assert.equal(steps.length, 7);
  steps.forEach((step, i) => {
    assert.ok(step.title && step.text, 'step ' + i + ' needs title and text');
    assert.ok('desktop' in step && 'mobile' in step, 'step ' + i + ' needs both targets');
    assert.ok(step.desktop !== undefined && step.mobile !== undefined, 'step ' + i + ' target undefined');
  });
  assert.equal(steps[1].desktop, '.iq-rail-nav');
  assert.equal(steps[1].mobile, '#iqMenuBtn');
  assert.equal(steps[5].mobile, '.global-search');
});

test('resolveTourTarget returns null for hidden or missing elements', () => {
  const s = loadTour();
  const hidden = { offsetParent: null, getClientRects: () => [] };
  const s2 = loadTour({ document: {
    querySelector: () => hidden,
    activeElement: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    getElementById: () => null
  }});
  assert.equal(s2.window.__iqTourResolve(s2.window.__iqTourSteps[1]), null);
  const visible = { offsetParent: {}, getClientRects: () => [{}] };
  const s3 = loadTour({ document: {
    querySelector: () => visible,
    activeElement: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    getElementById: () => null
  }});
  assert.equal(s3.window.__iqTourResolve(s3.window.__iqTourSteps[1]), visible);
});

test('startGuidedTour respects completion and replay', () => {
  const done = loadTour({ S: { tour: { complete: true } } });
  done.window.startGuidedTour();
  assert.equal(done.window.isTourActive(), false);
  done.window.startGuidedTour({ replay: true });
  assert.equal(done.window.isTourActive(), true);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/guided-tour.test.js`
Expected: FAIL — `window.__iqTourSteps` is undefined.

- [ ] **Step 3: Create the module**

Create `features/guided-tour.js` with exactly:

```js
/* features/guided-tour.js — adaptive spotlight tour for navigation wayfinding */
(function () {
  var STEPS = [
    { icon: 'sparkles', title: 'Welcome to your Sanctuary', text: 'This 1-minute tour shows you where to go and how to explore. Tap Next to begin.', desktop: null, mobile: null },
    { icon: 'compass', title: 'Move between sections', text: 'Home, Worship, Knowledge and Profile live here. On a phone, tap All Sections to see the whole map.', desktop: '.iq-rail-nav', mobile: '#iqMenuBtn' },
    { icon: 'today', title: "Today's Focus", text: 'Your daily snapshot: progress ring, next prayer and a 7-day rhythm. Tap Details for the full plan.', desktop: '#iqHeroChallenge', mobile: '#iqHeroChallenge' },
    { icon: 'mosque', title: 'Log a prayer', text: 'Tap a prayer to log it. Qada makes up a missed one; the info button explains the details.', desktop: '#prayerArea', mobile: '#prayerArea' },
    { icon: 'beads', title: 'Daily challenges', text: 'Dhikr, Quran, Masjid visits and quests — tap any card to jump straight in.', desktop: '#iqFeedArea', mobile: '#iqFeedArea' },
    { icon: 'search', title: 'Find anything', text: 'All Sections holds every topic; the search box finds duas, fiqh and Prophetic ways instantly.', desktop: '.iq-rail-browse-btn', mobile: '.global-search' },
    { icon: 'sparkles', title: 'You are ready', text: 'Begin with one small sincere act. Replay this tour anytime from Take the tour.', desktop: null, mobile: null }
  ];

  var active = false;
  var index = 0;
  var returnFocus = null;

  function tr(k) {
    return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(k) : k;
  }
  function esc(v) {
    return (typeof window !== 'undefined' && typeof window.escapeHTML === 'function')
      ? window.escapeHTML(String(v == null ? '' : v))
      : String(v == null ? '' : v);
  }
  function icon(name) {
    return (typeof iqIcon === 'function') ? iqIcon(name) : '';
  }
  function isDesktop() {
    return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(min-width: 1024px)').matches);
  }
  function resolveTarget(step) {
    var sel = (isDesktop() ? step.desktop : step.mobile) || step.desktop || step.mobile;
    if (!sel || typeof document === 'undefined' || !document.querySelector) return null;
    var el = document.querySelector(sel);
    if (!el) return null;
    if (el.offsetParent === null && (!el.getClientRects || el.getClientRects().length === 0)) return null;
    return el;
  }
  function dots() {
    var out = '';
    for (var i = 0; i < STEPS.length; i++) out += '<span class="iq-tour-dot' + (i === index ? ' active' : '') + '"></span>';
    return out;
  }
  function spotStyle(el) {
    if (!el.getBoundingClientRect) return null;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    var pad = 6;
    var radius = (typeof getComputedStyle === 'function') ? (parseFloat(getComputedStyle(el).borderRadius) || 12) : 12;
    return 'left:' + Math.max(0, r.left - pad) + 'px;top:' + Math.max(0, r.top - pad) +
      'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) +
      'px;border-radius:' + radius + 'px;';
  }
  function cardClass(spot, rect) {
    if (!spot) return ' class="iq-tour-card centered"';
    var vw = (typeof window !== 'undefined' && window.innerWidth) || (typeof document !== 'undefined' && document.documentElement && document.documentElement.clientWidth) || 1024;
    if (vw < 640 || !rect) return ' class="iq-tour-card sheet"';
    var left = rect.right + 16;
    if (left + 340 > vw) left = Math.max(12, rect.left - 352);
    var top = Math.min(Math.max(12, rect.top), Math.max(12, ((typeof window !== 'undefined' && window.innerHeight) || 800) - 300));
    return ' class="iq-tour-card" style="left:' + left + 'px;top:' + top + 'px;"';
  }
  function renderTourStep() {
    if (!active || typeof document === 'undefined') return;
    var ov = document.getElementById('iqTourOverlay');
    if (!ov) return;
    var step = STEPS[index];
    var target = resolveTarget(step);
    var rect = (target && target.getBoundingClientRect) ? target.getBoundingClientRect() : null;
    var spot = target ? spotStyle(target) : null;
    if (target && target.scrollIntoView) target.scrollIntoView({ block: 'center' });
    ov.innerHTML = '<div class="iq-tour-backdrop' + (spot ? '' : ' centered') + '" onclick="window.skipTour()"></div>' +
      (spot ? '<div class="iq-tour-spotlight" style="' + spot + '"></div>' : '') +
      '<div' + cardClass(spot, rect) + ' role="dialog" aria-modal="true" aria-live="polite" aria-label="' + esc(tr('Guided tour')) + '">' +
        '<div class="iq-tour-head"><span class="iq-tour-step">' + esc(tr('Step')) + ' ' + (index + 1) + ' / ' + STEPS.length + '</span>' +
          '<button type="button" class="iq-tour-close" onclick="window.skipTour()" aria-label="' + esc(tr('Close tour')) + '">&times;</button></div>' +
        '<div class="iq-tour-icon">' + icon(step.icon) + '</div>' +
        '<h2>' + esc(tr(step.title)) + '</h2>' +
        '<p>' + esc(tr(step.text)) + '</p>' +
        '<div class="iq-tour-dots">' + dots() + '</div>' +
        '<div class="iq-tour-actions">' +
          (index > 0
            ? '<button type="button" class="iq-tour-btn" onclick="window.prevTourStep()">' + esc(tr('Back')) + '</button>'
            : '<span></span>') +
          '<button type="button" class="iq-tour-btn" onclick="window.skipTour()">' + esc(tr('Skip')) + '</button>' +
          '<button type="button" class="iq-tour-btn iq-tour-next" onclick="window.nextTourStep()">' +
            esc(tr(index === STEPS.length - 1 ? 'Begin' : 'Next')) + '</button>' +
        '</div>' +
      '</div>';
    ov.style.display = 'flex';
    var firstBtn = ov.querySelector && ov.querySelector('.iq-tour-next');
    if (firstBtn && firstBtn.focus) firstBtn.focus();
  }
  function finishTour() {
    if (!active) return;
    active = false;
    if (typeof S !== 'undefined' && S) {
      if (!S.tour) S.tour = {};
      S.tour.complete = true;
      if (typeof saveState === 'function') saveState();
    }
    if (typeof document !== 'undefined') {
      var ov = document.getElementById('iqTourOverlay');
      if (ov) { ov.style.display = 'none'; ov.innerHTML = ''; }
      document.removeEventListener('keydown', onKey);
      if (returnFocus && returnFocus.focus) returnFocus.focus();
    }
    returnFocus = null;
  }
  function trapFocus(e) {
    var ov = document.getElementById('iqTourOverlay');
    if (!ov || !ov.querySelectorAll) return;
    var btns = ov.querySelectorAll('button');
    if (!btns.length) return;
    var first = btns[0], last = btns[btns.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function onKey(e) {
    if (!active) return;
    if (e.key === 'Escape') { e.preventDefault(); finishTour(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); nextTourStep(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prevTourStep(); }
    else if (e.key === 'Tab') { trapFocus(e); }
  }
  function startGuidedTour(opts) {
    var replay = !!(opts && opts.replay);
    if (!replay && typeof S !== 'undefined' && S && S.tour && S.tour.complete) return;
    if (typeof document === 'undefined') return;
    if (typeof S !== 'undefined' && S && !S.tour) S.tour = { complete: false };
    active = true;
    index = 0;
    returnFocus = document.activeElement || null;
    document.addEventListener('keydown', onKey);
    renderTourStep();
  }
  function nextTourStep() {
    if (!active) return;
    if (index >= STEPS.length - 1) { finishTour(); return; }
    index++;
    renderTourStep();
  }
  function prevTourStep() {
    if (!active || index === 0) return;
    index--;
    renderTourStep();
  }

  window.startGuidedTour = startGuidedTour;
  window.nextTourStep = nextTourStep;
  window.prevTourStep = prevTourStep;
  window.skipTour = finishTour;
  window.finishTour = finishTour;
  window.isTourActive = function () { return active; };
  window.__iqTourSteps = STEPS;
  window.__iqTourResolve = resolveTarget;
})();
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/guided-tour.test.js`
Expected: PASS (5 tests).

- [ ] **Step 5: Check syntax and commit**

```bash
node scripts/check-syntax.js
git add features/guided-tour.js tests/guided-tour.test.js
git commit -m "feat(tour): add adaptive spotlight tour module"
```

---

### Task 4: Tour overlay styles

**Files:**
- Modify: `styles/main.css` (after the onboarding styles block ending near line 3010)
- Test: `tests/html.test.js`

**Interfaces:**
- Consumes: class names emitted by Task 3 (`.iq-tour-backdrop`, `.iq-tour-spotlight`, `.iq-tour-card`, `.iq-tour-dot`, `.iq-tour-btn`, `.iq-tour-next`).
- Produces: spotlight ring, centered/sheet card layouts, reduced-motion behavior.

- [ ] **Step 1: Write the failing test**

Add to `tests/html.test.js`:

```js
test('guided tour overlay styles define spotlight, card and reduced motion', () => {
  for (const rule of ['#iqTourOverlay', '.iq-tour-spotlight', '.iq-tour-card.centered', '.iq-tour-card.sheet', 'prefers-reduced-motion']) {
    assert.ok(css.includes(rule), 'missing tour style: ' + rule);
  }
  assert.ok(/#iqTourOverlay[^}]*z-index:\s*2100/.test(css), 'tour overlay must use z-index 2100');
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test tests/html.test.js`
Expected: FAIL — tour styles missing.

- [ ] **Step 3: Add the styles**

Insert after the `.onboarding-btn:hover` rule near `styles/main.css:3010`:

```css
/* ══════════════════════════════════════════════════════════════
   GUIDED TOUR — SPOTLIGHT OVERLAY
   ══════════════════════════════════════════════════════════════ */
#iqTourOverlay { position: fixed; inset: 0; z-index: 2100; display: none; align-items: center; justify-content: center; }
.iq-tour-backdrop { position: absolute; inset: 0; background: transparent; }
.iq-tour-backdrop.centered { background: var(--overlay); backdrop-filter: blur(3px); }
.iq-tour-spotlight {
  position: absolute;
  box-shadow: 0 0 0 9999px rgba(3, 20, 16, 0.62), 0 0 0 3px rgba(243, 220, 159, 0.9);
  pointer-events: none;
  animation: iqTourPulse 1.8s ease-in-out infinite;
}
@keyframes iqTourPulse {
  0%, 100% { box-shadow: 0 0 0 9999px rgba(3, 20, 16, 0.62), 0 0 0 3px rgba(243, 220, 159, 0.9); }
  50% { box-shadow: 0 0 0 9999px rgba(3, 20, 16, 0.62), 0 0 0 6px rgba(243, 220, 159, 0.55); }
}
.iq-tour-card {
  position: absolute;
  z-index: 2;
  width: min(340px, calc(100vw - 24px));
  padding: 16px;
  background: var(--card-bg);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.3);
  text-align: start;
}
.iq-tour-card.centered { position: relative; width: min(360px, calc(100vw - 24px)); }
.iq-tour-card.sheet { inset-inline: 12px; bottom: 12px; top: auto !important; width: auto; }
.iq-tour-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.iq-tour-step { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text2); }
.iq-tour-close { min-width: 44px; min-height: 44px; border: none; background: transparent; color: var(--text2); font-size: 1.4rem; cursor: pointer; }
.iq-tour-icon { font-size: 2rem; color: var(--accent); margin-bottom: 6px; }
.iq-tour-card h2 { margin: 0 0 8px; font-family: var(--font-heading); font-size: 1.15rem; color: var(--text); }
.iq-tour-card p { margin: 0 0 12px; font-size: 0.88rem; line-height: 1.55; color: var(--text2); }
.iq-tour-dots { display: flex; gap: 6px; justify-content: center; margin-bottom: 12px; }
.iq-tour-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--border); }
.iq-tour-dot.active { background: var(--accent); }
.iq-tour-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.iq-tour-btn { min-height: 44px; padding: 8px 14px; border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); background: transparent; color: var(--text2); font-family: var(--font); font-size: 0.85rem; font-weight: 600; cursor: pointer; }
.iq-tour-btn:hover { background: var(--accent-bg); color: var(--accent-dark); }
.iq-tour-next { border-color: var(--accent); background: var(--accent); color: var(--accent-contrast, var(--on-accent)); }
.iq-tour-next:hover { background: var(--accent-hover, var(--accent-dark)); color: var(--accent-contrast, var(--on-accent)); }
@media (prefers-reduced-motion: reduce) {
  .iq-tour-spotlight { animation: none; }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test tests/html.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add styles/main.css tests/html.test.js
git commit -m "feat(tour): add spotlight overlay styles with reduced motion"
```

---

### Task 5: One-time hook after setup onboarding

**Files:**
- Modify: `features/onboarding.js:176-187`
- Test: `tests/guided-tour.test.js`

**Interfaces:**
- Consumes: `window.startGuidedTour()` from Task 3.
- Produces: tour starts once when setup completes; replay never touches `S.onboarding`.

- [ ] **Step 1: Write the failing test**

Append to `tests/guided-tour.test.js`:

```js
test('completeOnboarding schedules the guided tour once', async () => {
  let calls = 0;
  const s = loadFile(path.join(ROOT, 'features', 'onboarding.js'), {
    S: { onboarding: { complete: false, step: 4 }, tour: { complete: false } },
    saveState: () => {},
    toast: () => {},
    setTimeout,
    document: { getElementById: () => null },
    window: { t: (k) => k, startGuidedTour: () => { calls++; } }
  });
  s.window.completeOnboarding();
  assert.equal(s.S.onboarding.complete, true);
  assert.equal(calls, 0);
  await new Promise((resolve) => setTimeout(resolve, 450));
  assert.equal(calls, 1);
});

test('replay resets tour step without clearing setup completion', () => {
  const s = loadTour({ S: { onboarding: { complete: true, step: 4 }, tour: { complete: true } } });
  s.window.startGuidedTour({ replay: true });
  assert.equal(s.window.isTourActive(), true);
  assert.equal(s.S.onboarding.complete, true);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test tests/guided-tour.test.js`
Expected: FAIL — tour not scheduled after `completeOnboarding()`.

- [ ] **Step 3: Hook the tour into onboarding completion**

In `features/onboarding.js`, replace inside `completeOnboarding()`:

```js
    if (typeof toast === 'function') toast(iqIcon('sparkles'), _tr('Assalamu Alaikum! Welcome to Ibadah Quest.'), false, 2400);
```

with:

```js
    if (typeof toast === 'function') toast(iqIcon('sparkles'), _tr('Assalamu Alaikum! Welcome to Ibadah Quest.'), false, 2400);
    // Teach navigation once, after the setup wizard closes and the shell settles.
    setTimeout(function () {
      if (typeof window.startGuidedTour === 'function') window.startGuidedTour();
    }, 400);
```

The existing `startOnboarding()` (manual replay from Profile) will also emit this call, but `startGuidedTour()` checks `S.tour.complete` and returns early, so the tour only appears the first time.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `node --test tests/guided-tour.test.js`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add features/onboarding.js tests/guided-tour.test.js
git commit -m "feat(tour): launch navigation tour after setup onboarding"
```

---

### Task 6: Full verification

**Files:** none (verification only)

- [ ] **Step 1: Syntax gate**

Run: `node scripts/check-syntax.js`
Expected: clean, zero errors.

- [ ] **Step 2: Full test suite**

Run: `node --test`
Expected: all tests pass (previous 602+ plus 10 new tests).

- [ ] **Step 3: Git hygiene**

Run: `git status --short`
Expected: clean working tree.

- [ ] **Step 4: Manual browser checks**

Serve with `npx serve .` and verify:
1. Fresh profile → intro → 5-step setup → welcome toast → tour appears automatically.
2. Next/Back move through all 7 steps; Skip and last-step Begin close it.
3. Reload → tour does not auto-play again.
4. Click "Take the tour" in the rail footer and the header help button → tour replays.
5. Set viewport to 375px → step 2 spotlights `#iqMenuBtn`, step 6 spotlights `.global-search`; the rail is never spotlighted.
6. Switch language to العربية → card mirrors via logical properties (`inset-inline`, `text-align: start`), Back/Next labels remain readable, and spotlight geometry stays aligned to the target's viewport rectangle.
7. Keyboard: ArrowRight/ArrowLeft navigate, Esc closes, Tab stays inside the card.

No commit needed for this task.
