/* core/storage.js — Pure IndexedDB persistence adapter & storage metrics */
(function() {
  'use strict';

  var DEFAULT_DB_NAME = 'ibadah-quest';
  var DEFAULT_DB_VERSION = 1;
  var DEFAULT_STORE_NAME = 'state';
  var DEFAULT_USER_PREFIX = 'iq9_user_';
  var DEFAULT_SIZE_PREFIX = 'iq9_';

  function createStorage(deps) {
    var d = deps || {};
    var dbName = d.dbName || DEFAULT_DB_NAME;
    var dbVersion = typeof d.dbVersion === 'number' ? d.dbVersion : DEFAULT_DB_VERSION;
    var storeName = d.storeName || DEFAULT_STORE_NAME;
    var userPrefix = d.userPrefix || DEFAULT_USER_PREFIX;
    var sizePrefix = d.sizePrefix || DEFAULT_SIZE_PREFIX;
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);

    var db = null;

    function _getIndexedDB() {
      if (d.indexedDB !== undefined) return d.indexedDB;
      return win ? win.indexedDB : null;
    }

    function _getLocalStorage() {
      if (d.localStorage !== undefined) return d.localStorage;
      if (win && win.localStorage) return win.localStorage;
      try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
    }

    function init() {
      return new Promise(function(resolve, reject) {
        if (db) { resolve(db); return; }
        var idb = _getIndexedDB();
        if (!idb) {
          reject(new Error('IndexedDB not supported'));
          return;
        }
        try {
          var req = idb.open(dbName, dbVersion);
          req.onupgradeneeded = function(e) {
            var database = e.target.result;
            if (!database.objectStoreNames.contains(storeName)) {
              database.createObjectStore(storeName);
            }
          };
          req.onsuccess = function() {
            db = req.result;
            try {
              var nav = win && win.navigator;
              if (nav && nav.storage && typeof nav.storage.persist === 'function') {
                nav.storage.persist().catch(function() {});
              }
            } catch (e) {}
            resolve(db);
          };
          req.onerror = function(e) { reject(e && e.target ? e.target.error : e); };
        } catch (err) {
          reject(err);
        }
      });
    }

    function getStore(mode) {
      if (!db) throw new Error('IndexedDB not initialized or unavailable');
      var tx = db.transaction(storeName, mode);
      return tx.objectStore(storeName);
    }

    function load(user) {
      return new Promise(function(resolve, reject) {
        var req = getStore('readonly').get(user);
        req.onsuccess = function() { resolve(req.result || null); };
        req.onerror = function() { reject(req.error); };
      });
    }

    function save(user, state) {
      state._dbVersion = dbVersion;
      return new Promise(function(resolve, reject) {
        var req = getStore('readwrite').put(state, user);
        req.onsuccess = function() { resolve(); };
        req.onerror = function() { reject(req.error); };
      });
    }

    function saveRaw(key, value) {
      return new Promise(function(resolve, reject) {
        var req = getStore('readwrite').put(value, key);
        req.onsuccess = function() { resolve(); };
        req.onerror = function() { reject(req.error); };
      });
    }

    function getRaw(key) {
      return new Promise(function(resolve, reject) {
        var req = getStore('readonly').get(key);
        req.onsuccess = function() { resolve(req.result); };
        req.onerror = function() { reject(req.error); };
      });
    }

    function destroy(user) {
      return new Promise(function(resolve, reject) {
        var req = getStore('readwrite').delete(user);
        req.onsuccess = function() { resolve(); };
        req.onerror = function() { reject(req.error); };
      });
    }

    function exportAll() {
      return new Promise(function(resolve, reject) {
        var tx, store;
        try {
          tx = db.transaction(storeName, 'readonly');
          store = tx.objectStore(storeName);
        } catch (e) { reject(e); return; }
        var req = store.getAllKeys();
        req.onsuccess = function() {
          var keys = req.result;
          var results = {};
          var pending = keys.length;
          if (pending === 0) { resolve(results); return; }
          for (var i = 0; i < keys.length; i++) {
            (function(key) {
              var r = store.get(key);
              r.onsuccess = function() { results[key] = r.result; if (--pending === 0) resolve(results); };
              r.onerror = function() { reject(r.error); };
            })(keys[i]);
          }
        };
        req.onerror = function() { reject(req.error); };
        tx.onerror = function() { reject(tx.error); };
      });
    }

    function importAll(data) {
      return new Promise(function(resolve, reject) {
        var backup = win && win.Backup;
        var allowKey = (backup && typeof backup.isAllowedIdbKey === 'function')
          ? backup.isAllowedIdbKey
          : function(k) {
              if (k === 'iq9_active_user' || k === 'iqTheme' || k === 'iq_zakat_inputs') return true;
              if (typeof k !== 'string' || !k || k === '__proto__' || k === 'constructor' || k === 'prototype') return false;
              if (k.indexOf(userPrefix) === 0) return /^[a-zA-Z0-9_-]{1,32}$/.test(k.slice(userPrefix.length));
              return /^[a-zA-Z0-9_-]{1,32}$/.test(k) && k.indexOf('iq_') !== 0 && k.indexOf('__') !== 0;
            };
        var tx = db.transaction(storeName, 'readwrite');
        var store = tx.objectStore(storeName);
        var keys = Object.keys(data);
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          if (!allowKey(k)) {
            if (typeof console !== 'undefined' && console.warn) console.warn('[Storage] Blocked disallowed key during IndexedDB import:', k);
            continue;
          }
          store.put(data[k], k);
        }
        tx.oncomplete = function() { resolve(); };
        tx.onerror = function() { reject(tx.error); };
      });
    }

    function migrate(user) {
      var key = userPrefix + user;
      return new Promise(function(resolve, reject) {
        try {
          var ls = _getLocalStorage();
          var raw = ls ? ls.getItem(key) : null;
          if (!raw) { resolve(null); return; }
          var state = JSON.parse(raw);
          save(user, state).then(function() { resolve(state); }).catch(reject);
        } catch (e) {
          reject(e);
        }
      });
    }

    function getStorageSize() {
      var total = 0;
      var ls = _getLocalStorage();
      if (!ls) return total;
      for (var i = 0; i < ls.length; i++) {
        var key = ls.key(i);
        if (key && key.indexOf(sizePrefix) === 0) {
          var val = ls.getItem(key);
          if (val) total += val.length;
        }
      }
      return total;
    }

    return {
      init: init,
      load: load,
      save: save,
      saveRaw: saveRaw,
      getRaw: getRaw,
      destroy: destroy,
      exportAll: exportAll,
      importAll: importAll,
      migrate: migrate,
      getStorageSize: getStorageSize
    };
  }

  if (typeof window !== 'undefined') {
    var defaultStorage = createStorage();
    defaultStorage.create = createStorage;
    window.createStorage = createStorage;
    window.Storage = defaultStorage;
    window.getStorageSize = function() { return defaultStorage.getStorageSize(); };
  }
})();
