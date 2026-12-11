/* core/cloud-sync.js — Supabase Auth & online cloud state persistence */
(function() {
  'use strict';

  var SUPABASE_URL = 'https://qiglgufwxevdzoenbvqu.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFpZ2xndWZ3eGV2ZHpvZW5idnF1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NzYzNzcsImV4cCI6MjExMjU1MjM3N30.wvOWq7ImoXWgSysG1fFZFmPUFFV72236NJc_i1Of9UU';
  var TABLE_NAME = 'user_states';
  var CACHED_USER_KEY = 'iq_cloud_user';
  var LAST_SYNC_PREFIX = 'iq_cloud_last_sync_';
  var PUSH_DEBOUNCE_MS = 400;
  var ONLINE_ONLY = true;

  var _client = null;
  var _user = null;
  var _session = null;
  var _syncState = 'signed_out'; // 'signed_out' | 'synced' | 'syncing' | 'pending' | 'offline' | 'error'
  var _lastError = null;
  var _pushTimer = null;
  var _pushInFlight = false;
  var _listenersBound = false;

  function _lsGet(k) {
    try { return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null; } catch (e) { return null; }
  }
  function _lsSet(k, v) {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v); } catch (e) {}
  }
  function _lsDel(k) {
    try { if (typeof localStorage !== 'undefined') localStorage.removeItem(k); } catch (e) {}
  }
  function _isOnline() {
    try { return typeof navigator === 'undefined' || navigator.onLine !== false; } catch (e) { return true; }
  }

  function _emitStatus() {
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('iq:cloud-status', { detail: getStatus() }));
      }
    } catch (e) {}
  }

  function _setCachedUser(user) {
    if (user && user.id) {
      _user = { id: user.id, email: user.email || '' };
      _lsSet(CACHED_USER_KEY, JSON.stringify(_user));
    } else {
      _user = null;
      _lsDel(CACHED_USER_KEY);
    }
  }

  function getCachedUser() {
    if (_user && _user.id) return _user;
    var raw = _lsGet(CACHED_USER_KEY);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.id) {
        _user = parsed;
        return _user;
      }
    } catch (e) {}
    return null;
  }

  function _ensureClient() {
    if (_client) return _client;
    if (typeof window !== 'undefined' && window.supabase && typeof window.supabase.createClient === 'function') {
      _client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storageKey: 'iq_supabase_auth'
        }
      });
    }
    return _client;
  }

  function _bindLifecycleListeners() {
    if (_listenersBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    _listenersBound = true;
    window.addEventListener('online', function() {
      if (getCachedUser()) {
        _syncState = 'synced';
        _lastError = null;
        _emitStatus();
      }
      flushPending();
    });
    window.addEventListener('offline', function() {
      if (getCachedUser()) {
        _syncState = 'offline';
        _lastError = 'Internet connection required to save changes.';
        _emitStatus();
      }
    });
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'hidden') {
          flushPending();
        }
      });
    }
  }

  async function init() {
    _bindLifecycleListeners();
    var client = _ensureClient();
    getCachedUser();
    if (!client) {
      if (_user) _syncState = _isOnline() ? 'pending' : 'offline';
      _emitStatus();
      return { configured: false, user: _user };
    }

    try {
      client.auth.onAuthStateChange(function(_event, session) {
        _session = session || null;
        _setCachedUser(session ? session.user : null);
        if (!_user) {
          _syncState = 'signed_out';
        } else {
          _syncState = _isOnline() ? 'synced' : 'offline';
        }
        _emitStatus();
      });
    } catch (e) {}

    try {
      var res = await client.auth.getSession();
      _session = (res && res.data && res.data.session) || null;
      if (_session && _session.user) {
        _setCachedUser(_session.user);
        _syncState = _isOnline() ? 'synced' : 'offline';
      } else {
        _setCachedUser(null);
        _syncState = 'signed_out';
      }
    } catch (e) {
      _setCachedUser(null);
      _syncState = _isOnline() ? 'signed_out' : 'offline';
    }
    _emitStatus();
    return { configured: true, user: _user, session: _session };
  }

  function hasMeaningfulLocalData(state) {
    if (!state || typeof state !== 'object') return false;
    if ((Number(state.xp) || 0) > 0 || (Number(state.tp) || 0) > 0 || (Number(state.bs) || 0) > 0) return true;
    if (state.onboarding && state.onboarding.complete) return true;
    if (Array.isArray(state.dhikrSessions) && state.dhikrSessions.length > 0) return true;
    if (state.log && typeof state.log === 'object') {
      var dates = Object.keys(state.log);
      for (var i = 0; i < dates.length; i++) {
        var entry = state.log[dates[i]] || {};
        if (entry.p && Object.keys(entry.p).some(function(k) { return !!entry.p[k]; })) return true;
        if (entry.d && Object.keys(entry.d).some(function(k) { return !!entry.d[k]; })) return true;
        if (entry.v && Object.keys(entry.v).some(function(k) { return !!entry.v[k]; })) return true;
      }
    }
    return false;
  }

  function _clone(obj) {
    try { return JSON.parse(JSON.stringify(obj)); } catch (e) { return obj; }
  }

  function mergeStates(local, remote, remoteUpdatedAt) {
    if (!remote || typeof remote !== 'object') return local;
    if (!local || typeof local !== 'object') return remote;

    var localTs = Date.parse(local._cloudUpdatedAt || '') || 0;
    var remoteTs = Date.parse(remoteUpdatedAt || remote._cloudUpdatedAt || '') || 0;
    var localHasData = hasMeaningfulLocalData(local);
    var remoteHasData = hasMeaningfulLocalData(remote);

    var preferLocal = (localHasData && !remoteHasData) || (localTs > remoteTs && localHasData);
    var base = _clone(preferLocal ? local : remote);
    var other = preferLocal ? remote : local;

    // Union daily logs so offline prayer/deed check-offs on either device are never lost
    if (other.log && typeof other.log === 'object') {
      if (!base.log || typeof base.log !== 'object') base.log = {};
      Object.keys(other.log).forEach(function(dk) {
        var oEntry = other.log[dk];
        if (!oEntry || typeof oEntry !== 'object') return;
        if (!base.log[dk] || typeof base.log[dk] !== 'object') {
          base.log[dk] = _clone(oEntry);
          return;
        }
        ['p', 'd', 'v'].forEach(function(sub) {
          if (oEntry[sub] && typeof oEntry[sub] === 'object') {
            if (!base.log[dk][sub]) base.log[dk][sub] = {};
            Object.keys(oEntry[sub]).forEach(function(k) {
              if (oEntry[sub][k] && !base.log[dk][sub][k]) base.log[dk][sub][k] = oEntry[sub][k];
            });
          }
        });
      });
    }

    // Preserve highest cumulative milestones/XP
    ['xp', 'tp', 'bs', 'pd', 'pdArchived', 'memorized'].forEach(function(numKey) {
      var bv = Number(base[numKey]) || 0;
      var ov = Number(other[numKey]) || 0;
      if (ov > bv) base[numKey] = ov;
    });

    if (typeof window !== 'undefined' && typeof window.lvFrom === 'function') {
      base.lv = window.lvFrom(base.xp || 0);
    }

    // Union unlocked achievements and rewards
    ['ua', 'ur'].forEach(function(mapKey) {
      if (other[mapKey] && typeof other[mapKey] === 'object') {
        if (!base[mapKey] || typeof base[mapKey] !== 'object') base[mapKey] = {};
        Object.keys(other[mapKey]).forEach(function(k) {
          if (other[mapKey][k] && !base[mapKey][k]) base[mapKey][k] = other[mapKey][k];
        });
      }
    });

    if (remoteUpdatedAt && (!base._cloudUpdatedAt || remoteTs > localTs)) {
      base._cloudUpdatedAt = remoteUpdatedAt;
    }
    return base;
  }

  async function signUp(email, password) {
    var client = _ensureClient();
    if (!client) return { ok: false, error: 'Cloud client not loaded. Check your connection and reload.' };
    var cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password || String(password).length < 6) {
      return { ok: false, error: 'Enter a valid email and password (at least 6 characters).' };
    }
    try {
      var res = await client.auth.signUp({ email: cleanEmail, password: String(password) });
      if (res.error) return { ok: false, error: res.error.message || 'Sign-up failed.' };
      var user = res.data && res.data.user;
      var session = res.data && res.data.session;
      if (session && user) {
        _session = session;
        _setCachedUser(user);
        _syncState = 'synced';
        _emitStatus();
        return { ok: true, user: user, session: session, needsConfirmation: false };
      }
      return {
        ok: true,
        user: user,
        session: null,
        needsConfirmation: true,
        message: 'Account created! Please confirm your email, then sign in.'
      };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'Network error during sign-up.' };
    }
  }

  async function signIn(email, password) {
    var client = _ensureClient();
    if (!client) return { ok: false, error: 'Cloud client not loaded. Check your connection and reload.' };
    var cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Please enter both email and password.' };
    }
    try {
      var res = await client.auth.signInWithPassword({ email: cleanEmail, password: String(password) });
      if (res.error) return { ok: false, error: res.error.message || 'Sign-in failed.' };
      _session = res.data && res.data.session;
      _setCachedUser(res.data && res.data.user);
      _syncState = 'synced';
      _emitStatus();
      return { ok: true, user: _user, session: _session };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'Network error during sign-in.' };
    }
  }

  async function signOut() {
    if (_pushTimer) { clearTimeout(_pushTimer); _pushTimer = null; }
    var client = _ensureClient();
    if (client) {
      try { await client.auth.signOut(); } catch (e) {}
    }
    _session = null;
    _setCachedUser(null);
    _syncState = 'signed_out';
    _lastError = null;
    _emitStatus();
    return { ok: true };
  }

  async function pullState(fallbackState) {
    var client = _ensureClient();
    var user = getCachedUser();
    if (!client || !user || !user.id) return { ok: false, state: fallbackState };
    if (!_isOnline()) {
      _syncState = 'offline';
      _lastError = 'Internet connection required to load your account.';
      _emitStatus();
      return { ok: false, state: fallbackState, offline: true, error: _lastError };
    }
    _syncState = 'syncing';
    _emitStatus();
    try {
      var res = await client
        .from(TABLE_NAME)
        .select('state, schema_version, updated_at')
        .eq('user_id', user.id)
        .maybeSingle();

      if (res.error) {
        _lastError = res.error.message;
        _syncState = 'error';
        _emitStatus();
        return { ok: false, state: fallbackState, error: res.error.message };
      }

      if (!res.data || !res.data.state) {
        // First time this user has cloud storage: seed initial state in Supabase
        if (hasMeaningfulLocalData(fallbackState)) {
          await pushState(fallbackState);
        } else {
          _syncState = 'synced';
          _emitStatus();
        }
        return { ok: true, state: fallbackState, seeded: true };
      }

      var remoteState = _clone(res.data.state);
      if (res.data.updated_at) remoteState._cloudUpdatedAt = res.data.updated_at;
      if (typeof window !== 'undefined' && typeof window.normalizeState === 'function') {
        remoteState = window.normalizeState(remoteState);
      }
      _lsSet(LAST_SYNC_PREFIX + user.id, res.data.updated_at || new Date().toISOString());
      _syncState = 'synced';
      _lastError = null;
      _emitStatus();
      return { ok: true, state: remoteState, remote: true };
    } catch (e) {
      _lastError = (e && e.message) || 'Pull failed';
      _syncState = _isOnline() ? 'error' : 'offline';
      _emitStatus();
      return { ok: false, state: fallbackState, error: _lastError };
    }
  }

  async function pullAndMerge(localState) {
    return pullState(localState);
  }

  async function pushState(state) {
    var client = _ensureClient();
    var user = getCachedUser();
    if (!client || !user || !user.id || !state) return { ok: false };

    if (!_isOnline()) {
      _syncState = 'offline';
      _lastError = 'Internet connection required to save changes.';
      _emitStatus();
      return { ok: false, offline: true, error: _lastError };
    }
    if (_pushInFlight) return { ok: false, busy: true };

    _pushInFlight = true;
    _syncState = 'syncing';
    _emitStatus();
    try {
      var nowIso = new Date().toISOString();
      var payload = _clone(state);
      payload._cloudUpdatedAt = nowIso;
      var res = await client.from(TABLE_NAME).upsert({
        user_id: user.id,
        state: payload,
        schema_version: Number(payload.schemaVersion) || 2,
        updated_at: nowIso
      }, { onConflict: 'user_id' });

      if (res.error) {
        _lastError = res.error.message;
        _syncState = 'error';
        _emitStatus();
        return { ok: false, error: res.error.message };
      }

      state._cloudUpdatedAt = nowIso;
      _lsSet(LAST_SYNC_PREFIX + user.id, nowIso);
      _syncState = 'synced';
      _lastError = null;
      _emitStatus();
      return { ok: true, updatedAt: nowIso };
    } catch (e) {
      _lastError = (e && e.message) || 'Save failed';
      _syncState = _isOnline() ? 'error' : 'offline';
      _emitStatus();
      return { ok: false, error: _lastError };
    } finally {
      _pushInFlight = false;
    }
  }

  function schedulePush(state) {
    var user = getCachedUser();
    if (!user || !user.id || !state) return;
    if (!_isOnline()) {
      _syncState = 'offline';
      _lastError = 'Internet connection required to save changes.';
      _emitStatus();
      return;
    }
    _syncState = 'pending';
    _emitStatus();
    if (_pushTimer) clearTimeout(_pushTimer);
    _pushTimer = setTimeout(function() {
      _pushTimer = null;
      pushState(state);
    }, PUSH_DEBOUNCE_MS);
  }

  async function flushPending() {
    var user = getCachedUser();
    if (!user || !user.id) return { ok: false };
    if (!_pushTimer) return { ok: true, skipped: true };
    clearTimeout(_pushTimer);
    _pushTimer = null;
    if (typeof window !== 'undefined' && window.S) {
      return pushState(window.S);
    }
    return { ok: false };
  }

  async function deleteCloudState() {
    var client = _ensureClient();
    var user = getCachedUser();
    if (!client || !user || !user.id) return { ok: false };
    try {
      var res = await client.from(TABLE_NAME).delete().eq('user_id', user.id);
      _lsDel(LAST_SYNC_PREFIX + user.id);
      if (res.error) return { ok: false, error: res.error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e && e.message };
    }
  }

  function getStatus() {
    var user = getCachedUser();
    return {
      configured: !!_ensureClient(),
      online: _isOnline(),
      onlineOnly: ONLINE_ONLY,
      user: user,
      syncState: user ? _syncState : 'signed_out',
      lastSyncedAt: user ? _lsGet(LAST_SYNC_PREFIX + user.id) : null,
      lastError: _lastError
    };
  }

  window.CloudSync = {
    SUPABASE_URL: SUPABASE_URL,
    ONLINE_ONLY: ONLINE_ONLY,
    init: init,
    signUp: signUp,
    signIn: signIn,
    signOut: signOut,
    pullState: pullState,
    pullAndMerge: pullAndMerge,
    pushState: pushState,
    schedulePush: schedulePush,
    flushPending: flushPending,
    deleteCloudState: deleteCloudState,
    mergeStates: mergeStates,
    hasMeaningfulLocalData: hasMeaningfulLocalData,
    getCachedUser: getCachedUser,
    getStatus: getStatus
  };
})();
