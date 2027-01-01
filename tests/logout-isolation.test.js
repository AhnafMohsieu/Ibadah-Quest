'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('BLK-01: logout clears local user worship state, zakat inputs, PIN, preimport snapshots, and legacy iq-cdn-v1 cache', async () => {
  const lsData = {
    iq9_active_user: 'default',
    iq9_user_default: JSON.stringify({ xp: 26, tp: 3, _cloudUserId: 'u-A' }),
    iq_zakat_inputs: JSON.stringify({ zkCash: '50000' }),
    iq_sec_default: JSON.stringify({ hasPin: true, salt: 'ab', hash: 'cd' }),
    iq9_preimport_1: '{"keys":{}}',
    iq9_preimport_2: '{"keys":{}}',
    iq_cloud_last_sync_uA: '2027-01-01T00:00:00Z',
    iq_intro_seen: '1',
    unrelated_key: 'keep'
  };
  const ssData = { iq_session_authenticated: '1', iq_unlocked_default: '1' };
  const makeStore = (obj) => ({
    get length() { return Object.keys(obj).length; },
    key: (i) => Object.keys(obj)[i] || null,
    getItem: (k) => (k in obj ? obj[k] : null),
    setItem: (k, v) => { obj[k] = String(v); },
    removeItem: (k) => { delete obj[k]; }
  });
  let destroyedUser = null;
  let deletedCaches = [];
  let stateObj = { xp: 26, tp: 3, _cloudUserId: 'u-A', introSeen: true };
  let signedOut = false;

  const ctx = {
    console,
    navigator: { userAgent: 'Mozilla/5.0' },
    localStorage: makeStore(lsData),
    sessionStorage: makeStore(ssData),
    caches: {
      keys: async () => ['iq-cdn-v1', 'iq-cache-manifest'],
      delete: async (k) => { deletedCaches.push(k); return true; }
    },
    document: { getElementById: () => null },
    window: {}
  };
  ctx.window = ctx;
  ctx.freshState = () => ({ xp: 0, tp: 0, introSeen: false });
  ctx.saveState = () => { lsData.iq9_user_default = JSON.stringify(stateObj); };
  ctx.iqApplyTheme = () => {};
  ctx.renderAll = () => {};
  ctx.renderProfile = () => {};
  ctx.Storage = { destroy: async (u) => { destroyedUser = u; } };
  ctx.CloudSync = {
    flushPending: async () => ({ ok: true }),
    signOut: async () => { signedOut = true; return { ok: true }; }
  };

  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'data-transfer.js'), 'utf8');
  vm.runInNewContext(code, ctx, { filename: 'core/data-transfer.js' });
  ctx.DataTransfer.setBootHooks({
    getState: () => stateObj,
    setState: (n) => { stateObj = n; },
    getCurrentUser: () => 'default'
  });

  await ctx.DataTransfer.logout();

  assert.equal(signedOut, true);
  assert.equal(stateObj.xp, 0, 'in-memory state must reset to fresh');
  assert.equal(stateObj._cloudUserId, undefined, '_cloudUserId must be cleared');
  assert.equal(lsData.iq_zakat_inputs, undefined, 'zakat inputs must be wiped on sign-out');
  assert.equal(lsData.iq_sec_default, undefined, 'local PIN must be wiped on sign-out');
  assert.equal(lsData.iq9_preimport_1, undefined, 'preimport_1 must be wiped on sign-out');
  assert.equal(lsData.iq9_preimport_2, undefined, 'preimport_2 must be wiped on sign-out');
  assert.equal(lsData.iq_cloud_last_sync_uA, undefined, 'last sync timestamp must be wiped');
  assert.equal(lsData.iq_intro_seen, undefined, 'iq_intro_seen must be cleared');
  assert.equal(lsData.unrelated_key, 'keep', 'unrelated keys must stay untouched');
  assert.equal(destroyedUser, 'default', 'IndexedDB user store must be destroyed');
  assert.ok(deletedCaches.includes('iq-cdn-v1'), 'legacy iq-cdn-v1 cache must be purged on sign-out');
});
