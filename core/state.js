  // ═══════════════════════════════════════════════════════
  // STATE MANAGEMENT
  // ═══════════════════════════════════════════════════════
  let currentUser = 'default';
  let _hasLoggedIn = false;
  let _currentUserSource = 'default';
  const USER_KEY = 'iq9_active_user', PREFIX = 'iq9_user_';
  const STATE_SCHEMA_VERSION = (typeof window !== 'undefined' && window.StateSchema)
    ? window.StateSchema.STATE_SCHEMA_VERSION
    : 2;
  var S = null;

  function _getSchema() {
    if (typeof window !== 'undefined' && window.StateSchema) return window.StateSchema;
    throw new Error('StateSchema module must be loaded before core/state.js');
  }

  function freshState(todayKey) {
    return _getSchema().freshState(todayKey !== undefined ? todayKey : today());
  }

  function migrateState(p, fromVersion) {
    return _getSchema().migrateState(p, fromVersion);
  }

  function normalizeState(value) {
    return _getSchema().normalizeState(value, today());
  }

  function createStateStore(deps) {
    var d = deps || {};
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);
    var userKey = d.userKey || USER_KEY;
    var prefix = d.prefix || PREFIX;
    var _user = d.initialUser || 'default';
    var _userSource = 'default';
    var _state = null;

    var getUser = typeof d.getCurrentUser === 'function' ? d.getCurrentUser : function() { return _user; };
    var setUser = typeof d.setCurrentUser === 'function' ? d.setCurrentUser : function(u) { _user = u; };
    var getUserSource = typeof d.getCurrentUserSource === 'function' ? d.getCurrentUserSource : function() { return _userSource; };
    var setUserSource = typeof d.setCurrentUserSource === 'function' ? d.setCurrentUserSource : function(src) { _userSource = src; };
    var getState = typeof d.getState === 'function' ? d.getState : function() { return _state; };
    var setState = typeof d.setState === 'function' ? d.setState : function(next) { _state = next; };

    function _getLs() {
      if (d.localStorage !== undefined) return d.localStorage;
      try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
    }

    function _getStorage() {
      if (d.storage !== undefined) return d.storage;
      return (win && win.Storage) ? win.Storage : null;
    }

    function _getCloudSync() {
      if (d.cloudSync !== undefined) return d.cloudSync;
      return (win && win.CloudSync) ? win.CloudSync : null;
    }

    function _getRecovery() {
      if (d.recovery !== undefined) return d.recovery;
      return (win && win.Recovery) ? win.Recovery : null;
    }

    function _getStoreSchema() {
      if (d.schema !== undefined) return d.schema;
      return _getSchema();
    }

    function _getCompaction() {
      if (d.compaction !== undefined) return d.compaction;
      return (win && win.StateCompaction) || (typeof window !== 'undefined' ? window.StateCompaction : null);
    }

    function resolveCurrentUser() {
      var stored = null;
      try {
        var ls = _getLs();
        stored = ls ? ls.getItem(userKey) : null;
      } catch (e) { stored = null; }
      setUser(stored || 'default');
      setUserSource(stored ? 'saved' : 'default');
      return getUser();
    }

    function readRawLocal() {
      try {
        var ls = _getLs();
        return ls ? ls.getItem(prefix + getUser()) : null;
      } catch (e) { return null; }
    }

    function parseMaybeJunk(raw) {
      if (!raw) return null;
      try { return JSON.parse(raw); } catch (e) { return undefined; } // undefined = unparseable
    }

    function flagCorrupt(source, raw) {
      var key = null;
      var rec = _getRecovery();
      try {
        key = (rec && rec.quarantine) ? rec.quarantine(getUser(), raw) : null;
      } catch (e) {}
      if (win) {
        win.__iqCorruption = { user: getUser(), source: source, quarantineKey: key };
      }
      console.warn('Corrupt state detected (' + source + '); quarantined before any overwrite.');
      return key;
    }

    function loadLocalState() {
      var raw = readRawLocal();
      var parsed = parseMaybeJunk(raw);
      if (raw && parsed === undefined) { flagCorrupt('ls', raw); return null; }
      // raw that parses to JSON null (literal string "null") must not escape as a
      // clean boot: treat it like junk so it gets quarantined and flagged.
      if (raw && parsed === null) { flagCorrupt('ls', raw); return null; }
      var rec = _getRecovery();
      if (parsed !== null && parsed !== undefined &&
          rec && rec.isJunkState && rec.isJunkState(parsed)) {
        flagCorrupt('ls', raw);
        return null;
      }
      return parsed || null;
    }

    function _normalize(value) {
      return _getStoreSchema().normalizeState(value, today());
    }

    // Synchronous compatibility path for callers outside the async boot sequence.
    function loadState() {
      // Run detection FIRST: reading the flag before loadLocalState() would miss
      // a corruption flagged by this very call and overwrite the damaged key.
      var state = _normalize(loadLocalState());
      var corrupt = win ? !!win.__iqCorruption : false;
      if (!corrupt) {
        try {
          var ls = _getLs();
          if (ls) ls.setItem(prefix + getUser(), JSON.stringify(state));
        } catch (e) {}
      }
      return state;
    }

    async function loadStateAsync() {
      var local = loadLocalState();
      var storage = _getStorage();
      var rec = _getRecovery();
      if (storage && storage.load) {
        try {
          var stored = await storage.load(getUser());
          if (stored && rec && rec.isJunkState && rec.isJunkState(stored)) {
            flagCorrupt('idb', stored);
            stored = null; // fall through to localStorage path
          }
          if (stored) {
            var storedVersion = Number(stored.schemaVersion) || 1;
            var normalized = _normalize(stored);
            if (storedVersion < normalized.schemaVersion && storage.save) {
              await storage.save(getUser(), normalized);
            }
            return normalized;
          }
          if (local && storage.save) await storage.save(getUser(), _normalize(local));
        } catch (e) {
          console.warn('IndexedDB load failed; using localStorage:', e);
        }
      }
      return _normalize(local);
    }

    function saveState(stateOverride) {
      var target = stateOverride !== undefined ? stateOverride : getState();
      if (target && typeof target === 'object' && target._cloudUserId) {
        target._localDirtyAt = Date.now();
      }
      try {
        // Save to IndexedDB (primary)
        var storage = _getStorage();
        if (storage && storage.save) {
          storage.save(getUser(), target).catch(function(e) {
            console.warn('IDB save failed:', e);
          });
        }
      } catch (e) {}
      try {
        // Also save to localStorage (fallback / backward compat)
        var ls = _getLs();
        if (ls) ls.setItem(prefix + getUser(), JSON.stringify(target));
      } catch (e) {
        var isQuota = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
        if (isQuota) {
          var first = !win || !win.__iqQuotaFailed;
          if (win) win.__iqQuotaFailed = true;
          console.warn('Storage full — saves are failing. Export a backup.');
          if (first && win && typeof win.dispatchEvent === 'function') {
            try {
              var ev = typeof Event === 'function' ? new Event('iq:quota') : { type: 'iq:quota' };
              win.dispatchEvent(ev);
            } catch (err) {}
          }
        } else {
          console.warn('localStorage save failed:', e);
        }
      }
      try {
        var cloudSync = _getCloudSync();
        if (cloudSync && typeof cloudSync.schedulePush === 'function') {
          cloudSync.schedulePush(target);
        }
      } catch (e) {}
    }

    function compactLogs(stateOverride) {
      var target = stateOverride !== undefined ? stateOverride : getState();
      var compaction = _getCompaction();
      if (compaction && typeof compaction.compactLogs === 'function') {
        compaction.compactLogs(target);
      }
      saveState(target);
    }

    var _storageSyncBound = false;

    function bindStorageSync() {
      if (_storageSyncBound || !win || typeof win.addEventListener !== 'function') return;
      _storageSyncBound = true;
      win.addEventListener('storage', function(e) {
        if (!e || e.key !== (prefix + getUser()) || !e.newValue) return;
        try {
          var incoming = JSON.parse(e.newValue);
          if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return;
          var cur = getState() || {};
          var incRev = Number(incoming._cloudRevision) || 0;
          var curRev = Number(cur._cloudRevision) || 0;
          var sameCloud = (!cur._cloudUserId || !incoming._cloudUserId || cur._cloudUserId === incoming._cloudUserId);
          if (sameCloud && incRev > 0 && curRev > 0 && incRev < curRev) return;
          var incDirty = Number(incoming._localDirtyAt) || 0;
          var curDirty = Number(cur._localDirtyAt) || 0;
          if (sameCloud && incDirty > 0 && curDirty > 0 && incDirty < curDirty) return;
          setState(_normalize(incoming));
          if (win && typeof win.renderAll === 'function') win.renderAll();
        } catch (err) {}
      });
    }

    return {
      getCurrentUser: getUser,
      setCurrentUser: setUser,
      getCurrentUserSource: getUserSource,
      resolveCurrentUser: resolveCurrentUser,
      getState: getState,
      setState: setState,
      loadLocalState: loadLocalState,
      loadState: loadState,
      loadStateAsync: loadStateAsync,
      saveState: saveState,
      compactLogs: compactLogs,
      bindStorageSync: bindStorageSync
    };
  }

  var _defaultStore = createStateStore({
    getCurrentUser: function() { return currentUser; },
    setCurrentUser: function(u) { currentUser = u; },
    getCurrentUserSource: function() { return _currentUserSource; },
    setCurrentUserSource: function(src) { _currentUserSource = src; },
    getState: function() { return S; },
    setState: function(next) { S = next; }
  });
  _defaultStore.bindStorageSync();

  function resolveCurrentUser() { return _defaultStore.resolveCurrentUser(); }
  function loadLocalState() { return _defaultStore.loadLocalState(); }
  function loadState() { return _defaultStore.loadState(); }
  async function loadStateAsync() { return _defaultStore.loadStateAsync(); }
  function saveState() { return _defaultStore.saveState(); }
  function compactLogs() { return _defaultStore.compactLogs(); }

  function today(d) { const d2 = d || new Date(); return d2.getFullYear() + '-' + (d2.getMonth()+1).toString().padStart(2,'0') + '-' + d2.getDate().toString().padStart(2,'0'); }
  function getTodayKey() { return today(); }
  function getYesterdayKey() { var d = new Date(); d.setDate(d.getDate() - 1); return today(d); }
  function yesterdayKey() { return getYesterdayKey(); }
  function getWeekAgoKey() { var d = new Date(); d.setDate(d.getDate() - 7); return today(d); }
  function tlog() { const t = today(); if (!S.log[t]) S.log[t] = {p:{},d:{},v:{}}; return S.log[t]; }
  function isFri() { return new Date().getDay() === 5; }
  function xpFor(lv) { if (lv <= 1) return 0; return Math.floor(100 * Math.pow(lv, 1.5)); }
  function lvFrom(xp) { const cap = (typeof MAX_LEVEL === 'number' ? MAX_LEVEL : 999); let lv = 1; while (lv < cap && xp >= xpFor(lv + 1)) lv++; return lv; }
  function lvTitle(lv) {
    const cap = (typeof MAX_LEVEL === 'number' ? MAX_LEVEL : 999);
    const clamped = Math.max(1, Math.min(cap, Math.floor(Number(lv) || 1)));
    for (const lt of LEVELS) if (clamped <= lt.m) return lt.t;
    return 'Lifelong Companion';
  }
  function ws(d) { const dd = d || new Date(); const day = dd.getDay(); const diff = dd.getDate() - day + (day===0?-6:1); const m = new Date(dd); m.setDate(diff); return today(m); }
  function we(d) { const dd = d || new Date(); const s = new Date(dd); s.setDate(s.getDate() + (7-s.getDay())%7); return today(s); }
  function ms() { const d = new Date(); return today(new Date(d.getFullYear(), d.getMonth(), 1)); }
  function me() { const d = new Date(); return today(new Date(d.getFullYear(), d.getMonth()+1, 0)); }
  function ys() { const d = new Date(); return today(new Date(d.getFullYear(), 0, 1)); }
  function ye() { const d = new Date(); return today(new Date(d.getFullYear(), 11, 31)); }
  function cpd(s, st, en) { let c = 0; for (const dk in s.log) if (dk >= st && dk <= en && Object.values(s.log[dk].p||{}).filter(v=>v).length >= 5) c++; return c; }
  function cpr(s, st, en) { let c = 0; for (const dk in s.log) if (dk >= st && dk <= en) c += Object.values(s.log[dk].p||{}).filter(v=>v).length; return c; }
  function cvl(s, sid, st, en) { let c = 0; for (const dk in s.log) if (dk >= st && dk <= en) { const v = s.log[dk].v || {}; c += sid ? (v[sid]?1:0) : Object.values(v).filter(v=>v).length; } return c; }
  function countDeedP(s, deed, st, en) { let c = 0; for (const dk in s.log) if (dk >= st && dk <= en) c += s.log[dk].d?.[deed]?1:0; return c; }
  function fastRng(len) {
    const res = [];
    if (!Number.isInteger(len) || len <= 0) return res;
    const limit = Math.min(len, 5);
    while (res.length < limit) { let r = Math.floor(Math.random()*len); if (res.indexOf(r)===-1) res.push(r); }
    return res;
  }

  window.createStateStore = createStateStore;
  window.StateStore = { create: createStateStore };
  window.freshState = freshState;
  window.migrateState = migrateState;
  window.normalizeState = normalizeState;
  window.loadState = loadState;
  window.loadStateAsync = loadStateAsync;
  window.saveState = saveState;
  window.resolveCurrentUser = resolveCurrentUser;
  window.getTodayKey = getTodayKey;
  window.getYesterdayKey = getYesterdayKey;
  window.yesterdayKey = yesterdayKey;
  window.getWeekAgoKey = getWeekAgoKey;
