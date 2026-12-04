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
