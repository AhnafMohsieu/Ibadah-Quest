'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadDataLayer() {
  const ctx = {
    window: {},
    console,
    setTimeout,
    clearTimeout,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    CustomEvent: function(type, init) { this.type = type; this.detail = init && init.detail; }
  };
  const files = [
    'cloud-auth.js',
    'sync-queue.js',
    'cloud-sync.js',
    'storage.js',
    'state-schema.js',
    'state-compaction.js',
    'state.js'
  ];
  for (const file of files) {
    const code = fs.readFileSync(path.join(__dirname, '..', 'core', file), 'utf8');
    vm.runInNewContext(code, ctx, { filename: file });
  }
  return ctx.window;
}

test('DI factories: Storage.create uses injected indexedDB and localStorage without touching globals', async () => {
  const win = loadDataLayer();
  const storeMap = {};
  const fakeIDB = {
    open: () => {
      const req = { onsuccess: null, onupgradeneeded: null, result: null };
      setTimeout(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          transaction: () => ({
            objectStore: () => ({
              put: (val, key) => {
                storeMap[key] = val;
                const r = { onsuccess: null };
                setTimeout(() => r.onsuccess && r.onsuccess(), 0);
                return r;
              },
              get: (key) => {
                const r = { onsuccess: null, result: storeMap[key] };
                setTimeout(() => r.onsuccess && r.onsuccess(), 0);
                return r;
              }
            })
          })
        };
        if (req.onsuccess) req.onsuccess();
      }, 0);
      return req;
    }
  };
  const lsData = { iq9_user_alice: JSON.stringify({ xp: 77 }) };
  const fakeLS = {
    getItem: (k) => (k in lsData ? lsData[k] : null),
    setItem: (k, v) => { lsData[k] = String(v); },
    key: (i) => Object.keys(lsData)[i] || null,
    get length() { return Object.keys(lsData).length; }
  };

  const storage = win.Storage.create({ indexedDB: fakeIDB, localStorage: fakeLS, window: null });
  await storage.init();
  const migrated = await storage.migrate('alice');
  assert.equal(migrated.xp, 77);
  assert.equal(storage.getStorageSize(), JSON.stringify({ xp: 77 }).length);
  assert.equal(win.Storage.compactStorage, undefined, 'Storage stays pure IDB without domain compaction');
});

test('DI factories: StateStore.create isolates localStorage, IDB, cloudSync, and compaction', async () => {
  const win = loadDataLayer();
  const lsMap = { iq9_active_user: 'tester', iq9_user_tester: JSON.stringify({ xp: 120, log: {} }) };
  const fakeLS = {
    getItem: (k) => (k in lsMap ? lsMap[k] : null),
    setItem: (k, v) => { lsMap[k] = String(v); },
    removeItem: (k) => { delete lsMap[k]; }
  };
  const idbSaved = [];
  const pushed = [];
  let compacted = false;

  const store = win.StateStore.create({
    localStorage: fakeLS,
    storage: {
      load: async () => null,
      save: async (user, st) => { idbSaved.push({ user, xp: st.xp }); }
    },
    cloudSync: {
      schedulePush: (st) => { pushed.push(st.xp); }
    },
    compaction: {
      compactLogs: () => { compacted = true; }
    },
    window: {}
  });

  assert.equal(store.resolveCurrentUser(), 'tester');
  assert.equal(store.getCurrentUserSource(), 'saved');
  const loaded = await store.loadStateAsync();
  assert.equal(loaded.xp, 120);

  store.setState(loaded);
  loaded.xp = 250;
  store.compactLogs();
  assert.equal(compacted, true);
  assert.deepEqual(pushed, [250]);
  assert.equal(JSON.parse(lsMap.iq9_user_tester).xp, 250);
  assert.equal(idbSaved[idbSaved.length - 1].user, 'tester');
  assert.equal(idbSaved[idbSaved.length - 1].xp, 250);
});

test('DI factories: CloudSync.create composes injected CloudAuth, SyncQueue, clock, and normalizer', async () => {
  const win = loadDataLayer();
  const lsMap = {};
  const fakeLS = {
    getItem: (k) => (k in lsMap ? lsMap[k] : null),
    setItem: (k, v) => { lsMap[k] = String(v); },
    removeItem: (k) => { delete lsMap[k]; }
  };
  let normalizedCalled = false;
  const fakeClient = {
    auth: {
      onAuthStateChange: () => {},
      getSession: async () => ({ data: { session: { user: { id: 'di-u1', email: 'di@test.com' } } } })
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { state: { xp: 88 }, schema_version: 2, updated_at: '2026-12-29T10:00:00.000Z' },
            error: null
          })
        })
      }),
      upsert: async () => ({ error: null })
    })
  };

  const sync = win.CloudSync.create({
    client: fakeClient,
    localStorage: fakeLS,
    isOnline: () => true,
    now: () => Date.UTC(2026, 11, 29, 10, 0, 0),
    normalizeState: (st) => { normalizedCalled = true; return Object.assign({ normalized: true }, st); },
    window: {}
  });

  const initRes = await sync.init();
  assert.equal(initRes.configured, true);
  assert.equal(initRes.user.id, 'di-u1');

  const pulled = await sync.pullState({ xp: 0 });
  assert.equal(pulled.ok, true);
  assert.equal(pulled.remote, true);
  assert.equal(normalizedCalled, true);
  assert.equal(pulled.state.normalized, true);
  assert.equal(pulled.state.xp, 88);
  assert.equal(sync.getStatus().lastSyncedAt, '2026-12-29T10:00:00.000Z');
});
