'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('MED-11: Arabic/Bangla i18n includes Today\'s Quests, Reminders, MISSED, EARLIER, Earlier, short AR Profile, and BiDi streak wrap', () => {
  const i18n = read('data/i18n.js');
  assert.match(i18n, /'Profile':\s*\{\s*ar:\s*'الملف'/);
  assert.match(i18n, /"Today's Quests":\s*\{/);
  assert.match(i18n, /'Reminders':\s*\{/);
  assert.match(i18n, /'MISSED':\s*\{/);
  assert.match(i18n, /'EARLIER':\s*\{/);
  assert.match(i18n, /'Earlier':\s*\{/);

  const dyn = read('core/dynamic.js');
  assert.match(dyn, /<bdi dir="ltr" class="iq-streak-val">|<span class="iq-streak-val"><bdi dir="ltr">/);
  const shell = read('features/iq-shell.js');
  assert.match(shell, /<bdi dir="ltr">.*iq-pct-label|<span class="iq-pct-label iq-tabular"><bdi dir="ltr">/s);
});

test('MED-13: index.html drops unused wss:// and adds referrer policy; privacy.html and 404.html include CSP and referrer policy', () => {
  const idx = read('index.html');
  assert.doesNotMatch(idx, /wss:\/\/qiglgufwxevdzoenbvqu\.supabase\.co/);
  assert.match(idx, /<meta name="referrer" content="strict-origin-when-cross-origin">/);

  for (const page of ['privacy.html', '404.html']) {
    const html = read(page);
    assert.match(html, /http-equiv="Content-Security-Policy"/, `${page} must include CSP meta tag`);
    assert.match(html, /<meta name="referrer" content="strict-origin-when-cross-origin">/, `${page} must include referrer policy`);
  }
});

test('MED-14: checkForAppUpdate rejects untrusted apkUrl and falls back to official GitHub releases URL', async () => {
  const warns = [];
  const opened = [];
  let confirmCb = null;
  const ctx = {
    console: { log: () => {}, warn: (...a) => warns.push(a.join(' ')), error: () => {} },
    URL,
    Date,
    fetch: async () => ({
      ok: true,
      json: async () => ({
        build: 999,
        version: '9.9.9',
        notes: 'Test update',
        apkUrl: 'https://evil.example/fake.apk'
      })
    }),
    window: {},
    document: { addEventListener: () => {} }
  };
  ctx.window = ctx;
  ctx.window.open = (u) => opened.push(u);
  ctx.window.iqConfirmDialog = (_t, _m, _l, cb) => { confirmCb = cb; };
  ctx.window.iqIcon = () => '';
  vm.runInNewContext(read('features/native-bridge.js'), ctx, { filename: 'features/native-bridge.js' });

  const res = await ctx.NativeBridge.checkForAppUpdate({ manual: true });
  assert.equal(res.ok, true);
  assert.equal(res.updateAvailable, true);
  assert.equal(res.apkUrl, 'https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-Android.apk');
  assert.ok(warns.some((w) => /apkUrl|untrusted|blocked/i.test(w)), 'must log warning when untrusted apkUrl is rejected');
  if (confirmCb) confirmCb();
  assert.deepEqual(opened, ['https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-Android.apk']);
});

test('MED-14: checkForAppUpdate allows valid GitHub releases https apkUrl', async () => {
  const validUrl = 'https://github.com/AhnafMohsieu/Ibadah-Quest/releases/download/v2.3.0/Ibadah-Quest-Android.apk';
  const ctx = {
    console,
    URL,
    Date,
    fetch: async () => ({
      ok: true,
      json: async () => ({ build: 999, version: '2.3.0', apkUrl: validUrl })
    }),
    window: {},
    document: { addEventListener: () => {} }
  };
  ctx.window = ctx;
  ctx.window.iqConfirmDialog = () => {};
  ctx.window.iqIcon = () => '';
  vm.runInNewContext(read('features/native-bridge.js'), ctx, { filename: 'features/native-bridge.js' });

  const res = await ctx.NativeBridge.checkForAppUpdate({ manual: true });
  assert.equal(res.apkUrl, validUrl);
});
