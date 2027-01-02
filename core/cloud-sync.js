/* core/cloud-sync.js — Cloud state push/pull/merge orchestration & window.CloudSync facade */
(function() {
  'use strict';

  var TABLE_NAME = 'user_states';
  var LAST_SYNC_PREFIX = 'iq_cloud_last_sync_';
  var ONLINE_ONLY = false;
  var ALLOWED_THEMES = { light: true, dark: true, night: true, system: true };

  function _isMissingFunctionError(err) {
    if (!err) return false;
    var msg = String(err.message || err.code || '');
    return msg.indexOf('PGRST202') !== -1 || msg.indexOf('42883') !== -1 || msg.indexOf('Could not find the function') !== -1 || msg.indexOf('does not exist') !== -1;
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

  function _isMissingRelationError(err) {
    if (!err) return false;
    var msg = String(err.message || err.code || '');
    return msg.indexOf('42P01') !== -1 || msg.indexOf('PGRST205') !== -1 || msg.indexOf('42703') !== -1 || msg.indexOf('does not exist') !== -1 || msg.indexOf('Could not find the') !== -1;
  }

  function createCloudSync(deps) {
    var d = deps || {};
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);
    var tableName = d.tableName || TABLE_NAME;
    var lastSyncPrefix = d.lastSyncPrefix || LAST_SYNC_PREFIX;
    var now = typeof d.now === 'function' ? d.now : function() { return Date.now(); };

    var _normalizedEnabled = true;
    var _revisionSupported = true;

    function _getLs() {
      if (d.localStorage !== undefined) return d.localStorage;
      try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
    }

    function _lsGet(k) {
      try { var ls = _getLs(); return ls ? ls.getItem(k) : null; } catch (e) { return null; }
    }

    function _lsSet(k, v) {
      try { var ls = _getLs(); if (ls) ls.setItem(k, v); } catch (e) {}
    }

    function _lsDel(k) {
      try { var ls = _getLs(); if (ls) ls.removeItem(k); } catch (e) {}
    }

    function _resolveAuth() {
      if (d.auth) return d.auth;
      var factory = d.createCloudAuth || (win && win.createCloudAuth) || (typeof window !== 'undefined' ? window.createCloudAuth : null);
      if (typeof factory === 'function') {
        return factory({
          window: win,
          localStorage: d.localStorage,
          supabase: d.supabase,
          client: d.client,
          supabaseUrl: d.supabaseUrl,
          supabaseAnonKey: d.supabaseAnonKey,
          cachedUserKey: d.cachedUserKey,
          redirectUrl: d.redirectUrl
        });
      }
      if (win && win.CloudAuth) return win.CloudAuth;
      if (typeof window !== 'undefined' && window.CloudAuth) return window.CloudAuth;
      throw new Error('CloudAuth module must be loaded before core/cloud-sync.js');
    }

    var auth = _resolveAuth();

    function _resolveQueue() {
      if (d.queue) return d.queue;
      var factory = d.createSyncQueue || (win && win.createSyncQueue) || (typeof window !== 'undefined' ? window.createSyncQueue : null);
      if (typeof factory === 'function') {
        return factory({
          window: win,
          document: d.document,
          navigator: d.navigator,
          isOnline: d.isOnline,
          setTimeout: d.setTimeout,
          clearTimeout: d.clearTimeout,
          pushDebounceMs: d.pushDebounceMs,
          retryBaseMs: d.retryBaseMs,
          retryMaxMs: d.retryMaxMs,
          getUser: function() { return auth.getCachedUser(); },
          getState: d.getState || function() { return (win && win.S) ? win.S : null; },
          onPush: function(st) { return pushState(st); },
          getStatus: function() { return getStatus(); }
        });
      }
      throw new Error('SyncQueue module must be loaded before core/cloud-sync.js');
    }

    var queue = _resolveQueue();
    if (d.queue && typeof queue.setHandlers === 'function') {
      queue.setHandlers({
        getUser: function() { return auth.getCachedUser(); },
        getState: d.getState || function() { return (win && win.S) ? win.S : null; },
        onPush: function(st) { return pushState(st); },
        getStatus: function() { return getStatus(); }
      });
    }

    async function init() {
      queue.bindLifecycleListeners();
      var res = await auth.init({
        onAuthChange: function(_event, _session, user) {
          if (!user) {
            queue.setSyncState('signed_out');
          } else {
            queue.setSyncState(queue.isOnline() ? (queue.isRetryPending() ? 'reconnecting' : 'synced') : 'offline');
          }
          queue.emitStatus();
        }
      });

      if (!res.configured) {
        if (res.user) queue.setSyncState(queue.isOnline() ? 'pending' : 'offline');
        queue.emitStatus();
        return { configured: false, user: res.user };
      }

      if (res.session && res.session.user) {
        queue.setSyncState(queue.isOnline() ? 'synced' : 'offline');
      } else {
        queue.setSyncState(queue.isOnline() ? 'signed_out' : 'offline');
      }
      queue.emitStatus();
      return { configured: true, user: res.user, session: res.session };
    }

    async function signUp(email, password, captchaToken) {
      var res = await auth.signUp(email, password, captchaToken);
      if (res.ok && !res.needsConfirmation && res.session && res.user) {
        queue.setSyncState('synced');
        queue.emitStatus();
      }
      return res;
    }

    async function signIn(email, password, captchaToken) {
      var res = await auth.signIn(email, password, captchaToken);
      if (res.ok) {
        queue.setSyncState('synced');
        queue.emitStatus();
      }
      return res;
    }

    async function signInWithGoogle() {
      return auth.signInWithGoogle();
    }

    async function resetPassword(email, captchaToken) {
      return auth.resetPassword(email, captchaToken);
    }

    async function updatePassword(newPassword) {
      return auth.updatePassword(newPassword);
    }

    async function signOut() {
      queue.clearPushTimer();
      queue.clearRetryTimer();
      await auth.signOut();
      queue.reset();
      return { ok: true };
    }

    async function _syncNormalizedTables(client, user, state, nowIso) {
      if (!_normalizedEnabled || !client || typeof client.from !== 'function' || !user || !user.id || !state) return;
      try {
        var pRes = await client.from('profiles').upsert({
          user_id: user.id,
          display_name: String(state.name || '').slice(0, 120),
          avatar: String(state.avatar || '').slice(0, 128),
          xp: Math.max(0, Number(state.xp) || 0),
          level: Math.max(1, Number(state.lv) || 1),
          current_streak: Math.max(0, Number(state.cs) || 0),
          best_streak: Math.max(0, Number(state.bs) || 0),
          perfect_days: Math.max(0, Number(state.pd) || 0),
          total_prayers: Math.max(0, Number(state.tp) || 0),
          theme: ALLOWED_THEMES[state.theme] ? state.theme : 'light',
          updated_at: nowIso
        }, { onConflict: 'user_id' });
        if (pRes && pRes.error) {
          if (_isMissingRelationError(pRes.error)) {
            _normalizedEnabled = false;
            return;
          }
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[CloudSync] Normalized profiles sync error:', pRes.error.message || pRes.error);
          }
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
          var catalog = (win && Array.isArray(win.DHIKR_COUNTER_DATA)) ? win.DHIKR_COUNTER_DATA : null;
          var byId = Object.create(null);
          state.dhikrSessions.slice(-10).forEach(function(s, idx) {
            var preset = (catalog && s && s.dhikrId != null && catalog[Number(s.dhikrId) % catalog.length]) || null;
            var rowId = String((s && s.id) || ((s && s.ts) ? ('ts_' + s.ts + '_' + idx) : ('sess_' + idx))).slice(0, 128) || ('sess_' + idx);
            var phraseVal = String(
              (s && (s.phrase || s.name || s.transliteration)) ||
              (preset && (preset.transliteration || preset.arabic || preset.english)) ||
              (s && s.dhikrId != null ? ('dhikr_' + s.dhikrId) : '') ||
              rowId
            ).slice(0, 200);
            byId[rowId] = {
              user_id: user.id,
              id: rowId,
              phrase: phraseVal,
              count: Math.min(1000000, Math.max(0, Math.floor(Number(s && s.count) || 0))),
              target: Math.min(1000000, Math.max(1, Math.floor(Number(s && s.target) || 33))),
              completed_at: (s && s.ts) ? new Date(s.ts).toISOString() : nowIso
            };
          });
          var latestSessions = Object.keys(byId).map(function(k) { return byId[k]; });
          if (latestSessions.length) {
            tasks.push(client.from('dhikr_sessions').upsert(latestSessions, { onConflict: 'user_id,id' }));
          }
        }
        if (tasks.length) {
          var taskRes = await Promise.all(tasks);
          taskRes.forEach(function(tr) {
            if (tr && tr.error && typeof console !== 'undefined' && console.warn) {
              console.warn('[CloudSync] Normalized mirror sync error:', tr.error.message || tr.error);
            }
          });
        }
      } catch (e) {
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('[CloudSync] Normalized sync warning:', (e && e.message) || e);
        }
      }
    }

    async function pullState(fallbackState) {
      var client = auth.ensureClient();
      var user = auth.getCachedUser();
      if (!client || !user || !user.id) return { ok: false, state: fallbackState };
      if (!queue.isOnline()) {
        queue.setSyncState('offline');
        queue.setLastError('Internet connection required to load your account.');
        queue.emitStatus();
        return { ok: false, state: fallbackState, offline: true, error: queue.getLastError() };
      }
      queue.setSyncState('syncing');
      queue.emitStatus();
      try {
        var res = await client
          .from(tableName)
          .select('state, schema_version, updated_at')
          .eq('user_id', user.id)
          .maybeSingle();

        if (res.error) {
          queue.setLastError(res.error.message);
          queue.setSyncState('error');
          queue.emitStatus();
          return { ok: false, state: fallbackState, error: res.error.message };
        }

        if (!res.data || !res.data.state) {
          if (fallbackState && fallbackState._cloudUserId && fallbackState._cloudUserId !== user.id) {
            if (typeof console !== 'undefined' && console.warn) {
              console.warn('[CloudSync] Blocked cross-user seed attempt from prior local owner');
            }
            queue.setSyncState('synced');
            queue.setLastError(null);
            queue.emitStatus();
            return { ok: true, state: null, seeded: false, crossUserBlocked: true };
          }
          if (hasMeaningfulLocalData(fallbackState)) {
            await pushState(fallbackState);
          } else {
            queue.setSyncState('synced');
            queue.emitStatus();
          }
          return { ok: true, state: fallbackState, seeded: true };
        }

        var sameOwner = !!(fallbackState && fallbackState._cloudUserId === user.id);
        var remoteTs = res.data.updated_at ? Date.parse(res.data.updated_at) : 0;
        var localDirtyTs = (fallbackState && Number(fallbackState._localDirtyAt)) || 0;
        if (sameOwner && (queue.isRetryPending() || (localDirtyTs > 0 && localDirtyTs > remoteTs))) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[CloudSync] Preserving unsynced local state during re-authentication');
          }
          var syncUp = await pushState(fallbackState);
          if (syncUp && syncUp.ok) {
            return { ok: true, state: fallbackState, preservedLocal: true };
          }
          return { ok: false, state: fallbackState, preservedLocal: true, error: syncUp && syncUp.error };
        }

        var remoteState = _clone(res.data.state);
        if (res.data.updated_at) remoteState._cloudUpdatedAt = res.data.updated_at;
        remoteState._cloudUserId = user.id;
        remoteState._localDirtyAt = 0;
        var normalizer = typeof d.normalizeState === 'function'
          ? d.normalizeState
          : (win && typeof win.normalizeState === 'function' ? win.normalizeState : null);
        if (normalizer) {
          remoteState = normalizer(remoteState);
        }
        _lsSet(lastSyncPrefix + user.id, res.data.updated_at || new Date(now()).toISOString());
        queue.setSyncState('synced');
        queue.setLastError(null);
        queue.emitStatus();
        return { ok: true, state: remoteState, remote: true };
      } catch (e) {
        var errMsg = (e && e.message) || 'Pull failed';
        queue.setLastError(errMsg);
        queue.setSyncState(queue.isOnline() ? 'error' : 'offline');
        queue.emitStatus();
        return { ok: false, state: fallbackState, error: errMsg };
      }
    }

    async function pullAndMerge(localState) {
      return pullState(localState);
    }

    async function pushState(state) {
      var client = auth.ensureClient();
      var user = auth.getCachedUser();
      if (!client || !user || !user.id || !state) return { ok: false };

      if (!queue.isOnline()) {
        return queue.markOfflineQueued();
      }
      if (queue.isPushInFlight()) {
        if (typeof queue.markDirtyDuringPush === 'function') queue.markDirtyDuringPush();
        return { ok: false, busy: true, queued: true };
      }

      queue.setPushInFlight(true);
      queue.setSyncState('syncing');
      queue.emitStatus();
      var shouldFollowUp = false;
      try {
        var prevRev = Number(state._cloudRevision) || 0;
        if (_revisionSupported && prevRev > 0 && typeof client.from === 'function') {
          var checkTbl = client.from(tableName);
          if (checkTbl && typeof checkTbl.select === 'function') {
            var revRes = await checkTbl.select('revision').eq('user_id', user.id).maybeSingle();
            if (revRes && revRes.error && _isMissingRelationError(revRes.error)) {
              _revisionSupported = false;
            } else if (revRes && revRes.data && Number(revRes.data.revision) > prevRev) {
              var remoteRev = Number(revRes.data.revision);
              if (typeof console !== 'undefined' && console.warn) {
                console.warn('[CloudSync] Revision conflict detected (local ' + prevRev + ' < remote ' + remoteRev + ')');
              }
              var conflictMsg = 'Newer cloud state exists from another tab/device.';
              queue.clearRetryTimer();
              queue.setSyncState('error');
              queue.setLastError(conflictMsg);
              queue.emitStatus();
              try {
                if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                  win.dispatchEvent(new CustomEvent('iq:cloud-conflict', { detail: { localRevision: prevRev, remoteRevision: remoteRev } }));
                }
              } catch (ce) {}
              return { ok: false, conflict: true, remoteRevision: remoteRev, error: conflictMsg };
            }
          }
        }
        var pushStartedAt = now();
        var nowIso = new Date(pushStartedAt).toISOString();
        var nextRev = Math.max(1, prevRev + 1);
        var payload = _clone(state);
        payload._cloudUpdatedAt = nowIso;
        payload._cloudRevision = nextRev;
        payload._cloudUserId = user.id;
        payload._localDirtyAt = 0;
        var upsertRow = {
          user_id: user.id,
          state: payload,
          schema_version: Number(payload.schemaVersion) || 2,
          updated_at: nowIso
        };
        if (_revisionSupported) upsertRow.revision = nextRev;

        var res = await client.from(tableName).upsert(upsertRow, { onConflict: 'user_id' });
        if (res.error && _revisionSupported && _isMissingRelationError(res.error)) {
          _revisionSupported = false;
          delete upsertRow.revision;
          res = await client.from(tableName).upsert(upsertRow, { onConflict: 'user_id' });
        }

        if (res.error) {
          queue.markFailure(res.error.message);
          return { ok: false, error: res.error.message };
        }

        state._cloudUpdatedAt = nowIso;
        state._cloudRevision = nextRev;
        state._cloudUserId = user.id;
        if ((Number(state._localDirtyAt) || 0) <= pushStartedAt) {
          state._localDirtyAt = 0;
        }
        _lsSet(lastSyncPrefix + user.id, nowIso);
        if (typeof queue.hasDirtyDuringPush === 'function' && queue.hasDirtyDuringPush()) {
          queue.setSyncState('pending');
          queue.emitStatus();
        } else {
          queue.markSuccess();
        }
        await _syncNormalizedTables(client, user, payload, nowIso);
        return { ok: true, updatedAt: nowIso, revision: nextRev };
      } catch (e) {
        var errMsg = (e && e.message) || 'Save failed';
        queue.markFailure(errMsg);
        return { ok: false, error: errMsg };
      } finally {
        queue.setPushInFlight(false);
        shouldFollowUp = typeof queue.consumeDirtyDuringPush === 'function' && queue.consumeDirtyDuringPush();
        if (shouldFollowUp && queue.isOnline() && auth.getCachedUser()) {
          var followUpState = (typeof d.getState === 'function' ? d.getState() : (win && win.S)) || state;
          var sched = d.setTimeout || (typeof setTimeout === 'function' ? setTimeout : null);
          if (sched) {
            sched(function() { pushState(followUpState); }, 0);
          } else {
            pushState(followUpState);
          }
        }
      }
    }

    function schedulePush(state) {
      queue.schedulePush(state);
    }

    async function flushPending(stateOverride) {
      return queue.flushPending(stateOverride);
    }

    async function deleteCloudState() {
      var client = auth.ensureClient();
      var user = auth.getCachedUser();
      if (!client || !user || !user.id) return { ok: false, error: 'Not signed in or cloud client unavailable.' };
      try {
        if (typeof client.rpc === 'function') {
          var rpcRes = await client.rpc('delete_my_account');
          if (!rpcRes || !rpcRes.error) {
            _lsDel(lastSyncPrefix + user.id);
            return { ok: true, mode: 'account_rpc' };
          }
          if (!_isMissingFunctionError(rpcRes.error)) {
            var rpcErr = rpcRes.error.message || 'Account deletion failed';
            if (typeof console !== 'undefined' && console.warn) {
              console.warn('[CloudSync] Account delete RPC failed:', rpcErr);
            }
            return { ok: false, error: rpcErr };
          }
        }
        var tables = [tableName, 'profiles', 'daily_logs', 'dhikr_sessions'];
        for (var i = 0; i < tables.length; i++) {
          var t = tables[i];
          var res = await client.from(t).delete().eq('user_id', user.id);
          if (res && res.error) {
            if (t !== tableName && _isMissingRelationError(res.error)) continue;
            var tErr = res.error.message || ('Failed deleting ' + t);
            if (typeof console !== 'undefined' && console.warn) {
              console.warn('[CloudSync] Cloud delete failed on ' + t + ':', tErr);
            }
            return { ok: false, error: tErr };
          }
        }
        _lsDel(lastSyncPrefix + user.id);
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('[CloudSync] delete_my_account RPC unavailable; deleted tables only, auth.users retained');
        }
        return { ok: true, mode: 'tables_only', authRetained: true };
      } catch (e) {
        var msg = (e && e.message) || 'Account deletion failed';
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('[CloudSync] Account delete exception:', msg);
        }
        return { ok: false, error: msg };
      }
    }

    function getStatus() {
      var user = auth.getCachedUser();
      return {
        configured: !!auth.ensureClient(),
        online: queue.isOnline(),
        onlineOnly: ONLINE_ONLY,
        user: user,
        syncState: user ? queue.getSyncState() : 'signed_out',
        retryPending: queue.isRetryPending(),
        lastSyncedAt: user ? _lsGet(lastSyncPrefix + user.id) : null,
        lastError: queue.getLastError()
      };
    }

    async function healthCheck() {
      var started = now();
      var client = auth.ensureClient();
      if (!client) return { ok: false, online: queue.isOnline(), authOk: false, dbOk: false, latencyMs: 0, error: 'Supabase client not loaded' };
      if (!queue.isOnline()) return { ok: false, online: false, authOk: false, dbOk: false, latencyMs: 0, error: 'Offline' };
      var authOk = false;
      var dbOk = false;
      var err = null;
      try {
        var sessionRes = await client.auth.getSession();
        authOk = !(sessionRes && sessionRes.error);
        var user = auth.getCachedUser();
        if (user && user.id) {
          var dbRes = await client.from(tableName).select('user_id').eq('user_id', user.id).maybeSingle();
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
        online: queue.isOnline(),
        authOk: authOk,
        dbOk: dbOk,
        latencyMs: now() - started,
        error: err
      };
    }

    return {
      SUPABASE_URL: auth.SUPABASE_URL,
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
      setPersistSession: function(remember) { return typeof auth.setPersistSession === 'function' ? auth.setPersistSession(remember) : undefined; },
      getCachedUser: auth.getCachedUser,
      getStatus: getStatus
    };
  }

  if (typeof window !== 'undefined') {
    var defaultSync = createCloudSync();
    defaultSync.create = createCloudSync;
    window.createCloudSync = createCloudSync;
    window.CloudSync = defaultSync;
  }
})();
