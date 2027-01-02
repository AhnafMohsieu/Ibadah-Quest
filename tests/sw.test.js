'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

function loadSW() {
  const listeners = {};
  const fakeSelf = {
    location: { href: 'https://iq.test/', origin: 'https://iq.test' },
    __PRECACHE: [],
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); }
  };
  // Manifest-driven SW calls importScripts('./precache-manifest.js') at load;
  // stub it like the vite-emitted manifest would (seeds self.__PRECACHE).
  const importScripts = () => { fakeSelf.__PRECACHE = []; };
  vm.runInNewContext(src, { self: fakeSelf, URL, importScripts }, { filename: 'sw.js' });
  return { helpers: fakeSelf.swHelpers, listeners };
}

const { helpers, listeners } = loadSW();

test('cacheKey keeps the versioned pathname and query, strips hashes', () => {
  assert.strictEqual(helpers.cacheKey('https://iq.test/data/deeds.js?v=3'), '/data/deeds.js?v=3');
  assert.strictEqual(helpers.cacheKey('https://iq.test/data/deeds.js?v=4#top'), '/data/deeds.js?v=4');
  assert.strictEqual(helpers.cacheKey('/'), '/');
});

test('shouldCache accepts only GET http(s) requests', () => {
  assert.ok(helpers.shouldCache({ method: 'GET', url: 'https://iq.test/a.js' }));
  assert.ok(!helpers.shouldCache({ method: 'POST', url: 'https://iq.test/a.js' }));
  assert.ok(!helpers.shouldCache({ method: 'GET', url: 'chrome-extension://abc/a.js' }));
});

test('isSameOrigin splits same-origin from cross-origin', () => {
  assert.ok(helpers.isSameOrigin('https://iq.test/data/a.js'));
  assert.ok(!helpers.isSameOrigin('https://cdn.jsdelivr.net/npm/chart.js'));
  assert.ok(!helpers.isSameOrigin('https://api.aladhan.com/v1/timings'));
});

test('isCoreCache matches the versioned cache prefix only', () => {
  assert.ok(helpers.isCoreCache('iq-cache-v1'));
  assert.ok(helpers.isCoreCache('iq-cache-v2'));
  assert.ok(!helpers.isCoreCache('other-cache'));
  assert.ok(!helpers.isCoreCache('iq-cache'));
});

test('sw registers install, activate, fetch, and message handlers', () => {
  for (const ev of ['install', 'activate', 'fetch', 'message']) {
    assert.ok(listeners[ev] && listeners[ev].length === 1, ev + ' handler missing');
  }
});

test('sw: manifest-driven precache wiring', () => {
  const swSource = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.ok(swSource.includes("importScripts('./core/precache-manifest.js')"), 'should load the vite-emitted precache manifest');
  assert.ok(swSource.includes('self.__PRECACHE'), 'install handler should precache the manifest list');
});

test('sw: CDN_CACHE is separate from core cache', () => {
  const swSource = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.ok(swSource.includes("'iq-cdn-v1'"), 'should have CDN cache name');
  assert.ok(swSource.includes('CDN_CACHE'), 'should use CDN_CACHE variable');
});

test('sw: offline.html exists', () => {
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'core', 'offline.html')), 'offline.html should exist at core/offline.html');
});

test('sw: CACHE_NAME tracks the precache manifest', () => {
  const swSource = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.ok(swSource.includes('iq-cache-manifest'), 'CACHE_NAME should be iq-cache-manifest');
});

test('sw: install handler precaches the manifest list', () => {
  const swSource = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.ok(swSource.includes('c.addAll(self.__PRECACHE)'), 'install handler must addAll self.__PRECACHE');
});

test('sw: install precaches a non-empty manifest via cache.addAll', async () => {
  const listeners = {};
  const added = {};
  const fakeSelf = {
    location: { href: 'https://iq.test/', origin: 'https://iq.test' },
    __PRECACHE: ['index.html', 'offline.html'],
    skipWaiting: () => {},
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); }
  };
  const fakeCaches = {
    open: async (name) => ({
      addAll: async (list) => { added[name] = list; }
    })
  };
  const importScripts = () => {};
  vm.runInNewContext(src, { self: fakeSelf, URL, caches: fakeCaches, importScripts }, { filename: 'sw.js' });
  assert.ok(listeners.install && listeners.install.length === 1, 'install handler missing');
  let waited = null;
  let skippedInInstall = false;
  fakeSelf.skipWaiting = () => { skippedInInstall = true; };
  await listeners.install[0]({ waitUntil: (p) => { waited = p; } });
  await waited;
  assert.deepEqual(added['iq-cache-manifest'], ['index.html', 'offline.html']);
  assert.strictEqual(skippedInInstall, false, 'MED-22: install must not call skipWaiting() unconditionally (let SKIP_WAITING update banner activate it)');
});

test('sw: manifest revision present for cache invalidation', () => {
  const swSource = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  assert.ok(swSource.includes('MANIFEST_REV'), 'sw.js must carry MANIFEST_REV (bump it whenever precache-manifest.js changes)');
});

test('BLK-04: fetch bypasses cache for Supabase API, Authorization headers, and version.json while purging legacy iq-cdn-v1 on activate', async () => {
  const store = new Map();
  const makeCache = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name);
    return {
      match: async (k) => m.get(typeof k === 'string' ? k : k.url),
      put: async (k, v) => { m.set(typeof k === 'string' ? k : k.url, v); },
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (k) => m.delete(typeof k === 'string' ? k : k.url)
    };
  };
  const ev = {};
  const fakeSelf = {
    location: { href: 'https://ahnafmohsieu.github.io/Ibadah-Quest/', origin: 'https://ahnafmohsieu.github.io', hostname: 'ahnafmohsieu.github.io' },
    __PRECACHE: [],
    clients: { claim: async () => {} },
    addEventListener: (type, fn) => { ev[type] = fn; }
  };
  const fakeCaches = {
    open: async (name) => makeCache(name),
    keys: async () => [...store.keys()],
    delete: async (name) => store.delete(name)
  };
  const makeResp = (body) => ({
    ok: true,
    status: 200,
    headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'application/json' : null) },
    clone() { return makeResp(body); },
    body
  });
  vm.runInNewContext(src, {
    self: fakeSelf,
    URL,
    caches: fakeCaches,
    importScripts: () => {},
    fetch: async () => makeResp('{"state":{"xp":99}}')
  }, { filename: 'sw.js' });

  // Seed legacy iq-cdn-v1 before activate
  await (await fakeCaches.open('iq-cdn-v1')).put('https://x.supabase.co/rest/v1/user_states', makeResp('old'));
  let actWait;
  ev.activate({ waitUntil: (p) => { actWait = p; } });
  await actWait;
  assert.strictEqual(store.has('iq-cdn-v1'), false, 'activate must delete legacy iq-cdn-v1');

  // Supabase private GET must bypass cache completely
  let supaPromise;
  ev.fetch({
    request: { url: 'https://qiglgufwxevdzoenbvqu.supabase.co/rest/v1/user_states?user_id=eq.u1', method: 'GET', mode: 'cors', headers: { get: () => null } },
    respondWith: (p) => { supaPromise = p; }
  });
  await supaPromise;
  for (const [, m] of store) {
    for (const k of m.keys()) {
      assert.ok(!k.includes('supabase.co'), 'Supabase response must never enter CacheStorage: ' + k);
    }
  }

  // Authorized third-party GET must bypass cache
  let authPromise;
  ev.fetch({
    request: { url: 'https://cdn.jsdelivr.net/gh/test.json', method: 'GET', mode: 'cors', headers: { get: (h) => (h.toLowerCase() === 'authorization' ? 'Bearer secret' : null) } },
    respondWith: (p) => { authPromise = p; }
  });
  await authPromise;
  for (const [, m] of store) {
    assert.strictEqual(m.size, 0, 'Authenticated request must never be cached');
  }

  // Public cdn.jsdelivr.net GET should still be cached
  let cdnPromise;
  ev.fetch({
    request: { url: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-qudsi.min.json', method: 'GET', mode: 'cors', headers: { get: () => null } },
    respondWith: (p) => { cdnPromise = p; }
  });
  await cdnPromise;
  assert.strictEqual((store.get('iq-cdn-v2') || new Map()).size, 1, 'Public jsDelivr GET should cache in iq-cdn-v2');

  // Same-origin version.json?t=... must bypass cache
  let verPromise;
  ev.fetch({
    request: { url: 'https://ahnafmohsieu.github.io/Ibadah-Quest/version.json?t=12345', method: 'GET', mode: 'cors', headers: { get: () => null } },
    respondWith: (p) => { verPromise = p; }
  });
  await verPromise;
  for (const [cacheName, m] of store) {
    for (const k of m.keys()) {
      assert.ok(!k.includes('version.json'), 'version.json must not pollute ' + cacheName);
    }
  }
});
