'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('MED-01 & MED-16: offline-first copy aligned, terms.html and .well-known/security.txt exist with CSP & privacy contact', () => {
  const syncSrc = read('core/cloud-sync.js');
  assert.match(syncSrc, /var ONLINE_ONLY = false;/);

  const offlineHtml = read('core/offline.html');
  assert.doesNotMatch(offlineHtml, /requires an internet connection/i);
  assert.match(offlineHtml, /Guest Mode/i);

  const privacy = read('privacy.html');
  assert.match(privacy, /offline-first/i);
  assert.match(privacy, /Minimum Age/i);
  assert.match(privacy, /terms\.html/);
  assert.match(privacy, /delete_my_account/);
  assert.doesNotMatch(privacy, /wss:\/\/qiglgufwxevdzoenbvqu\.supabase\.co/);

  const terms = read('terms.html');
  assert.match(terms, /http-equiv="Content-Security-Policy"/);
  assert.match(terms, /<meta name="referrer" content="strict-origin-when-cross-origin">/);
  assert.match(terms, /<main class="container">/);
  assert.match(terms, /13 years old/i);

  const secTxt = read('.well-known/security.txt');
  assert.match(secTxt, /Contact:\s*mailto:/);
  assert.match(secTxt, /advisories\/new/);
  assert.match(secTxt, /Expires:/);

  const guide = read('docs/user-guide.md');
  assert.doesNotMatch(guide, /Nothing is sent to any server\./);
});

test('LOW-05: 404.html uses relative favicon and home links instead of hardcoded /Ibadah-Quest/', () => {
  const html404 = read('404.html');
  assert.doesNotMatch(html404, /\/Ibadah-Quest\/assets\/icons\/favicon\.png/);
  assert.match(html404, /href="assets\/icons\/favicon\.png"/);
  assert.match(html404, /href="\.\/"/);
});

test('LOW-02: achievement toast keeps full-screen #toastOverlay pointer-events none', () => {
  const ov = {
    innerHTML: '',
    style: {},
    classList: { add() {}, remove() {}, contains() { return false; } }
  };
  const ctx = {
    console,
    setTimeout: () => 1,
    clearTimeout: () => {},
    window: {},
    document: { getElementById: (id) => (id === 'toastOverlay' ? ov : null), activeElement: null }
  };
  ctx.window = ctx;
  vm.runInNewContext(read('core/dialogs.js'), ctx, { filename: 'core/dialogs.js' });
  const escapeHTML = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dialogs = ctx.Dialogs.create({ document: ctx.document, window: ctx.window, escapeHTML, setTimeout: ctx.setTimeout, clearTimeout: ctx.clearTimeout });
  dialogs.toast('<span class="iq-badge">badge</span>', '<div class="ach-unlock-eyebrow">Achievement Unlocked</div><div class="ach-unlock-name">First Step</div><img src=x onerror=alert(1)>', false, 2000);
  assert.equal(ov.style.pointerEvents, 'none', '#toastOverlay must never swallow clicks across the viewport');
  assert.ok(ov.innerHTML.includes('<div class="ach-unlock-name">First Step</div>'), 'achievement unlock card markup must render cleanly');
  assert.ok(!ov.innerHTML.includes('<img src=x'), 'XSS payload inside achievement toast must remain escaped');
});

test('LOW-03 & LOW-12: prayer combo rolls back on same-day uncheck and streak scan cap exceeds 400 days', () => {
  const prayersSrc = read('core/prayers.js');
  assert.match(prayersSrc, /guard < 3650/, 'current_streak scan cap must not truncate at 400 days');

  const todayKey = '2027-01-02';
  const S = { log: { [todayKey]: { p: {}, d: {}, v: {} } }, tp: 0, xp: 0, lv: 1, cs: 0, bs: 0, pd: 0, tj: 0, combos: {} };
  const ctx = {
    console,
    Date,
    S,
    PRAYERS: [{ id: 'fajr', xp: 20 }, { id: 'dhuhr', xp: 20 }, { id: 'asr', xp: 20 }, { id: 'maghrib', xp: 20 }, { id: 'isha', xp: 20 }],
    VOLUNTARY: [],
    DEEDS: [],
    today: () => todayKey,
    tlog: () => S.log[todayKey],
    isFri: () => false,
    applyXpDelta: (n) => { S.xp += n; },
    spendXp: (n) => { S.xp = Math.max(0, S.xp - n); },
    playSound: () => {},
    checkQ: () => {},
    checkA: () => {},
    saveAndRenderDirty: () => {},
    window: {}
  };
  ctx.window = ctx;
  vm.runInNewContext(read('core/prayers.js'), ctx, { filename: 'core/prayers.js' });

  ctx.toggleP('fajr');
  assert.equal(S.combos.fajr.count, 1);
  assert.equal(S.combos.fajr.best, 1);
  ctx.toggleP('fajr');
  assert.equal(S.combos.fajr.count, 0, 'unchecking fajr same day must roll back combo count');
  assert.equal(S.combos.fajr.best, 0, 'unchecking fajr same day must roll back best reached only today');
});

test('LOW-04: compactDhikrSessions uses local formatDateKey instead of UTC toISOString', () => {
  const src = read('core/state-compaction.js');
  assert.doesNotMatch(src, /toISOString\(\)\.slice\(0,\s*10\)/);
  assert.match(src, /formatDateKey\(new Date\(ts\)\)/);
});

test('LOW-09: sync-queue stops retrying permanent 4xx errors and caps retries', () => {
  let timers = [];
  let pushes = 0;
  const ctx = { console, window: {} };
  ctx.window = ctx;
  vm.runInNewContext(read('core/sync-queue.js'), ctx, { filename: 'core/sync-queue.js' });

  const q = ctx.createSyncQueue({
    window: ctx.window,
    isOnline: () => true,
    getUser: () => ({ id: 'u1' }),
    getState: () => ({ xp: 10 }),
    onPush: () => { pushes++; return Promise.resolve({ ok: false }); },
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    maxRetries: 2
  });

  q.markFailure('HTTP 403 permission denied');
  assert.equal(timers.length, 0, 'permanent 403 error must not schedule retry timer');
  assert.equal(q.isRetryPending(), false);

  q.markFailure('Network timeout');
  assert.equal(timers.length, 1);
  timers.shift()();
  q.markFailure('Network timeout');
  assert.equal(timers.length, 1);
  timers.shift()();
  q.markFailure('Network timeout');
  assert.equal(timers.length, 0, 'retries must stop after maxRetries');
  assert.equal(pushes, 2);
});

test('MED-21 & LOW-11: Android location perms, deep-link appUrlOpen, release signing guard, and fetch AbortController timeouts', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest, /ACCESS_COARSE_LOCATION/);
  assert.match(manifest, /ACCESS_FINE_LOCATION/);
  assert.match(manifest, /android:scheme="ibadahquest"/);

  const bridge = read('features/native-bridge.js');
  assert.match(bridge, /appUrlOpen/);
  assert.match(bridge, /exchangeCodeForSession/);
  assert.match(bridge, /AbortController/);

  const wf = read('.github/workflows/build-mobile.yml');
  assert.match(wf, /android_signed == 'true'/);
  assert.match(wf, /publish-release:[\s\S]*?if:\s*\$\{\{[^}]*needs\.build-android\.outputs\.android_signed == 'true'/);

  const prayers = read('core/render-prayers.js');
  assert.match(prayers, /AbortController/);

  const storage = read('core/storage.js');
  assert.match(storage, /storage\.persist/);

  const auth = read('features/auth.js');
  assert.match(auth, /Enable Screen Lock PIN/);
  assert.match(auth, /Casual on-device privacy lock/);
});
