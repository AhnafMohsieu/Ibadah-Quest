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
