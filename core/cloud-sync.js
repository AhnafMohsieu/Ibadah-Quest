/* core/cloud-sync.js — Supabase Auth & online cloud state persistence */
(function() {
  'use strict';

  var SUPABASE_URL = 'https://qiglgufwxevdzoenbvqu.supabase.co';
  var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFpZ2xndWZ3eGV2ZHpvZW5idnF1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NzYzNzcsImV4cCI6MjExMjU1MjM3N30.wvOWq7ImoXWgSysG1fFZFmPUFFV72236NJc_i1Of9UU';
  var TABLE_NAME = 'user_states';
  var CACHED_USER_KEY = 'iq_cloud_user';
  var LAST_SYNC_PREFIX = 'iq_cloud_last_sync_';
  var PUSH_DEBOUNCE_MS = 400;
  var RETRY_BASE_MS = 5000;
  var RETRY_MAX_MS = 30000;
  var ONLINE_ONLY = true;

  var _client = null;
  var _user = null;
  var _session = null;
  var _syncState = 'signed_out'; // 'signed_out' | 'synced' | 'syncing' | 'pending' | 'reconnecting' | 'offline' | 'error'
  var _lastError = null;
  var _pushTimer = null;
  var _retryTimer = null;
  var _retryDelayMs = RETRY_BASE_MS;
  var _retryPending = false;
  var _pushInFlight = false;
  var _normalizedEnabled = true;
  var _revisionSupported = true;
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
          detectSessionInUrl: true,
          storageKey: 'iq_supabase_auth'
        }
      });
    }
    return _client;
  }

  function _clearRetryTimer() {
    if (_retryTimer) {
      clearTimeout(_retryTimer);
      _retryTimer = null;
    }
  }

  function _scheduleRetry() {
    if (!_retryPending || !getCachedUser() || _retryTimer) return;
    var delay = _retryDelayMs;
    _retryDelayMs = Math.min(RETRY_MAX_MS, _retryDelayMs * 2);
    _retryTimer = setTimeout(function() {
      _retryTimer = null;
      if (_isOnline() && typeof window !== 'undefined' && window.S && _retryPending) {
        pushState(window.S);
      } else if (_retryPending) {
        _scheduleRetry();
      }
    }, delay);
  }

  function _bindLifecycleListeners() {
    if (_listenersBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    _listenersBound = true;
    window.addEventListener('online', function() {
      _retryDelayMs = RETRY_BASE_MS;
      if (getCachedUser()) {
        if (_retryPending || _pushTimer) {
          _syncState = 'reconnecting';
          _emitStatus();
          flushPending();
        } else {
          _syncState = 'synced';
          _lastError = null;
          _emitStatus();
        }
      }
    });
    window.addEventListener('offline', function() {
      if (getCachedUser()) {
        _syncState = 'offline';
        _lastError = 'Signal lost — changes will auto-save when back online.';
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
      client.auth.onAuthStateChange(function(event, session) {
        _session = session || null;
        _setCachedUser(session ? session.user : null);
        if (event === 'PASSWORD_RECOVERY') {
          try {
            if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
              window.dispatchEvent(new CustomEvent('iq:password-recovery', { detail: { user: _user } }));
            }
          } catch (e) {}
        }
        if (!_user) {
          _syncState = 'signed_out';
        } else {
          _syncState = _isOnline() ? (_retryPending ? 'reconnecting' : 'synced') : 'offline';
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

  async function signUp(email, password) {
    var client = _ensureClient();
    if (!client) return { ok: false, error: 'Cloud client not loaded. Check your connection and reload.' };
    var cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password || String(password).length < 6) {
      return { ok: false, error: 'Enter a valid email and password (at least 6 characters).' };
    }
    try {
      var res = await client.auth.signUp({
        email: cleanEmail,
        password: String(password),
        options: { emailRedirectTo: 'https://ahnafmohsieu.github.io/Ibadah-Quest/' }
      });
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

  async function signInWithGoogle() {
    var client = _ensureClient();
    if (!client) return { ok: false, error: 'Cloud client not loaded. Check your connection and reload.' };
    try {
      var redirectUrl = (typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol))
        ? (window.location.origin + window.location.pathname)
        : 'https://ahnafmohsieu.github.io/Ibadah-Quest/';
      var res = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: redirectUrl }
      });
      if (res && res.error) {
        var msg = String(res.error.message || 'Google sign-in failed.');
        if (/unsupported provider|not enabled/i.test(msg)) {
          msg = 'Google sign-in is not enabled on Supabase yet. Use Email & Password below, or enable Google in Supabase Authentication -> Providers.';
        }
        return { ok: false, error: msg };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'Network error during Google sign-in.' };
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

  async function resetPassword(email) {
    var client = _ensureClient();
    if (!client) return { ok: false, error: 'Cloud client not loaded. Check your connection and reload.' };
    var cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return { ok: false, error: 'Please enter your email address.' };
    if (typeof client.auth.resetPasswordForEmail !== 'function') {
      return { ok: false, error: 'Password reset is not supported by this client.' };
    }
    try {
      var res = await client.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: 'https://ahnafmohsieu.github.io/Ibadah-Quest/'
      });
      if (res && res.error) return { ok: false, error: res.error.message || 'Could not send reset email.' };
      return { ok: true, message: 'Password reset link sent! Check your email inbox.' };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'Network error during password reset.' };
    }
  }

  async function updatePassword(newPassword) {
    var client = _ensureClient();
    if (!client) return { ok: false, error: 'Cloud client not loaded.' };
    if (!newPassword || String(newPassword).length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    if (typeof client.auth.updateUser !== 'function') {
      return { ok: false, error: 'Password update is not supported by this client.' };
    }
    try {
      var res = await client.auth.updateUser({ password: String(newPassword) });
      if (res && res.error) return { ok: false, error: res.error.message || 'Could not update password.' };
      return { ok: true, message: 'Password updated successfully.' };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'Network error while updating password.' };
    }
  }

  async function signOut() {
    if (_pushTimer) { clearTimeout(_pushTimer); _pushTimer = null; }
    _clearRetryTimer();
    _retryPending = false;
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

  function _isMissingRelationError(err) {
    if (!err) return false;
    var msg = String(err.message || err.code || '');
    return msg.indexOf('42P01') !== -1 || msg.indexOf('PGRST205') !== -1 || msg.indexOf('42703') !== -1 || msg.indexOf('does not exist') !== -1 || msg.indexOf('Could not find the') !== -1;
  }

  async function _syncNormalizedTables(client, user, state, nowIso) {
    if (!_normalizedEnabled || !client || typeof client.from !== 'function' || !user || !user.id || !state) return;
    try {
      var pRes = await client.from('profiles').upsert({
        user_id: user.id,
        avatar: String(state.avatar || ''),
        xp: Math.max(0, Number(state.xp) || 0),
        level: Math.max(1, Number(state.lv) || 1),
        current_streak: Math.max(0, Number(state.cs) || 0),
        best_streak: Math.max(0, Number(state.bs) || 0),
        perfect_days: Math.max(0, Number(state.pd) || 0),
        total_prayers: Math.max(0, Number(state.tp) || 0),
        theme: String(state.theme || 'light'),
        updated_at: nowIso
      }, { onConflict: 'user_id' });
      if (pRes && pRes.error && _isMissingRelationError(pRes.error)) {
        _normalizedEnabled = false;
        return;
      }

      var tasks = [];
      if (state.log && typeof state.log === 'object') {
        var recentKeys = Object.keys(state.log).sort().slice(-7);
        if (recentKeys.length) {
          var logRows = recentKeys.map(function(dk) {
            var e = state.log[dk] || {};
            return {
              user_id: user.id,
              log_date: dk,
              prayers: e.p || {},
              deeds: e.d || {},
              voluntary: e.v || {},
              updated_at: nowIso
            };
          });
          tasks.push(client.from('daily_logs').upsert(logRows, { onConflict: 'user_id,log_date' }));
        }
      }

      if (Array.isArray(state.dhikrSessions) && state.dhikrSessions.length) {
        var latestSessions = state.dhikrSessions.slice(-10).map(function(s, idx) {
          return {
            user_id: user.id,
            id: String((s && s.id) || ((s && s.ts) ? ('ts_' + s.ts) : ('sess_' + idx))),
            phrase: String((s && (s.phrase || s.name || s.id)) || ''),
            count: Math.max(0, Number(s && s.count) || 0),
            target: Math.max(1, Number(s && s.target) || 33),
            completed_at: (s && s.ts) ? new Date(s.ts).toISOString() : nowIso
          };
        });
        tasks.push(client.from('dhikr_sessions').upsert(latestSessions, { onConflict: 'user_id,id' }));
      }
      if (tasks.length) await Promise.all(tasks);
    } catch (e) {
      // Normalized mirror is best-effort and never blocks primary state save
    }
  }

  async function pushState(state) {
    var client = _ensureClient();
    var user = getCachedUser();
    if (!client || !user || !user.id || !state) return { ok: false };

    if (!_isOnline()) {
      _retryPending = true;
      _syncState = 'offline';
      _lastError = 'Signal lost — changes will auto-save when back online.';
      _emitStatus();
      _scheduleRetry();
      return { ok: false, offline: true, queued: true, error: _lastError };
    }
    if (_pushInFlight) return { ok: false, busy: true };

    _pushInFlight = true;
    _syncState = 'syncing';
    _emitStatus();
    try {
      var nowIso = new Date().toISOString();
      var nextRev = Math.max(1, (Number(state._cloudRevision) || 0) + 1);
      var payload = _clone(state);
      payload._cloudUpdatedAt = nowIso;
      payload._cloudRevision = nextRev;
      var upsertRow = {
        user_id: user.id,
        state: payload,
        schema_version: Number(payload.schemaVersion) || 2,
        updated_at: nowIso
      };
      if (_revisionSupported) upsertRow.revision = nextRev;

      var res = await client.from(TABLE_NAME).upsert(upsertRow, { onConflict: 'user_id' });
      if (res.error && _revisionSupported && _isMissingRelationError(res.error)) {
        _revisionSupported = false;
        delete upsertRow.revision;
        res = await client.from(TABLE_NAME).upsert(upsertRow, { onConflict: 'user_id' });
      }

      if (res.error) {
        _retryPending = true;
        _lastError = res.error.message;
        _syncState = 'error';
        _emitStatus();
        _scheduleRetry();
        return { ok: false, error: res.error.message };
      }

      state._cloudUpdatedAt = nowIso;
      state._cloudRevision = nextRev;
      _retryPending = false;
      _retryDelayMs = RETRY_BASE_MS;
      _clearRetryTimer();
      _lsSet(LAST_SYNC_PREFIX + user.id, nowIso);
      _syncState = 'synced';
      _lastError = null;
      _emitStatus();
      await _syncNormalizedTables(client, user, payload, nowIso);
      return { ok: true, updatedAt: nowIso, revision: nextRev };
    } catch (e) {
      _retryPending = true;
      _lastError = (e && e.message) || 'Save failed';
      _syncState = _isOnline() ? 'error' : 'offline';
      _emitStatus();
      _scheduleRetry();
      return { ok: false, error: _lastError };
    } finally {
      _pushInFlight = false;
    }
  }

  function schedulePush(state) {
    var user = getCachedUser();
    if (!user || !user.id || !state) return;
    if (!_isOnline()) {
      _retryPending = true;
      _syncState = 'offline';
      _lastError = 'Signal lost — changes will auto-save when back online.';
      _emitStatus();
      _scheduleRetry();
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
    if (!_pushTimer && !_retryPending) return { ok: true, skipped: true };
    if (_pushTimer) {
      clearTimeout(_pushTimer);
      _pushTimer = null;
    }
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
      retryPending: _retryPending,
      lastSyncedAt: user ? _lsGet(LAST_SYNC_PREFIX + user.id) : null,
      lastError: _lastError
    };
  }

  async function healthCheck() {
    var started = Date.now();
    var client = _ensureClient();
    if (!client) return { ok: false, online: _isOnline(), authOk: false, dbOk: false, latencyMs: 0, error: 'Supabase client not loaded' };
    if (!_isOnline()) return { ok: false, online: false, authOk: false, dbOk: false, latencyMs: 0, error: 'Offline' };
    var authOk = false;
    var dbOk = false;
    var err = null;
    try {
      var sessionRes = await client.auth.getSession();
      authOk = !(sessionRes && sessionRes.error);
      var user = getCachedUser();
      if (user && user.id) {
        var dbRes = await client.from(TABLE_NAME).select('user_id').eq('user_id', user.id).maybeSingle();
        dbOk = !(dbRes && dbRes.error);
        if (dbRes && dbRes.error) err = dbRes.error.message;
      } else {
        dbOk = authOk;
      }
    } catch (e) {
      err = (e && e.message) || 'Health check failed';
    }
    return {
      ok: authOk && dbOk,
      online: _isOnline(),
      authOk: authOk,
      dbOk: dbOk,
      latencyMs: Date.now() - started,
      error: err
    };
  }

  window.CloudSync = {
    SUPABASE_URL: SUPABASE_URL,
    ONLINE_ONLY: ONLINE_ONLY,
    init: init,
    signUp: signUp,
    signIn: signIn,
    signInWithGoogle: signInWithGoogle,
    resetPassword: resetPassword,
    updatePassword: updatePassword,
    signOut: signOut,
    pullState: pullState,
    pullAndMerge: pullAndMerge,
    pushState: pushState,
    schedulePush: schedulePush,
    flushPending: flushPending,
    deleteCloudState: deleteCloudState,
    healthCheck: healthCheck,
    hasMeaningfulLocalData: hasMeaningfulLocalData,
    getCachedUser: getCachedUser,
    getStatus: getStatus
  };
})();
