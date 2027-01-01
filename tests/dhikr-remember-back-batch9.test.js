'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function makeStore(obj) {
  return {
    get length() { return Object.keys(obj).length; },
    key: (i) => Object.keys(obj)[i] || null,
    getItem: (k) => (k in obj ? obj[k] : null),
    setItem: (k, v) => { obj[k] = String(v); },
    removeItem: (k) => { delete obj[k]; }
  };
}

test('MED-05: resetDhikr passes title, message, label, callback, and danger flag to iqConfirmDialog', () => {
  let dialogArgs = null;
  const ctx = {
    console,
    S: { dhikrCounters: { _active: 0, 0: 6 } },
    DHIKR_COUNTER_DATA: [{ id: 0, transliteration: 'SubhanAllah', target: 33 }],
    document: { getElementById: () => null },
    saveState: () => {},
    renderDhikrCounter: () => {},
    window: {}
  };
  ctx.window = ctx;
  ctx.window.iqConfirmDialog = (...args) => { dialogArgs = args; };
  vm.runInNewContext(read('core/dhikr.js'), ctx, { filename: 'core/dhikr.js' });

  ctx.resetDhikr();

  assert.ok(dialogArgs, 'iqConfirmDialog must be called when count >= 5');
  assert.equal(typeof dialogArgs[0], 'string');
  assert.equal(typeof dialogArgs[1], 'string');
  assert.doesNotMatch(dialogArgs[1], /function\s*\(/, 'message must not be a stringified callback');
  assert.equal(typeof dialogArgs[2], 'string');
  assert.equal(typeof dialogArgs[3], 'function', 'onConfirm must be the 4th argument');
  assert.equal(dialogArgs[4], true);

  dialogArgs[3]();
  assert.equal(ctx.S.dhikrCounters[0], 0, 'confirm callback must zero the counter');
});

test('MED-07: CloudAuth.setPersistSession(false) routes auth token and cached user to sessionStorage', async () => {
  const lsData = {};
  const ssData = {};
  let capturedStorage = null;
  const client = {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      getSession: async () => ({ data: { session: null } }),
      signInWithPassword: async ({ email }) => {
        const user = { id: 'u-1', email };
        capturedStorage.setItem('iq_supabase_auth', JSON.stringify({ access_token: 'tok-1' }));
        return { data: { user, session: { user, access_token: 'tok-1' } }, error: null };
      },
      signOut: async () => {
        capturedStorage.removeItem('iq_supabase_auth');
        return { error: null };
      }
    }
  };
  const ctx = {
    console,
    localStorage: makeStore(lsData),
    sessionStorage: makeStore(ssData),
    navigator: { onLine: true },
    supabase: {
      createClient: (_url, _key, opts) => {
        capturedStorage = opts.auth.storage;
        return client;
      }
    },
    window: {},
    document: { addEventListener: () => {} },
    setTimeout: () => 1,
    clearTimeout: () => {}
  };
  ctx.window = ctx;
  ctx.window.addEventListener = () => {};
  for (const file of ['cloud-auth.js', 'sync-queue.js', 'cloud-sync.js']) {
    vm.runInNewContext(read(path.join('core', file)), ctx, { filename: file });
  }

  await ctx.CloudSync.init();
  assert.equal(typeof ctx.CloudSync.setPersistSession, 'function');
  ctx.CloudSync.setPersistSession(false);
  const res = await ctx.CloudSync.signIn('u@example.com', 'StrongPass123');
  assert.equal(res.ok, true);

  assert.equal(lsData.iq_supabase_auth, undefined, 'unchecked remember must not store auth token in localStorage');
  assert.equal(lsData.iq_cloud_user, undefined, 'unchecked remember must not store cached user in localStorage');
  assert.ok(ssData.iq_supabase_auth, 'unchecked remember must store auth token in sessionStorage');
  assert.ok(ssData.iq_cloud_user, 'unchecked remember must store cached user in sessionStorage');
  assert.match(read('features/auth.js'), /cloudAuthRemember[\s\S]*?setPersistSession/);
});

test('MED-08: iqHandleBackGesture ignores passive toastOverlay and closes Tour, Quick Guide, and Prayer Tap Sheet', () => {
  const mkEl = (id, classes = [], display = 'none') => {
    const cls = new Set(classes);
    return {
      id,
      style: { display },
      classList: {
        contains: (c) => cls.has(c),
        add: (c) => cls.add(c),
        remove: (c) => cls.delete(c)
      },
      hasAttribute: () => true,
      querySelector: () => null
    };
  };

  const els = {
    toastOverlay: mkEl('toastOverlay', ['show', 'iq-toast-passive'], 'flex'),
    iqTourOverlay: mkEl('iqTourOverlay', ['is-open'], 'flex'),
    iqQuickGuideSheet: mkEl('iqQuickGuideSheet', ['open'], 'flex'),
    iqPrayerTapBackdrop: mkEl('iqPrayerTapBackdrop', ['show'], 'flex')
  };
  const closed = [];
  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    location: { hash: '' },
    history: { pushState: () => {}, replaceState: () => {} },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: {
      body: { setAttribute: () => {}, getAttribute: () => null },
      getElementById: (id) => els[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    window: {}
  };
  ctx.window = ctx;
  ctx.window.addEventListener = () => {};
  ctx.window.closeGuidedTour = () => { closed.push('tour'); els.iqTourOverlay.classList.remove('is-open'); };
  ctx.window.closeQuickGuide = () => { closed.push('quickGuide'); els.iqQuickGuideSheet.classList.remove('open'); };
  ctx.window.closePrayerTapSheet = () => { closed.push('prayerTap'); els.iqPrayerTapBackdrop.classList.remove('show'); };
  vm.runInNewContext(read('core/tabs.js'), ctx, { filename: 'core/tabs.js' });

  // 1. Tour closes first (passive toast must NOT swallow back)
  assert.equal(ctx.iqHandleBackGesture(), true);
  assert.deepEqual(closed, ['tour']);
  assert.equal(els.toastOverlay.style.display, 'flex', 'passive toast must remain untouched');

  // 2. Prayer Tap Sheet closes next
  assert.equal(ctx.iqHandleBackGesture(), true);
  assert.deepEqual(closed, ['tour', 'prayerTap']);

  // 3. Quick Guide closes next
  assert.equal(ctx.iqHandleBackGesture(), true);
  assert.deepEqual(closed, ['tour', 'prayerTap', 'quickGuide']);

  // 4. Only passive toast remains -> returns false
  assert.equal(ctx.iqHandleBackGesture(), false);
  assert.equal(els.toastOverlay.style.display, 'flex');

  // 5. Modal toastOverlay (iq-modal-open) IS closed by back
  els.toastOverlay.classList.add('iq-modal-open');
  assert.equal(ctx.iqHandleBackGesture(), true);
  assert.equal(els.toastOverlay.style.display, 'none');
});
