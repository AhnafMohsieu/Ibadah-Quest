'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('BLK-03: StateStore updates in-memory state on storage event from another tab without save loop', () => {
  const listeners = {};
  let rendered = 0;
  let stateObj = { xp: 0, tp: 0, _localDirtyAt: 1000, schemaVersion: 2 };
  const lsData = {};
  const fakeWin = {
    StateSchema: {
      STATE_SCHEMA_VERSION: 2,
      freshState: () => ({ xp: 0, tp: 0, schemaVersion: 2 }),
      migrateState: (p) => p,
      normalizeState: (v) => v
    },
    addEventListener: (ev, fn) => { listeners[ev] = fn; },
    renderAll: () => { rendered++; }
  };
  const ctx = {
    console,
    window: fakeWin,
    localStorage: {
      getItem: (k) => lsData[k] || null,
      setItem: (k, v) => { lsData[k] = String(v); },
      removeItem: (k) => { delete lsData[k]; }
    },
    LEVELS: [{ m: 999, t: 'Companion' }],
    MAX_LEVEL: 999
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', 'state.js'), 'utf8'), ctx, { filename: 'core/state.js' });

  const store = fakeWin.createStateStore({
    window: fakeWin,
    localStorage: ctx.localStorage,
    getState: () => stateObj,
    setState: (n) => { stateObj = n; },
    getCurrentUser: () => 'default'
  });
  assert.equal(typeof store.bindStorageSync, 'function', 'StateStore must expose bindStorageSync');
  store.bindStorageSync();
  assert.equal(typeof listeners.storage, 'function', 'must register window storage event listener');

  // Incoming newer snapshot from Tab A
  listeners.storage({
    key: 'iq9_user_default',
    newValue: JSON.stringify({ xp: 120, tp: 5, _localDirtyAt: 2000, schemaVersion: 2 })
  });
  assert.equal(stateObj.tp, 5);
  assert.equal(stateObj.xp, 120);
  assert.equal(rendered, 1);
  assert.equal(lsData.iq9_user_default, undefined, 'storage sync must not write back to localStorage');

  // Older snapshot must be ignored
  listeners.storage({
    key: 'iq9_user_default',
    newValue: JSON.stringify({ xp: 10, tp: 0, _localDirtyAt: 500, schemaVersion: 2 })
  });
  assert.equal(stateObj.tp, 5, 'older snapshot must not overwrite newer tab state');
});
