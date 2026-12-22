'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { loadFile } = require('./helpers/load.js');

const ROOT = path.join(__dirname, '..');

function setupTourSandbox(opts) {
  const options = opts || {};
  const tourOverlay = {
    style: { display: 'none' },
    innerHTML: '',
    attrs: {},
    classes: new Set(),
    classList: {
      add(c) { tourOverlay.classes.add(c); },
      remove(c) { tourOverlay.classes.delete(c); },
      contains(c) { return tourOverlay.classes.has(c); }
    },
    setAttribute(k, v) { tourOverlay.attrs[k] = v; },
    querySelector() { return null; }
  };
  const guideSheet = {
    attrs: { inert: '', 'aria-hidden': 'true' },
    classes: new Set(),
    classList: {
      add(c) { guideSheet.classes.add(c); },
      remove(c) { guideSheet.classes.delete(c); },
      contains(c) { return guideSheet.classes.has(c); }
    },
    setAttribute(k, v) { guideSheet.attrs[k] = v; },
    removeAttribute(k) { delete guideSheet.attrs[k]; }
  };
  const guideBody = { innerHTML: '' };
  const S = { tour: { complete: !!options.tourComplete }, onboarding: { complete: false } };
  let saved = 0;

  const sb = loadFile(path.join(ROOT, 'features', 'guided-tour.js'), {
    S,
    saveState: () => { saved++; },
    t: (s) => s,
    escapeHTML: (s) => String(s == null ? '' : s),
    iqFormatNum: (n) => String(n),
    iqIcon: (k) => '[' + k + ']',
    App: { switchCategory() {} },
    localStorage: {
      _d: {},
      getItem(k) { return this._d[k] || null; },
      setItem(k, v) { this._d[k] = String(v); }
    },
    document: {
      activeElement: null,
      getElementById(id) {
        if (id === 'iqTourOverlay') return tourOverlay;
        if (id === 'iqQuickGuideSheet') return guideSheet;
        if (id === 'iqQuickGuideBody') return guideBody;
        return null;
      },
      querySelector() { return null; },
      addEventListener() {},
      removeEventListener() {}
    },
    addEventListener() {},
    removeEventListener() {},
    setTimeout: (fn) => { fn(); return 1; }
  });

  return { sb, S, tourOverlay, guideSheet, guideBody, getSaved: () => saved };
}

test('guided-tour exports step table and controls cleanly', () => {
  const { sb } = setupTourSandbox();
  assert.ok(Array.isArray(sb.window.GUIDED_TOUR_STEPS), 'GUIDED_TOUR_STEPS array exported');
  assert.ok(sb.window.GUIDED_TOUR_STEPS.length >= 5, 'tour has at least 5 steps');
  for (const fn of ['startGuidedTour', 'maybeStartGuidedTour', 'closeGuidedTour', 'iqTourNext', 'iqTourPrev', 'openQuickGuide', 'closeQuickGuide']) {
    assert.strictEqual(typeof sb.window[fn], 'function', fn + ' must be exported');
  }
});

test('startGuidedTour opens overlay and closeGuidedTour marks S.tour.complete', () => {
  const { sb, S, tourOverlay, getSaved } = setupTourSandbox();
  sb.window.startGuidedTour();
  assert.strictEqual(tourOverlay.style.display, 'block');
  assert.ok(tourOverlay.innerHTML.includes('Welcome to Ibadah Quest'));

  sb.window.iqTourNext();
  assert.ok(tourOverlay.innerHTML.includes('Five Calm Pillars'));

  sb.window.closeGuidedTour(true);
  assert.strictEqual(tourOverlay.style.display, 'none');
  assert.strictEqual(S.tour.complete, true);
  assert.ok(getSaved() >= 1);
  assert.strictEqual(sb.window.maybeStartGuidedTour(), false, 'completed tour does not auto-replay');
});

test('openQuickGuide populates all 5 pillars and opens sheet cleanly', () => {
  const { sb, guideSheet, guideBody } = setupTourSandbox();
  sb.window.openQuickGuide();
  assert.ok(guideSheet.classes.has('open'), 'guide sheet should open');
  assert.strictEqual(guideSheet.attrs['aria-hidden'], 'false');
  assert.strictEqual('inert' in guideSheet.attrs, false);
  for (const label of ['Today', 'Quests', 'Practice', 'Knowledge', 'Profile']) {
    assert.ok(guideBody.innerHTML.includes(label), 'Quick Guide must list ' + label);
  }
  sb.window.closeQuickGuide();
  assert.ok(!guideSheet.classes.has('open'), 'guide sheet should close');
  assert.strictEqual(guideSheet.attrs['aria-hidden'], 'true');
});

test('intro-setup iqBeginFromWelcome goes straight to Quick Setup without forcing login', () => {
  let loginShown = false;
  let setupHidden = true;
  let mainHidden = false;
  const mainView = {
    setAttribute(k) { if (k === 'hidden') mainHidden = true; },
    removeAttribute(k) { if (k === 'hidden') mainHidden = false; }
  };
  const setupView = {
    setAttribute(k) { if (k === 'hidden') setupHidden = true; },
    removeAttribute(k) { if (k === 'hidden') setupHidden = false; }
  };
  const overlay = { style: {}, classList: { add() {}, remove() {} } };
  const sb = loadFile(path.join(ROOT, 'features', 'intro-setup.js'), {
    CloudSync: { getCachedUser: () => null },
    Auth: { show: () => { loginShown = true; } },
    document: {
      getElementById(id) {
        if (id === 'introOverlay') return overlay;
        if (id === 'introMainView') return mainView;
        if (id === 'introSetupView') return setupView;
        return null;
      }
    }
  });
  sb.window.iqBeginFromWelcome();
  assert.strictEqual(loginShown, false, 'guest user should not hit a forced login wall');
  assert.strictEqual(mainHidden, true, 'welcome view hidden');
  assert.strictEqual(setupHidden, false, 'quick setup view revealed');
});
