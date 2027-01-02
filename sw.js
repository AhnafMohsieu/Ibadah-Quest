/* eslint-env serviceworker */
(function() {
  // Manifest-driven precache (core/precache-manifest.js).
  const CACHE_NAME = 'iq-cache-manifest';
  // Bump MANIFEST_REV whenever precache-manifest.js (or any precached URL) changes:
  // any byte change to this file forces browsers to install the new worker.
  // (Replaces the old CACHE_NAME v51/v52 bump discipline.)
  // eslint-disable-next-line no-unused-vars
  const MANIFEST_REV = 122;
  const LEGACY_CDN_CACHE = 'iq-cdn-v1';
  const CDN_CACHE = 'iq-cdn-v2';
  const ALLOWED_CDN_HOSTS = new Set(['cdn.jsdelivr.net', 'api.quran.com']);
  const IS_LOCALHOST = !!(self.location && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname || ''));
  importScripts('./core/precache-manifest.js');
  self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE_NAME).then(async (c) => {
      try {
        await c.addAll(self.__PRECACHE);
      } catch (e) {
        // addAll is atomic: one 404 fails the whole install. Fall back to
        // per-URL adds so a single missing asset cannot break offline install.
        var failed = [];
        for (const u of self.__PRECACHE) {
          try { await c.add(u); } catch (err) { failed.push(u); }
        }
        if (failed.length && typeof console !== 'undefined' && console.warn) {
          console.warn('[SW] Precache fallback skipped ' + failed.length + ' URL(s):', failed.slice(0, 5));
        }
      }
    }));
  });

  function cacheKey(urlString) {
    const url = new URL(urlString, self.location.href);
    return url.pathname + url.search;
  }
  function shouldCache(request) {
    if (!request || request.method !== 'GET') return false;
    const p = new URL(request.url, self.location.href).protocol;
    return p === 'http:' || p === 'https:';
  }
  function isSameOrigin(urlString) {
    return new URL(urlString, self.location.href).origin === self.location.origin;
  }
  function isCoreCache(name) {
    return typeof name === 'string' && name.indexOf('iq-cache-') === 0;
  }
  function isCdnResponseValid(response) {
    if (!response || !response.ok) return false;
    const ct = response.headers.get('content-type') || '';
    if (response.status === 200 && ct.includes('text/html')) return false;
    return true;
  }

  function isCacheableCdnRequest(request) {
    try {
      const u = new URL(request.url, self.location.href);
      if (u.hostname.endsWith('.supabase.co')) return false;
      if (request.headers && typeof request.headers.get === 'function' && request.headers.get('authorization')) return false;
      return ALLOWED_CDN_HOSTS.has(u.hostname);
    } catch (e) {
      return false;
    }
  }

  if (typeof self === 'undefined' || typeof self.addEventListener !== 'function') return;

  self.swHelpers = { cacheKey, shouldCache, isSameOrigin, isCoreCache, isCacheableCdnRequest };

  self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      // Keep CDN_CACHE persistent across activations; purge old core caches
      // and legacy iq-cdn-v1 (which previously cached authenticated API GETs).
      await Promise.all(keys
        .filter((k) => (isCoreCache(k) && k !== CACHE_NAME) || k === LEGACY_CDN_CACHE)
        .map((k) => caches.delete(k)));
      try {
        const curCache = await caches.open(CACHE_NAME);
        const reqs = await curCache.keys();
        await Promise.all(reqs.map((r) => {
          try {
            const u = new URL(r.url, self.location.href);
            return u.search ? curCache.delete(r) : Promise.resolve(false);
          } catch (e) {
            return Promise.resolve(false);
          }
        }));
      } catch (e) {}
      await self.clients.claim();
    })());
  });

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (!shouldCache(req)) return;

    const isNavigation = req.mode === 'navigate';
    const isJS = req.url.endsWith('.js') || req.url.includes('.js?');
    const isCSS = req.url.endsWith('.css') || req.url.includes('.css?');
    const isImage = /\.(png|jpg|jpeg|gif|svg|webp|ico)($|\?)/.test(req.url);
    const isData = req.url.includes('/data/');

    event.respondWith((async () => {
      const key = cacheKey(req.url);
      const cache = await caches.open(CACHE_NAME);

      // Cross-origin: only allowlisted public read-only CDN hosts enter CDN_CACHE.
      // Private APIs (Supabase, Authorization header) always bypass cache.
      if (!isSameOrigin(req.url)) {
        if (!isCacheableCdnRequest(req)) {
          return fetch(req);
        }
        const cdnCache = await caches.open(CDN_CACHE);
        const cached = await cdnCache.match(req.url);
        if (cached) {
          fetch(req).then(fresh => {
            if (fresh && fresh.ok && isCdnResponseValid(fresh)) cdnCache.put(req.url, fresh.clone()).catch(() => {});
          }).catch(() => {});
          return cached;
        }
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok && isCdnResponseValid(fresh)) cdnCache.put(req.url, fresh.clone()).catch(() => {});
          return fresh;
        } catch (e) {
          return new Response('', { status: 503, statusText: 'Offline' });
        }
      }

      // Version manifest check must never be cached with ?t= cache-busters.
      if (new URL(req.url, self.location.href).pathname.endsWith('/version.json')) {
        return fetch(req);
      }

      // HTML / navigation: NETWORK FIRST with offline fallback
      if (isNavigation) {
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) {
            cache.put(key, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch (e) {
          const cached = await cache.match(key);
          if (cached) return cached;
          const fallback = await cache.match('core/offline.html');
          return fallback || new Response('Offline', { status: 503 });
        }
      }

      // Static assets: Network-first on localhost so local edits show immediately;
      // Cache-first in production for instant offline-first loads.
      if (isJS || isCSS || isImage || isData) {
        if (IS_LOCALHOST) {
          try {
            const fresh = await fetch(req, { cache: 'no-store' });
            if (fresh && fresh.ok) cache.put(key, fresh.clone()).catch(() => {});
            return fresh;
          } catch (e) {
            const cachedLocal = (await cache.match(key)) || (await cache.match(new URL(req.url, self.location.href).pathname));
            if (cachedLocal) return cachedLocal;
            return new Response('', { status: 503, statusText: 'Offline' });
          }
        }
        let cached = await cache.match(key);
        // Legacy `?v=` discipline vs unversioned precache manifest: the
        // manifest lists bare paths (e.g. styles/main.css) while the page
        // requests versioned URLs (?v=37). Fall back to a query-stripped
        // match so precached assets actually serve offline instead of
        // always going to network (unstyled flash / offline failure).
        if (!cached) {
          try {
            const bare = new URL(req.url, self.location.href).pathname;
            if (bare !== key) cached = await cache.match(bare);
          } catch (e) {}
        }
        if (cached) {
          fetch(req).then(fresh => {
            if (fresh && fresh.ok) cache.put(key, fresh.clone()).catch(() => {});
          }).catch(() => {});
          return cached;
        }
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) cache.put(key, fresh.clone()).catch(() => {});
          return fresh;
        } catch (e) {
          return new Response('', { status: 503, statusText: 'Offline' });
        }
      }

      // Other: stale-while-revalidate
      const cached = await cache.match(key);
      if (cached) {
        fetch(req).then(fresh => {
          if (fresh && fresh.ok) cache.put(key, fresh.clone()).catch(() => {});
        }).catch(() => {});
        return cached;
      }
      let fresh;
      try { fresh = await fetch(req); } catch (e) { fresh = undefined; }
      try { if (fresh && fresh.ok) cache.put(key, fresh.clone()); } catch (e) {}
      if (fresh) return fresh;
      return new Response('', { status: 503, statusText: 'Offline' });
    })());
  });

  self.addEventListener('message', (event) => {
    if (event.origin && event.origin !== self.location.origin) return;
    if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
  });
})();
