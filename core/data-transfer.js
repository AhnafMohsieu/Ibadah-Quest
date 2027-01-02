/* core/data-transfer.js — Account switch/reset, CSV/JSON export/import, undo bar & corruption recovery UI */
(function() {
  'use strict';

  function createDataTransfer(deps) {
    var d = deps || {};
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);
    var doc = d.document !== undefined ? d.document : (typeof document !== 'undefined' ? document : null);
    var userKey = d.userKey || (typeof USER_KEY !== 'undefined' ? USER_KEY : 'iq9_active_user');
    var prefix = d.prefix || (typeof PREFIX !== 'undefined' ? PREFIX : 'iq9_user_');

    var _hooks = {
      initApp: typeof d.initApp === 'function' ? d.initApp : null,
      finishInit: typeof d.finishInit === 'function' ? d.finishInit : null,
      getState: typeof d.getState === 'function' ? d.getState : null,
      setState: typeof d.setState === 'function' ? d.setState : null,
      getCurrentUser: typeof d.getCurrentUser === 'function' ? d.getCurrentUser : null,
      setCurrentUser: typeof d.setCurrentUser === 'function' ? d.setCurrentUser : null
    };

    var _postImportHook = null;
    var _undoPending = false;

    function setBootHooks(hooks) {
      if (!hooks) return;
      if (typeof hooks.initApp === 'function') _hooks.initApp = hooks.initApp;
      if (typeof hooks.finishInit === 'function') _hooks.finishInit = hooks.finishInit;
      if (typeof hooks.getState === 'function') _hooks.getState = hooks.getState;
      if (typeof hooks.setState === 'function') _hooks.setState = hooks.setState;
      if (typeof hooks.getCurrentUser === 'function') _hooks.getCurrentUser = hooks.getCurrentUser;
      if (typeof hooks.setCurrentUser === 'function') _hooks.setCurrentUser = hooks.setCurrentUser;
    }

    function _getLs() {
      if (d.localStorage !== undefined) return d.localStorage;
      try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
    }

    function _getSs() {
      if (d.sessionStorage !== undefined) return d.sessionStorage;
      try { return typeof sessionStorage !== 'undefined' ? sessionStorage : null; } catch (e) { return null; }
    }

    function _getState() {
      if (_hooks.getState) return _hooks.getState();
      if (typeof S !== 'undefined' && S) return S;
      return win ? win.S : null;
    }

    function _setState(next) {
      if (_hooks.setState) { _hooks.setState(next); return; }
      if (win) win.S = next;
    }

    function _getUser() {
      if (_hooks.getCurrentUser) return _hooks.getCurrentUser();
      return 'default';
    }

    function _setUser(u) {
      if (_hooks.setCurrentUser) _hooks.setCurrentUser(u);
    }

    function _initApp() {
      if (_hooks.initApp) _hooks.initApp();
      else if (win && typeof win.initApp === 'function') win.initApp();
    }

    function _finishInit() {
      if (_hooks.finishInit) _hooks.finishInit();
      else if (win && typeof win.finishInit === 'function') win.finishInit();
    }

    function _save() {
      var fn = d.saveState || (win && win.saveState) || (typeof saveState === 'function' ? saveState : null);
      if (typeof fn === 'function') fn();
    }

    function _loadState() {
      var fn = d.loadState || (win && win.loadState) || (typeof loadState === 'function' ? loadState : null);
      return typeof fn === 'function' ? fn() : null;
    }

    function _freshState() {
      var fn = d.freshState || (win && win.freshState) || (typeof freshState === 'function' ? freshState : null);
      return typeof fn === 'function' ? fn() : {};
    }

    function _normalizeState(val) {
      var fn = d.normalizeState || (win && win.normalizeState) || (typeof normalizeState === 'function' ? normalizeState : null);
      return typeof fn === 'function' ? fn(val) : val;
    }

    function _today() {
      var fn = d.today || (typeof today === 'function' ? today : (win && win.getTodayKey));
      if (typeof fn === 'function') return fn();
      var now = new Date();
      return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }

    function _applyTheme() {
      var fn = d.iqApplyTheme || (win && win.iqApplyTheme);
      if (typeof fn === 'function') fn();
    }

    function _renderAll() {
      var fn = d.renderAll || (win && win.renderAll) || (typeof renderAll === 'function' ? renderAll : null);
      if (typeof fn === 'function') fn();
    }

    function _toast(icon, msg, conf, ms) {
      var fn = d.toast || (win && win.toast);
      if (typeof fn === 'function') fn(icon, msg, conf, ms);
    }

    function _openToastModal(html, overlayId) {
      var fn = d.openToastModal || (win && win.openToastModal);
      return typeof fn === 'function' ? fn(html, overlayId) : null;
    }

    function _confirmDialog(title, msg, confirmLabel, onConfirm, isDanger) {
      var fn = d.iqConfirmDialog || (win && win.iqConfirmDialog);
      if (typeof fn === 'function') fn(title, msg, confirmLabel, onConfirm, isDanger);
    }

    function _promptDialog(title, msg, placeholder, onSubmit) {
      var fn = d.iqPromptDialog || (win && win.iqPromptDialog);
      if (typeof fn === 'function') fn(title, msg, placeholder, onSubmit);
    }

    function _isRealBrowser() {
      if (typeof d.isRealBrowser === 'function') return !!d.isRealBrowser();
      if (win && win.Dialogs && typeof win.Dialogs.isRealBrowser === 'function') return win.Dialogs.isRealBrowser();
      return typeof navigator !== 'undefined' && /Mozilla|Chrome|Safari|WebKit/i.test(navigator.userAgent || '');
    }

    function _icon(key) {
      var fn = d.iqIcon || (win && win.iqIcon) || (typeof iqIcon === 'function' ? iqIcon : null);
      return typeof fn === 'function' ? fn(key) : '';
    }

    function _emoji(key) {
      var fn = d.iqEmoji || (win && win.iqEmoji) || (typeof iqEmoji === 'function' ? iqEmoji : null);
      return typeof fn === 'function' ? fn(key) : '';
    }

    function _getStorage() {
      if (d.storage !== undefined) return d.storage;
      return win ? win.Storage : null;
    }

    function _getCloudSync() {
      if (d.cloudSync !== undefined) return d.cloudSync;
      return win ? win.CloudSync : null;
    }

    function _getBackup() {
      if (d.backup !== undefined) return d.backup;
      return win ? win.Backup : null;
    }

    function _getRecovery() {
      if (d.recovery !== undefined) return d.recovery;
      return win ? win.Recovery : null;
    }

    function _getAuth() {
      if (d.auth !== undefined) return d.auth;
      return win ? win.Auth : null;
    }

    function showWelcomeOverlay() {
      var auth = _getAuth();
      if (auth && typeof auth.close === 'function') {
        try { auth.close(); } catch (e) {}
      }
      if (!doc) return;
      var mainView = doc.getElementById('introMainView');
      var setupView = doc.getElementById('introSetupView');
      if (setupView) setupView.setAttribute('hidden', '');
      if (mainView) mainView.removeAttribute('hidden');
      var overlay = doc.getElementById('introOverlay');
      if (overlay) {
        overlay.style.display = 'flex';
        overlay.style.opacity = '1';
        overlay.style.pointerEvents = 'auto';
        overlay.classList.add('visible');
      }
      try {
        if (doc.documentElement && doc.documentElement.classList) {
          doc.documentElement.classList.add('iq-overlay-open');
          doc.documentElement.classList.remove('iq-boot-welcome');
        }
      } catch (e) {}
    }

    function switchUser() {
      if (!doc) return;
      var inp = doc.getElementById('usernameInput');
      if (!inp || !inp.value || !inp.value.trim()) return;
      _save();
      var nextUser = inp.value.trim();
      _setUser(nextUser);
      try { var ls = _getLs(); if (ls) ls.setItem(userKey, nextUser); } catch (e) {}
      _setState(_loadState());
      _initApp();
    }

    function _clearUserSensitiveArtifacts() {
      var ls = _getLs();
      if (ls) {
        var extraKeys = [];
        for (var i = 0; i < ls.length; i++) {
          var k = ls.key(i);
          if (!k) continue;
          if (k === 'iq_zakat_inputs' || k === 'iq9_preimport_1' || k === 'iq9_preimport_2' ||
              k.indexOf('iq_sec_') === 0 || k.indexOf('iq_cloud_last_sync_') === 0) {
            extraKeys.push(k);
          }
        }
        extraKeys.forEach(function(k) { try { ls.removeItem(k); } catch (e) {} });
      }
      var cacheApi = (win && win.caches) || (typeof caches !== 'undefined' ? caches : null);
      if (cacheApi && typeof cacheApi.delete === 'function') {
        try { cacheApi.delete('iq-cdn-v1').catch(function() {}); } catch (e) {}
      }
    }

    async function logout() {
      try {
        var ss = _getSs();
        if (ss) {
          ss.removeItem('iq_session_authenticated');
          ss.removeItem('iq_unlocked_' + _getUser());
        }
      } catch (e) {}
      var cloudSync = _getCloudSync();
      if (cloudSync && typeof cloudSync.signOut === 'function') {
        if (typeof cloudSync.flushPending === 'function') {
          try { await cloudSync.flushPending(); } catch (e) {}
        }
        try { await cloudSync.signOut(); } catch (e) {}
        _clearUserSensitiveArtifacts();
        _performResetAll();
        if (win && typeof win.renderProfile === 'function') win.renderProfile();
        return;
      }
      _save();
      var auth = _getAuth();
      if (auth && typeof auth.lockUser === 'function') {
        auth.lockUser();
      } else if (auth && typeof auth.show === 'function') {
        auth.show('login');
      } else {
        _setUser('default');
        try { var ls = _getLs(); if (ls) ls.setItem(userKey, 'default'); } catch (e) {}
        _setState(_loadState());
        _initApp();
      }
    }

    function _performResetAll() {
      var ls = _getLs();
      if (ls) {
        var keys = [];
        for (var i = 0; i < ls.length; i++) {
          var k = ls.key(i);
          if (k && (k.startsWith(prefix) || k === userKey)) keys.push(k);
        }
        keys.forEach(function(k) { ls.removeItem(k); });
        try { ls.removeItem('iq_intro_seen'); } catch (e) {}
        try { ls.removeItem('iq_guest_mode'); } catch (e) {}
      }
      var storage = _getStorage();
      if (storage && storage.destroy) {
        storage.destroy(_getUser()).catch(function() {});
      }
      var fresh = _freshState();
      fresh.introSeen = false;
      _setState(fresh);
      _save();
      _applyTheme();
      _renderAll();
      showWelcomeOverlay();
    }

    function resetAll(force) {
      if (force === true) { _performResetAll(); return; }
      var confirmFn = d.confirm || (typeof confirm === 'function' ? confirm : null);
      if (!_isRealBrowser() && confirmFn) {
        if (!confirmFn(_emoji('alert-triangle') + ' Reset all data? This cannot be undone.')) return;
        _performResetAll();
        return;
      }
      _confirmDialog('Reset All Progress?', 'This permanently deletes your logs, streaks, XP, and settings on this device.', 'Reset All', _performResetAll, true);
    }

    function _clearContentCaches() {
      var cacheApi = (win && win.caches) || (typeof caches !== 'undefined' ? caches : null);
      if (cacheApi && typeof cacheApi.delete === 'function') {
        try { cacheApi.delete('iq-cdn-v2').catch(function() {}); } catch (e) {}
      }
      var idb = (win && win.indexedDB) || (typeof indexedDB !== 'undefined' ? indexedDB : null);
      if (idb && typeof idb.deleteDatabase === 'function') {
        try { idb.deleteDatabase('iq-content-cache'); } catch (e) {}
      }
    }

    function deleteAllUserData() {
      _confirmDialog(
        'Delete All On-Device & Cloud Data?',
        'Removes your synced cloud worship state and all Ibadah Quest data on this device. This cannot be undone.',
        'Delete Everything',
        async function() {
          var cloudSync = _getCloudSync();
          var hasCloudUser = !!(cloudSync && (typeof cloudSync.getCachedUser !== 'function' || cloudSync.getCachedUser()));
          var cloudAuthRetained = false;
          if (hasCloudUser && typeof cloudSync.deleteCloudState === 'function') {
            var delRes;
            try {
              delRes = await cloudSync.deleteCloudState();
            } catch (e) {
              delRes = { ok: false, error: (e && e.message) || 'Cloud deletion failed' };
            }
            if (!delRes || !delRes.ok) {
              var errText = (delRes && delRes.error) || 'network error';
              if (typeof console !== 'undefined' && console.warn) {
                console.warn('[DataTransfer] Aborted local wipe because cloud deletion failed:', errText);
              }
              _toast(_icon('alert-triangle'), 'Could not delete cloud data (' + errText + '). Local data was kept — please try again.', false, 4500);
              return { ok: false, cloudError: errText };
            }
            cloudAuthRetained = !!delRes.authRetained;
          }
          if (hasCloudUser && typeof cloudSync.signOut === 'function') {
            try { await cloudSync.signOut(); } catch (e) {}
          }
          var ls = _getLs();
          if (ls) {
            var keys = [];
            for (var i = 0; i < ls.length; i++) {
              var k = ls.key(i);
              if (k && k.indexOf('iq') === 0) keys.push(k);
            }
            keys.forEach(function(k) { try { ls.removeItem(k); } catch (e) {} });
            try { ls.removeItem('iq_intro_seen'); } catch (e) {}
          }
          _clearUserSensitiveArtifacts();
          _clearContentCaches();
          var storage = _getStorage();
          if (storage && storage.destroy) {
            try { storage.destroy(_getUser()).catch(function() {}); } catch (e) {}
          }
          var fresh = _freshState();
          fresh.introSeen = false;
          _setState(fresh);
          _save();
          _applyTheme();
          _renderAll();
          showWelcomeOverlay();
          if (cloudAuthRetained) {
            _toast(_icon('info'), 'Cloud records & local data cleared. Your login account is still active — delete it via support if needed.', false, 4500);
          } else {
            _toast(_icon('check'), 'All personal worship data cleared', false, 2600);
          }
          return { ok: true, authRetained: cloudAuthRetained };
        },
        true
      );
    }

    function exportCSVData() {
      var st = _getState();
      var rows = [['date', 'prayers_done', 'prayers_qada', 'dhikr_count', 'fasted']];
      var log = (st && st.log) ? st.log : {};
      Object.keys(log).sort().forEach(function(dt) {
        var day = log[dt] || {};
        var p = day.p || {};
        var done = 0, qada = 0;
        Object.keys(p).forEach(function(k) {
          if (p[k] === 'qada') qada++;
          else if (p[k]) done++;
        });
        var dSum = 0;
        var dMap = day.d || {};
        Object.keys(dMap).forEach(function(k) { dSum += Number(dMap[k] || 0); });
        var fasted = (st && st.fastingDays && st.fastingDays[dt]) ? '1' : '0';
        rows.push([dt, done, qada, dSum, fasted]);
      });
      var csv = rows.map(function(r) { return r.join(','); }).join('\n');
      if (doc && typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = doc.createElement('a');
        a.href = url; a.download = 'ibadah-quest-log-' + _today() + '.csv';
        doc.body.appendChild(a); a.click(); a.remove();
        URL.revokeObjectURL(url);
        _toast(_icon('download'), 'CSV activity log exported', false, 2000);
      }
      return csv;
    }

    function _downloadBackup(data) {
      if (typeof d.downloadBackup === 'function') { d.downloadBackup(data); return; }
      if (!doc || typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = doc.createElement('a');
      a.href = url; a.download = 'ibadah-quest-backup-' + _today() + '.json';
      doc.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    }

    function _collectExportExtras(data) {
      var ls = _getLs();
      if (!ls) return data;
      try { var th = ls.getItem('iqTheme'); if (th !== null && th !== undefined) data.iqTheme = th; } catch (e) {}
      try {
        var zi = JSON.parse(ls.getItem('iq_zakat_inputs') || 'null');
        if (zi && typeof zi === 'object' && !Array.isArray(zi)) data.iq_zakat_inputs = zi;
      } catch (e) {}
      try {
        var cer = JSON.parse(ls.getItem('iq_content_error_reports') || 'null');
        if (Array.isArray(cer) && cer.length) data.iq_content_error_reports = cer;
      } catch (e) {}
      return data;
    }

    function _finalizeExport(data) {
      _collectExportExtras(data);
      var backup = _getBackup();
      if (backup && typeof backup.buildExport === 'function') return backup.buildExport(data);
      // Backup module unavailable: keep the legacy envelope rather than fail.
      if (!data._exported) data._exported = new Date().toISOString();
      if (!data._version) data._version = '1.0';
      return data;
    }

    function exportDataLS() {
      var ls = _getLs();
      var data = {};
      if (ls) {
        for (var i = 0; i < ls.length; i++) {
          var k = ls.key(i);
          if (k && (k.startsWith(prefix) || k === userKey)) {
            try { data[k] = JSON.parse(ls.getItem(k)); } catch (e) { data[k] = ls.getItem(k); }
          }
        }
      }
      _downloadBackup(_finalizeExport(data));
      _toast(_icon('download'), 'Backup exported (v2.1)', false, 2000);
    }

    function exportData() {
      var storage = _getStorage();
      if (storage && storage.exportAll) {
        storage.exportAll().then(function(data) {
          _downloadBackup(_finalizeExport(data));
          _toast(_icon('download'), 'Backup exported (v2.1)', false, 2000);
        }).catch(function() {
          exportDataLS();
        });
      } else {
        exportDataLS();
      }
    }

    function _completeImport() {
      _setState(_loadState());
      var hook = _postImportHook; _postImportHook = null;
      if (typeof hook === 'function') hook(); else _initApp();
      if (_undoPending) { _undoPending = false; showUndoImportBar(); }
      _toast(_icon('upload'), 'Backup imported!', false, 2000);
    }

    function importDataLS(data) {
      var ls = _getLs();
      if (ls) {
        var keys = [];
        for (var i = 0; i < ls.length; i++) {
          var k = ls.key(i);
          if (k && (k.startsWith(prefix) || k === userKey)) keys.push(k);
        }
        keys.forEach(function(k) { ls.removeItem(k); });
        try { ls.removeItem('iq_intro_seen'); } catch (e) {}
        var backupMod = _getBackup();
        var allowKey = (backupMod && typeof backupMod.isAllowedBackupKey === 'function')
          ? backupMod.isAllowedBackupKey
          : function(k) {
              return k === userKey || k === 'iqTheme' || k === 'iq_zakat_inputs' ||
                (typeof k === 'string' && k.indexOf(prefix) === 0 && /^[a-zA-Z0-9_-]{1,32}$/.test(k.slice(prefix.length)));
            };
        Object.keys(data).forEach(function(k) {
          if (k === '_exported' || k === '_version' || k === '_appVersion' || k === '_checksum') return;
          if (!allowKey(k)) {
            if (typeof console !== 'undefined' && console.warn) console.warn('[Backup] Blocked disallowed key during import:', k);
            return;
          }
          try { ls.setItem(k, typeof data[k] === 'string' ? data[k] : JSON.stringify(data[k])); } catch (e) {}
        });
      }
      _completeImport();
    }

    function importData() {
      if (!doc) return;
      var inp = doc.createElement('input');
      inp.type = 'file'; inp.accept = '.json';
      // If the user cancels the picker during a recovery import, drop the pending
      // boot hook so a later ordinary import can't double-run boot wiring.
      try { inp.addEventListener('cancel', function() { _postImportHook = null; }); } catch (e) {}
      inp.onchange = function(e) {
        var file = e.target.files[0];
        if (!file) return;
        var backupRef = _getBackup();
        var maxBytes = (backupRef && backupRef.MAX_BACKUP_BYTES) || (10 * 1024 * 1024);
        if (typeof file.size === 'number' && file.size > maxBytes) {
          _toast(_icon('alert-triangle'), 'Backup file is too large (max 10 MB).', false, 3200);
          return;
        }
        var ReaderCtor = d.FileReader || FileReader;
        var reader = new ReaderCtor();
        reader.onload = function(ev) {
          var data;
          try { data = JSON.parse(ev.target.result); } catch (err) {
            _toast(_icon('alert-triangle'), 'Not a valid JSON backup.', false, 2400); return;
          }
          var backup = _getBackup();
          var verdict = (backup && typeof backup.validateBackup === 'function')
            ? backup.validateBackup(data)
            : { ok: !!(data && typeof data === 'object' && !Array.isArray(data)) };
          if (!verdict.ok) { _toast(_icon('alert-triangle'), verdict.error || 'Invalid backup file.', false, 3200); return; }
          delete data._exported; delete data._version; delete data._appVersion; delete data._checksum;
          _undoPending = true;
          // Snapshot BOTH stores before anything is touched: LS keys plus the
          // current IndexedDB contents (so IDB-path imports are fully revertible).
          var storage = _getStorage();
          var ls = _getLs();
          var snapAndGo = function(idbExport) {
            if (backup && typeof backup.snapshotBeforeImport === 'function') {
              try { backup.snapshotBeforeImport(ls, idbExport); } catch (err) {}
            }
            if (storage && storage.importAll) {
              storage.importAll(data).then(function() {
                _completeImport();
              }).catch(function() {
                importDataLS(data);
              });
            } else {
              importDataLS(data);
            }
          };
          if (storage && storage.exportAll) {
            storage.exportAll().then(snapAndGo).catch(function() { snapAndGo(null); });
          } else {
            snapAndGo(null);
          }
        };
        reader.readAsText(file);
      };
      inp.click();
    }

    function showUndoImportBar() {
      var ov = _openToastModal('<div class="recovery-box"><h2>Import finished</h2>' +
        '<p>Your previous data was snapshotted. Keep the import?</p>' +
        '<div class="recovery-actions">' +
        '<button class="btn btn-primary" data-action="keep">Keep imported data</button>' +
        '<button class="btn" data-action="undo">Undo — restore my previous data</button>' +
        '</div></div>', 'recoveryOverlay');
      if (!ov) return;
      ov.querySelectorAll('[data-action]').forEach(function(b) {
        b.addEventListener('click', function() {
          if (b.getAttribute('data-action') === 'undo') {
            var backup = _getBackup();
            var ls = _getLs();
            var storage = _getStorage();
            var n = (backup && typeof backup.rollbackSnapshot === 'function')
              ? backup.rollbackSnapshot(ls) : 0;
            var rec = (backup && typeof backup.readSnapshot === 'function')
              ? backup.readSnapshot(ls) : null;
            if (rec && rec.idb && storage && storage.importAll) {
              try { storage.importAll(rec.idb).catch(function() {}); } catch (e) {}
            }
            _setState(_loadState());
            _initApp();
            _toast(n ? _icon('refresh-cw') : _icon('info'),
                  n ? 'Previous data restored!' : 'No snapshot found.', false, 2200);
          }
          ov.classList.remove('show'); ov.style.pointerEvents = '';
          ov.style.display = 'none'; ov.innerHTML = '';
        });
      });
    }

    function _hide(el) { el.style.display = 'none'; el.innerHTML = ''; el.classList.remove('show'); el.style.pointerEvents = ''; }

    function showRecoveryModal() {
      var rec = _getRecovery();
      if (!rec) return;
      var ov = _openToastModal(rec.buildRecoveryHtml(win ? win.__iqCorruption : null), 'recoveryOverlay');
      if (!ov) return;
      ov.querySelectorAll('[data-action]').forEach(function(b) {
        b.addEventListener('click', function() {
          var a = b.getAttribute('data-action');
          if (a === 'salvage') recoverSalvage();
          else if (a === 'import') recoverImport();
          else if (a === 'fresh') recoverFresh();
        });
      });
    }

    function continueBootAfterRecovery() {
      var ov = doc ? doc.getElementById('recoveryOverlay') : null;
      if (ov) _hide(ov);
      if (win) win.__iqCorruption = null; // subsequent saveState calls are safe again
      _finishInit();
    }

    function applySalvage(result) {
      if (result) { _setState(_normalizeState(result)); _save(); _toast(_icon('sparkles'), 'Recovered your data!'); }
      else _toast(_icon('alert-triangle'), 'Could not recover — choose another option.');
      if (result) continueBootAfterRecovery(); // failure stays on the modal
    }

    function recoverSalvage() {
      var rec = _getRecovery();
      var storage = _getStorage();
      var ls = _getLs();
      var raw = null;
      try { raw = ls ? ls.getItem(prefix + _getUser()) : null; } catch (e) {}
      if ((!raw || raw === 'undefined') && storage && storage.getRaw && win && win.__iqCorruption && win.__iqCorruption.source === 'idb') {
        storage.getRaw(prefix + _getUser()).then(function(v) {
          applySalvage(rec.salvageInto(_freshState(), v));
        }).catch(function() { applySalvage(null); });
        return;
      }
      var lsResult = rec.salvageInto(_freshState(), raw);
      if (lsResult) { applySalvage(lsResult); return; }
      // LS unusable — fall back to the IndexedDB copy before offering
      // destructive options (never leave the user stuck / force a wipe).
      if (storage && storage.getRaw) {
        storage.getRaw(prefix + _getUser()).then(function(v) {
          var idbResult = (v && !rec.isJunkState(v))
            ? rec.salvageInto(_freshState(), v) : null;
          if (idbResult) { applySalvage(idbResult); }
          else { showRecoveryModal(); _toast(_icon('alert-triangle'), 'Could not recover — choose another option.'); }
        }).catch(function() {
          _toast(_icon('alert-triangle'), 'Could not recover — choose another option.');
        });
        return;
      }
      _toast(_icon('alert-triangle'), 'Could not recover — choose another option.');
    }

    function recoverImport() {
      var ov = doc ? doc.getElementById('recoveryOverlay') : null;
      if (ov) _hide(ov);
      if (win) win.__iqCorruption = null; // cleared BEFORE importData so post-import saveState is safe
      _postImportHook = _finishInit;
      importData();
    }

    function recoverFresh() {
      var rec = _getRecovery();
      var storage = _getStorage();
      var promptFn = d.prompt || (typeof prompt === 'function' ? prompt : null);
      var applyResetToken = function(token) {
        if (!rec.freshStartAllowed(token)) { _toast(_icon('info'), 'Confirmation did not match. Nothing was erased.'); return; }
        _setState(_freshState());
        _save();
        _applyTheme();
        _toast(_icon('sprout'), 'Fresh start ready.');
        continueBootAfterRecovery();
      };
      var proceed = function() {
        if (!_isRealBrowser() && promptFn) {
          applyResetToken(promptFn('Type RESET to erase corrupted data and start fresh:'));
          return;
        }
        _promptDialog('Start Fresh', 'Type RESET to erase corrupted data and start fresh:', 'RESET', applyResetToken);
      };
      // A typed wipe must never destroy the only healthy copy of user data.
      if (storage && storage.load) {
        storage.load(_getUser()).then(function(stored) {
          if (stored && !rec.isJunkState(stored)) {
            // Healthy copy survives in IndexedDB - recover it instead.
            _toast(_icon('sparkles'), 'Healthy data found on device - recovering that instead.');
            _setState(_normalizeState(stored));
            _save();
            continueBootAfterRecovery();
            return;
          }
          proceed();
        }).catch(proceed);
        return;
      }
      proceed();
    }

    return {
      setBootHooks: setBootHooks,
      showWelcomeOverlay: showWelcomeOverlay,
      switchUser: switchUser,
      logout: logout,
      resetAll: resetAll,
      deleteAllUserData: deleteAllUserData,
      exportCSVData: exportCSVData,
      exportDataLS: exportDataLS,
      exportData: exportData,
      importDataLS: importDataLS,
      importData: importData,
      showUndoImportBar: showUndoImportBar,
      showRecoveryModal: showRecoveryModal,
      continueBootAfterRecovery: continueBootAfterRecovery,
      recoverSalvage: recoverSalvage,
      applySalvage: applySalvage,
      recoverImport: recoverImport,
      recoverFresh: recoverFresh
    };
  }

  if (typeof window !== 'undefined') {
    var defaultTransfer = createDataTransfer();
    defaultTransfer.create = createDataTransfer;
    window.createDataTransfer = createDataTransfer;
    window.DataTransfer = defaultTransfer;
    window.iqShowWelcomeOverlay = defaultTransfer.showWelcomeOverlay;
    window.switchUser = defaultTransfer.switchUser;
    window.logout = defaultTransfer.logout;
    window.resetAll = defaultTransfer.resetAll;
    window.deleteAllUserData = defaultTransfer.deleteAllUserData;
    window.exportCSVData = defaultTransfer.exportCSVData;
    window.exportData = defaultTransfer.exportData;
    window.importData = defaultTransfer.importData;
    window.showUndoImportBar = defaultTransfer.showUndoImportBar;
    window.showRecoveryModal = defaultTransfer.showRecoveryModal;
    window.continueBootAfterRecovery = defaultTransfer.continueBootAfterRecovery;
    window.recoverSalvage = defaultTransfer.recoverSalvage;
    window.recoverFresh = defaultTransfer.recoverFresh;
    window.recoverImport = defaultTransfer.recoverImport;
  }
})();
