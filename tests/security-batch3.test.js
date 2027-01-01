'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeLs(initial = {}) {
  const store = Object.assign({}, initial);
  return {
    store,
    get length() { return Object.keys(store).length; },
    key: (i) => Object.keys(store)[i] ?? null,
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
}

test('HIGH-06: toast escapes untrusted HTML payloads while preserving safe <br> line breaks', () => {
  const toastEl = {
    innerHTML: '',
    style: {},
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      contains(c) { return this._s.has(c); }
    },
    onclick: null
  };
  const ctx = {
    console,
    setTimeout: () => 1,
    clearTimeout: () => {},
    document: {
      activeElement: null,
      getElementById: (id) => (id === 'toastOverlay' ? toastEl : null),
      addEventListener: () => {}
    },
    window: {}
  };
  ctx.window = ctx;
  ctx.escapeHTML = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', 'dialogs.js'), 'utf8'), ctx, { filename: 'core/dialogs.js' });

  ctx.toast('🕌', 'Checked in at <img src=x onerror="window.__xss=1">!', false, 2400);
  assert.ok(!toastEl.innerHTML.includes('<img'), 'toast must escape raw HTML img tag');
  assert.ok(toastEl.innerHTML.includes('&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;'));

  ctx.toast('<span class="iq-badge"></span>', 'Achievement Unlocked:<br><bdi dir="ltr">+50 XP</bdi>', true, 2400);
  assert.ok(toastEl.innerHTML.includes('Achievement Unlocked:<br><bdi dir="ltr">+50 XP</bdi>'));
  assert.ok(!toastEl.innerHTML.includes('<script'));
});

test('HIGH-07: Backup allowlist and validateBackup block dangerous keys and unsafe active user IDs', () => {
  const ctx = { console, window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', 'backup.js'), 'utf8'), ctx, { filename: 'core/backup.js' });
  const B = ctx.window.Backup;
  assert.equal(typeof B.isAllowedBackupKey, 'function', 'Backup.isAllowedBackupKey must exist');
  assert.equal(B.isAllowedBackupKey('iq9_user_default'), true);
  assert.equal(B.isAllowedBackupKey('iq9_active_user'), true);
  assert.equal(B.isAllowedBackupKey('iqTheme'), true);
  assert.equal(B.isAllowedBackupKey('iq_zakat_inputs'), true);
  assert.equal(B.isAllowedBackupKey('iq_sec_default'), false);
  assert.equal(B.isAllowedBackupKey('iq_supabase_auth'), false);
  assert.equal(B.isAllowedBackupKey('iq_cloud_user'), false);
  assert.equal(B.isAllowedBackupKey('__injected_arbitrary_key__'), false);
  assert.equal(B.isAllowedBackupKey('__proto__'), false);

  const badUser = B.validateBackup({ _version: '2.0', iq9_active_user: '<img src=x onerror=1>' });
  assert.equal(badUser.ok, false, 'unsafe iq9_active_user must be rejected');
});

test('HIGH-07: importDataLS drops disallowed keys including iq_sec_default and iq_supabase_auth', () => {
  const ls = makeLs({ iq_sec_default: '{"hasPin":true,"salt":"s","hash":"h"}' });
  const bCtx = { console, window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', 'backup.js'), 'utf8'), bCtx, { filename: 'core/backup.js' });
  const ctx = {
    console,
    localStorage: ls,
    document: { getElementById: () => null },
    window: {}
  };
  ctx.window = ctx;
  ctx.Backup = bCtx.window.Backup;
  ctx.loadState = () => ({ xp: 10 });
  ctx.initApp = () => {};
  ctx.toast = () => {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', 'data-transfer.js'), 'utf8'), ctx, { filename: 'core/data-transfer.js' });

  ctx.DataTransfer.importDataLS({
    iq9_active_user: 'default',
    iq9_user_default: { xp: 10 },
    iq_sec_default: '{"hasPin":false}',
    iq_supabase_auth: 'attacker-token',
    __injected_arbitrary_key__: 'pwned'
  });

  assert.equal(ls.store.iq_sec_default, '{"hasPin":true,"salt":"s","hash":"h"}', 'PIN lock must not be overwritten by backup');
  assert.equal(ls.store.iq_supabase_auth, undefined, 'auth token must not be injected');
  assert.equal(ls.store.__injected_arbitrary_key__, undefined, 'arbitrary key must be dropped');
  assert.ok(ls.store.iq9_user_default, 'allowed user state key must be imported');
});

test('HIGH-07: Storage.importAll drops disallowed keys from IndexedDB writes', async () => {
  const written = {};
  const bCtx = { console, window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', 'backup.js'), 'utf8'), bCtx, { filename: 'core/backup.js' });
  const fakeDb = {
    transaction: () => {
      const tx = {
        oncomplete: null,
        onerror: null,
        objectStore: () => ({
          put: (val, key) => { written[key] = val; }
        })
      };
      setTimeout(() => { if (tx.oncomplete) tx.oncomplete(); }, 0);
      return tx;
    }
  };
  const ctx = {
    console,
    window: { Backup: bCtx.window.Backup }
  };
  ctx.window.indexedDB = {
    open: () => {
      const req = { result: fakeDb, onsuccess: null, onupgradeneeded: null, onerror: null };
      setTimeout(() => { if (req.onsuccess) req.onsuccess(); }, 0);
      return req;
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', 'storage.js'), 'utf8'), ctx, { filename: 'core/storage.js' });
  await ctx.window.Storage.init();
  await ctx.window.Storage.importAll({
    default: { xp: 5 },
    iq9_user_default: { xp: 5 },
    iq_sec_default: '{"hasPin":false}',
    iq_supabase_auth: 'evil',
    __injected__: 'bad'
  });
  assert.ok(written.iq9_user_default || written.default);
  assert.equal(written.iq_sec_default, undefined);
  assert.equal(written.iq_supabase_auth, undefined);
  assert.equal(written.__injected__, undefined);
});
