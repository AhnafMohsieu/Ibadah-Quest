/* core/sync-queue.js — Debounced push scheduler, exponential backoff retry & online/offline lifecycle */
(function() {
  'use strict';

  var DEFAULT_PUSH_DEBOUNCE_MS = 400;
  var DEFAULT_RETRY_BASE_MS = 5000;
  var DEFAULT_RETRY_MAX_MS = 30000;
  var DEFAULT_MAX_RETRIES = 5;
  var OFFLINE_ERROR_MSG = 'Signal lost — changes will auto-save when back online.';

  function _isPermanentClientError(msg) {
    if (!msg) return false;
    return /\b(400|401|403|404|422)\b|permission denied|check constraint|violates|invalid input/i.test(String(msg));
  }

  function createSyncQueue(deps) {
    var d = deps || {};
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);
    var doc = d.document !== undefined ? d.document : (typeof document !== 'undefined' ? document : null);
    var nav = d.navigator !== undefined ? d.navigator : (typeof navigator !== 'undefined' ? navigator : null);
    var setTimer = d.setTimeout || (typeof setTimeout === 'function' ? setTimeout : function() { return null; });
    var clearTimer = d.clearTimeout || (typeof clearTimeout === 'function' ? clearTimeout : function() {});
    var pushDebounceMs = typeof d.pushDebounceMs === 'number' ? d.pushDebounceMs : DEFAULT_PUSH_DEBOUNCE_MS;
    var retryBaseMs = typeof d.retryBaseMs === 'number' ? d.retryBaseMs : DEFAULT_RETRY_BASE_MS;
    var retryMaxMs = typeof d.retryMaxMs === 'number' ? d.retryMaxMs : DEFAULT_RETRY_MAX_MS;
    var maxRetries = typeof d.maxRetries === 'number' ? d.maxRetries : DEFAULT_MAX_RETRIES;

    var _syncState = 'signed_out'; // 'signed_out' | 'synced' | 'syncing' | 'pending' | 'reconnecting' | 'offline' | 'error'
    var _lastError = null;
    var _pushTimer = null;
    var _retryTimer = null;
    var _retryDelayMs = retryBaseMs;
    var _retryCount = 0;
    var _retryPending = false;
    var _pushInFlight = false;
    var _dirtyDuringPush = false;
    var _listenersBound = false;

    var _getUser = typeof d.getUser === 'function' ? d.getUser : function() { return null; };
    var _getState = typeof d.getState === 'function'
      ? d.getState
      : function() { return (win && win.S) ? win.S : null; };
    var _onPush = typeof d.onPush === 'function' ? d.onPush : function() { return Promise.resolve({ ok: false }); };
    var _getStatus = typeof d.getStatus === 'function'
      ? d.getStatus
      : function() {
          return {
            online: isOnline(),
            syncState: _syncState,
            retryPending: _retryPending,
            lastError: _lastError
          };
        };

    function isOnline() {
      if (typeof d.isOnline === 'function') return !!d.isOnline();
      try { return !nav || nav.onLine !== false; } catch (e) { return true; }
    }

    function getSyncState() { return _syncState; }
    function setSyncState(next) { _syncState = next; }
    function getLastError() { return _lastError; }
    function setLastError(err) { _lastError = err; }
    function isRetryPending() { return _retryPending; }
    function isPushInFlight() { return _pushInFlight; }
    function setPushInFlight(v) { _pushInFlight = !!v; }
    function markDirtyDuringPush() {
      _dirtyDuringPush = true;
      _syncState = 'pending';
      emitStatus();
    }
    function hasDirtyDuringPush() { return _dirtyDuringPush; }
    function consumeDirtyDuringPush() {
      var had = _dirtyDuringPush;
      _dirtyDuringPush = false;
      return had;
    }

    function emitStatus() {
      try {
        if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          win.dispatchEvent(new CustomEvent('iq:cloud-status', { detail: _getStatus() }));
        }
      } catch (e) {}
    }

    function clearPushTimer() {
      if (_pushTimer) {
        clearTimer(_pushTimer);
        _pushTimer = null;
      }
    }

    function clearRetryTimer() {
      if (_retryTimer) {
        clearTimer(_retryTimer);
        _retryTimer = null;
      }
    }

    function scheduleRetry() {
      if (!_retryPending || !_getUser() || _retryTimer) return;
      if (_retryCount >= maxRetries) {
        _retryPending = false;
        emitStatus();
        return;
      }
      _retryCount += 1;
      var delay = _retryDelayMs;
      _retryDelayMs = Math.min(retryMaxMs, _retryDelayMs * 2);
      _retryTimer = setTimer(function() {
        _retryTimer = null;
        var st = _getState();
        if (isOnline() && st && _retryPending) {
          _onPush(st);
        } else if (_retryPending) {
          scheduleRetry();
        }
      }, delay);
    }

    function markOfflineQueued() {
      _retryPending = true;
      _syncState = 'offline';
      _lastError = OFFLINE_ERROR_MSG;
      emitStatus();
      scheduleRetry();
      return { ok: false, offline: true, queued: true, error: _lastError };
    }

    function markSuccess() {
      _retryPending = false;
      _dirtyDuringPush = false;
      _retryDelayMs = retryBaseMs;
      _retryCount = 0;
      clearRetryTimer();
      _syncState = 'synced';
      _lastError = null;
      emitStatus();
    }

    function markFailure(errorMsg) {
      _lastError = errorMsg || 'Save failed';
      _syncState = isOnline() ? 'error' : 'offline';
      if (isOnline() && _isPermanentClientError(_lastError)) {
        _retryPending = false;
        clearRetryTimer();
        emitStatus();
        return;
      }
      _retryPending = true;
      emitStatus();
      scheduleRetry();
    }

    function schedulePush(state) {
      var user = _getUser();
      if (!user || !user.id || !state) return;
      if (!isOnline()) {
        markOfflineQueued();
        return;
      }
      if (_pushInFlight) {
        markDirtyDuringPush();
        return;
      }
      _retryCount = 0;
      _retryDelayMs = retryBaseMs;
      _syncState = 'pending';
      emitStatus();
      clearPushTimer();
      _pushTimer = setTimer(function() {
        _pushTimer = null;
        var latest = (typeof _getState === 'function' ? _getState() : null) || state;
        _onPush(latest);
      }, pushDebounceMs);
    }

    async function flushPending(stateOverride) {
      var user = _getUser();
      if (!user || !user.id) return { ok: false };
      if (!_pushTimer && !_retryPending) return { ok: true, skipped: true };
      clearPushTimer();
      var state = stateOverride !== undefined ? stateOverride : _getState();
      if (state) {
        return _onPush(state);
      }
      return { ok: false };
    }

    function reset() {
      clearPushTimer();
      clearRetryTimer();
      _retryPending = false;
      _dirtyDuringPush = false;
      _retryDelayMs = retryBaseMs;
      _retryCount = 0;
      _syncState = 'signed_out';
      _lastError = null;
      emitStatus();
    }

    function bindLifecycleListeners() {
      if (_listenersBound || !win || typeof win.addEventListener !== 'function') return;
      _listenersBound = true;
      win.addEventListener('online', function() {
        _retryDelayMs = retryBaseMs;
        _retryCount = 0;
        if (_getUser()) {
          if (_retryPending || _pushTimer) {
            _syncState = 'reconnecting';
            emitStatus();
            flushPending();
          } else {
            _syncState = 'synced';
            _lastError = null;
            emitStatus();
          }
        }
      });
      win.addEventListener('offline', function() {
        if (_getUser()) {
          _syncState = 'offline';
          _lastError = OFFLINE_ERROR_MSG;
          emitStatus();
        }
      });
      if (doc && typeof doc.addEventListener === 'function') {
        doc.addEventListener('visibilitychange', function() {
          if (doc.visibilityState === 'hidden') {
            flushPending();
          }
        });
      }
    }

    function setHandlers(handlers) {
      if (!handlers) return;
      if (typeof handlers.getUser === 'function') _getUser = handlers.getUser;
      if (typeof handlers.getState === 'function') _getState = handlers.getState;
      if (typeof handlers.onPush === 'function') _onPush = handlers.onPush;
      if (typeof handlers.getStatus === 'function') _getStatus = handlers.getStatus;
    }

    return {
      OFFLINE_ERROR_MSG: OFFLINE_ERROR_MSG,
      isOnline: isOnline,
      getSyncState: getSyncState,
      setSyncState: setSyncState,
      getLastError: getLastError,
      setLastError: setLastError,
      isRetryPending: isRetryPending,
      isPushInFlight: isPushInFlight,
      setPushInFlight: setPushInFlight,
      markDirtyDuringPush: markDirtyDuringPush,
      hasDirtyDuringPush: hasDirtyDuringPush,
      consumeDirtyDuringPush: consumeDirtyDuringPush,
      emitStatus: emitStatus,
      clearPushTimer: clearPushTimer,
      clearRetryTimer: clearRetryTimer,
      scheduleRetry: scheduleRetry,
      markOfflineQueued: markOfflineQueued,
      markSuccess: markSuccess,
      markFailure: markFailure,
      schedulePush: schedulePush,
      flushPending: flushPending,
      reset: reset,
      bindLifecycleListeners: bindLifecycleListeners,
      setHandlers: setHandlers
    };
  }

  if (typeof window !== 'undefined') {
    window.createSyncQueue = createSyncQueue;
    window.SyncQueue = { create: createSyncQueue };
  }
})();
