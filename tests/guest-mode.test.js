'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('HIGH-01: Auth.continueAsGuest enables local guest mode and passes checkStartupAuth without Supabase user', () => {
  const ls = {};
  const ss = {};
  const overlay = { innerHTML: '', style: {}, classList: { add() {}, remove() {}, contains() { return false; } } };
  const makeStore = (o) => ({
    getItem: (k) => (k in o ? o[k] : null),
    setItem: (k, v) => { o[k] = String(v); },
    removeItem: (k) => { delete o[k]; }
  });
  const ctx = {
    console,
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
    localStorage: makeStore(ls),
    sessionStorage: makeStore(ss),
    currentUser: 'default',
    S: { introSeen: true },
    CloudSync: { getCachedUser: () => null },
    document: { getElementById: (id) => (id === 'authOverlay' ? overlay : null) },
    window: {}
  };
  ctx.window = ctx;
  ctx.isOnboardingComplete = () => true;
  ctx.renderAll = () => {};
  ctx.toast = () => {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'features', 'auth.js'), 'utf8'), ctx, { filename: 'features/auth.js' });

  ctx.Auth.show('login');
  assert.ok(overlay.innerHTML.includes('cloudAuthGuestBtn'), 'login screen must render Continue as Guest button');
  assert.equal(typeof ctx.Auth.continueAsGuest, 'function', 'Auth.continueAsGuest must be exported');

  ctx.Auth.continueAsGuest();
  assert.equal(ls.iq_guest_mode, '1');
  assert.equal(ctx.Auth.checkStartupAuth(), true, 'guest user must pass checkStartupAuth without cloud login');
});
