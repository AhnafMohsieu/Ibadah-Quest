'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('MED-02: dead Component Gallery button and references are removed', () => {
  assert.doesNotMatch(read('core/dynamic.js'), /App\.openGallery|Component Gallery/);
  assert.doesNotMatch(read('core/dialogs.js'), /openGallery|renderComponentGallery/);
  assert.doesNotMatch(read('core/actions.js'), /openGallery/);
  assert.doesNotMatch(read('core/settings.js'), /renderComponentGallery/);
  assert.doesNotMatch(read('core/tabs.js'), /tabId\s*===\s*'gallery'|renderComponentGallery/);
});

test('MED-03: hashchange listener is registered and popstate parses #/<cat>/<tab> before goBackTab()', () => {
  const actions = read('core/actions.js');
  assert.match(actions, /window\._parseHashAndNavigate\s*=\s*_parseHashAndNavigate/);
  assert.match(actions, /addEventListener\('hashchange'/);

  const tabs = read('core/tabs.js');
  assert.match(tabs, /location\.hash[\s\S]*?_parseHashAndNavigate\(\)[\s\S]*?goBackTab\(\)/);

  // Runtime check on tabs.js popstate handler
  const listeners = {};
  const calls = [];
  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    location: { hash: '#/worship/quran' },
    history: { pushState: () => {}, replaceState: () => {} },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: {
      body: { setAttribute: () => {}, getAttribute: () => null },
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    window: {}
  };
  ctx.window = ctx;
  ctx.window.addEventListener = (ev, fn) => { listeners[ev] = fn; };
  ctx.window._parseHashAndNavigate = () => {
    calls.push('parseHash:' + ctx.location.hash);
    return true;
  };
  ctx.window.TAB_GROUPS = { ibadah: [{ id: 'today' }], worship: [{ id: 'dhikr' }, { id: 'quran' }] };
  ctx.window.S = { lastCat: 'ibadah', lastSub: 'today' };
  ctx.window.saveState = () => {};
  vm.runInNewContext(tabs, ctx, { filename: 'core/tabs.js' });

  assert.equal(typeof listeners.popstate, 'function');
  listeners.popstate({ state: null });
  assert.deepEqual(calls, ['parseHash:#/worship/quran']);
});

test('MED-04: signup with needsConfirmation re-renders signin form preserving email and banner', async () => {
  const els = {};
  const makeEl = (id) => ({
    id,
    value: '',
    textContent: '',
    disabled: false,
    style: { display: 'none' },
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); },
      remove(c) { this._set.delete(c); },
      contains(c) { return this._set.has(c); }
    },
    focus() {}
  });
  let renderedHtml = '';
  const overlay = makeEl('authOverlay');
  Object.defineProperty(overlay, 'innerHTML', {
    get() { return renderedHtml; },
    set(v) {
      renderedHtml = String(v);
      els.cloudAuthEmail = makeEl('cloudAuthEmail');
      els.cloudAuthPassword = makeEl('cloudAuthPassword');
      els.cloudAuthSuccess = makeEl('cloudAuthSuccess');
      els.cloudAuthError = makeEl('cloudAuthError');
      els.cloudAuthSubmitBtn = makeEl('cloudAuthSubmitBtn');
    }
  });
  els.authOverlay = overlay;
  els.cloudAuthEmail = makeEl('cloudAuthEmail');
  els.cloudAuthEmail.value = 'newuser@example.com';
  els.cloudAuthPassword = makeEl('cloudAuthPassword');
  els.cloudAuthPassword.value = 'StrongPass123';
  els.cloudAuthConfirm = makeEl('cloudAuthConfirm');
  els.cloudAuthConfirm.value = 'StrongPass123';
  els.cloudAuthSuccess = makeEl('cloudAuthSuccess');
  els.cloudAuthError = makeEl('cloudAuthError');
  els.cloudAuthSubmitBtn = makeEl('cloudAuthSubmitBtn');

  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: {
      getElementById: (id) => els[id] || null,
      querySelector: () => null
    },
    window: {},
    CloudSync: {
      signUp: async () => ({
        ok: true,
        needsConfirmation: true,
        message: 'Account created! Please confirm your email, then sign in.'
      })
    },
    currentUser: 'default',
    S: { introSeen: true }
  };
  ctx.window = ctx;
  vm.runInNewContext(read('features/auth.js'), ctx, { filename: 'features/auth.js' });

  await ctx.Auth.submitCloudAuth('signup');

  assert.match(
    renderedHtml,
    /submitCloudAuth\('signin'\)/,
    'form onsubmit must be re-rendered to signin after needsConfirmation'
  );
  assert.doesNotMatch(
    renderedHtml,
    /id="cloudAuthConfirm"/,
    'confirm password field must be gone in signin mode'
  );
  assert.equal(els.cloudAuthEmail.value, 'newuser@example.com');
  assert.equal(els.cloudAuthSuccess.style.display, 'block');
  assert.match(els.cloudAuthSuccess.textContent, /confirm your email/i);
});
