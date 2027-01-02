/* features/native-bridge.js — Unified PWA + Capacitor platform adapter
 * Uses native @capacitor/local-notifications when bundled inside Capacitor (iOS/Android),
 * and gracefully falls back to Service Worker / Web Notification + Geolocation APIs in PWA mode.
 */
(function() {
  'use strict';

  function isCapacitorNative() {
    try {
      return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
    } catch (e) {
      return false;
    }
  }

  function getLocalNotificationsPlugin() {
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) {
        return window.Capacitor.Plugins.LocalNotifications;
      }
    } catch (e) {}
    return null;
  }

  async function requestNotificationPermissions() {
    var plugin = getLocalNotificationsPlugin();
    if (plugin && typeof plugin.checkPermissions === 'function') {
      try {
        var st = await plugin.checkPermissions();
        if (st.display !== 'granted' && typeof plugin.requestPermissions === 'function') {
          st = await plugin.requestPermissions();
        }
        return st.display === 'granted';
      } catch (e) {
        return false;
      }
    }
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'default' && typeof Notification.requestPermission === 'function') {
      try {
        var res = await Notification.requestPermission();
        return res === 'granted';
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  async function scheduleNativeBatch(items) {
    var plugin = getLocalNotificationsPlugin();
    if (!plugin || typeof plugin.schedule !== 'function') return { mode: 'web', scheduled: 0 };
    try {
      // Keep within iOS 64-pending-local-notification cap (schedule rolling 7 days max = <=42 alerts)
      var pending = typeof plugin.getPending === 'function' ? await plugin.getPending() : { notifications: [] };
      if (pending && Array.isArray(pending.notifications) && pending.notifications.length) {
        await plugin.cancel({ notifications: pending.notifications.map(function(n) { return { id: n.id }; }) });
      }
      var capped = (Array.isArray(items) ? items : []).slice(0, 60).map(function(it, idx) {
        return {
          id: ((Number(it.id) || (1000 + idx)) & 0x7fffffff) || 1001,
          title: String(it.title || 'Ibadah Quest'),
          body: String(it.body || ''),
          schedule: { at: it.at instanceof Date ? it.at : new Date(it.at), allowWhileIdle: true },
          sound: it.sound || undefined
        };
      });
      if (capped.length) await plugin.schedule({ notifications: capped });
      return { mode: 'capacitor', scheduled: capped.length };
    } catch (e) {
      return { mode: 'capacitor-error', scheduled: 0, error: e && e.message };
    }
  }

  async function sendTestNotification(title, body) {
    var ok = await requestNotificationPermissions();
    if (!ok) return { sent: false, reason: 'permission-denied' };
    var plugin = getLocalNotificationsPlugin();
    if (plugin && typeof plugin.schedule === 'function') {
      try {
        await plugin.schedule({
          notifications: [{
            id: 99991,
            title: title || 'Ibadah Quest',
            body: body || 'Assalamu Alaikum — test reminder received.',
            schedule: { at: new Date(Date.now() + 1500), allowWhileIdle: true }
          }]
        });
        return { sent: true, mode: 'capacitor' };
      } catch (e) {}
    }
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        var reg = await navigator.serviceWorker.ready;
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title || 'Ibadah Quest', {
            body: body || 'Assalamu Alaikum — test reminder received.',
            icon: 'assets/icons/app-icon-192.png',
            badge: 'assets/icons/app-icon-192.png'
          });
          return { sent: true, mode: 'sw' };
        }
      }
    } catch (e) {}
    try {
      new Notification(title || 'Ibadah Quest', {
        body: body || 'Assalamu Alaikum — test reminder received.',
        icon: 'assets/icons/app-icon-192.png',
        badge: 'assets/icons/app-icon-192.png'
      });
      return { sent: true, mode: 'web' };
    } catch (e) {
      return { sent: false, reason: e && e.message };
    }
  }

  var _nativeChromeInitialized = false;
  var _backListenerBound = false;
  var _lastBackPressAt = 0;

  function _getPlugin(name) {
    try {
      if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) {
        return window.Capacitor.Plugins[name];
      }
    } catch (e) {}
    return null;
  }

  function haptic(pattern) {
    var plugin = _getPlugin('Haptics');
    if (plugin) {
      try {
        if (Array.isArray(pattern) && typeof plugin.notification === 'function') {
          plugin.notification({ type: 'SUCCESS' }).catch(function() {});
          return true;
        }
        if (typeof plugin.impact === 'function') {
          plugin.impact({ style: 'LIGHT' }).catch(function() {});
          return true;
        }
      } catch (e) {}
    }
    return false;
  }

  function _hasOpenOverlay() {
    if (typeof document === 'undefined') return false;
    var ids = ['iqDrawer', 'iqNotifDrawer', 'iqChallengeSheet', 'iqMasjidSheet'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el && (el.classList.contains('open') || el.getAttribute('aria-hidden') === 'false')) return true;
    }
    var toastOv = document.getElementById('toastOverlay');
    if (toastOv && toastOv.style.display && toastOv.style.display !== 'none') return true;
    var muh = document.getElementById('muhasabahModal');
    if (muh && muh.innerHTML && muh.innerHTML.trim()) return true;
    return false;
  }

  function _handleBackPress(appPlugin) {
    if (typeof window.iqHandleBackGesture === 'function' && window.iqHandleBackGesture()) {
      return;
    }
    if (_hasOpenOverlay()) {
      if (typeof window.closeActiveSheet === 'function') {
        try { window.closeActiveSheet(); } catch (e) {}
      }
      if (typeof window.closeToastOverlay === 'function') {
        try { window.closeToastOverlay(); } catch (e) {}
      }
      return;
    }
    if (typeof window.goBackTab === 'function' && window.goBackTab()) {
      return;
    }
    if (typeof window.S !== 'undefined' && window.S && window.S.lastTab && window.S.lastTab !== 'today' && window.App && typeof window.App.activateTab === 'function') {
      window.App.activateTab('today');
      return;
    }
    var now = Date.now();
    if (now - _lastBackPressAt > 2000) {
      _lastBackPressAt = now;
      if (typeof window.toast === 'function') {
        var ico = typeof window.iqIcon === 'function' ? window.iqIcon('info') : '';
        window.toast(ico || 'ℹ️', 'Press back again to exit', false, 1800);
      }
      return;
    }
    if (appPlugin && typeof appPlugin.minimizeApp === 'function') {
      appPlugin.minimizeApp().catch(function() {});
    } else if (appPlugin && typeof appPlugin.exitApp === 'function') {
      appPlugin.exitApp().catch(function() {});
    }
  }

  var APP_BUILD = 56;
  var VERSION_URL = 'https://ahnafmohsieu.github.io/Ibadah-Quest/version.json';
  var DEFAULT_APK_URL = 'https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-Android.apk';
  var ALLOWED_APK_PATH_PREFIX = '/AhnafMohsieu/Ibadah-Quest/releases/';
  var _updateChecked = false;

  function _validateApkUrl(candidate) {
    if (typeof candidate !== 'string' || !candidate.trim()) return DEFAULT_APK_URL;
    try {
      var parsed = new URL(candidate.trim());
      if (parsed.protocol === 'https:' && parsed.hostname === 'github.com' && parsed.pathname.indexOf(ALLOWED_APK_PATH_PREFIX) === 0) {
        return parsed.href;
      }
    } catch (e) {}
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[NativeBridge] Blocked untrusted apkUrl in version.json:', candidate);
    }
    return DEFAULT_APK_URL;
  }

  async function checkForAppUpdate(opts) {
    var manual = !!(opts && opts.manual);
    if (!manual && _updateChecked) return { checked: false, skipped: true };
    _updateChecked = true;
    if (typeof fetch !== 'function') return { ok: false };
    var ctl = null, timer = null;
    try {
      if (typeof AbortController !== 'undefined') {
        ctl = new AbortController();
        timer = setTimeout(function() { try { ctl.abort(); } catch (e) {} }, 12000);
      }
      var fetchOpts = ctl ? { cache: 'no-store', signal: ctl.signal } : { cache: 'no-store' };
      var res = await fetch(VERSION_URL + '?t=' + Date.now(), fetchOpts);
      if (timer) { clearTimeout(timer); timer = null; }
      if (!res || !res.ok) return { ok: false };
      var remote = await res.json();
      var remoteBuild = Number(remote && remote.build) || 0;
      if (remoteBuild > APP_BUILD) {
        var ver = String((remote && remote.version) || '2.2.0');
        var notes = String((remote && remote.notes) || 'A new version of Ibadah Quest is available.');
        var url = _validateApkUrl(remote && remote.apkUrl);
        var msg = notes + '\n\nVersion ' + ver + ' (Build ' + remoteBuild + ') is ready to download.';
        if (typeof window !== 'undefined' && typeof window.iqConfirmDialog === 'function') {
          window.iqConfirmDialog('Update Available', msg, 'Download Update', function() {
            try { window.open(url, '_system'); } catch (e) { window.location.href = url; }
          });
        } else if (typeof window !== 'undefined' && typeof window.iqAlertDialog === 'function') {
          window.iqAlertDialog('Update Available (v' + ver + ')', msg + '\n\n' + url);
        }
        return { ok: true, updateAvailable: true, version: ver, build: remoteBuild, apkUrl: url };
      }
      if (manual && typeof window !== 'undefined' && typeof window.toast === 'function') {
        var ico = typeof window.iqIcon === 'function' ? window.iqIcon('check') : '';
        window.toast(ico || '✓', 'You are on the latest version (Build ' + APP_BUILD + ')', false, 2400);
      }
      return { ok: true, updateAvailable: false, build: APP_BUILD };
    } catch (e) {
      if (timer) { clearTimeout(timer); timer = null; }
      if (manual && typeof window !== 'undefined' && typeof window.toast === 'function') {
        window.toast('ℹ️', 'Could not check for updates right now.', false, 2200);
      }
      return { ok: false };
    }
  }

  function initNativeChrome() {
    if (!isCapacitorNative()) return;
    if (!_nativeChromeInitialized) {
      _nativeChromeInitialized = true;
      var statusBar = _getPlugin('StatusBar');
      if (statusBar) {
        try {
          if (typeof statusBar.setBackgroundColor === 'function') {
            statusBar.setBackgroundColor({ color: '#054944' }).catch(function() {});
          }
          if (typeof statusBar.setStyle === 'function') {
            statusBar.setStyle({ style: 'DARK' }).catch(function() {});
          }
        } catch (e) {}
      }

      var splash = _getPlugin('SplashScreen');
      if (splash && typeof splash.hide === 'function') {
        try { splash.hide().catch(function() {}); } catch (e) {}
      }

      if (typeof setTimeout === 'function') {
        setTimeout(function() { checkForAppUpdate({ manual: false }); }, 2500);
      }
    }

    if (!_backListenerBound) {
      var appPlugin = _getPlugin('App');
      if (appPlugin && typeof appPlugin.addListener === 'function') {
        _backListenerBound = true;
        try {
          appPlugin.addListener('backButton', function() {
            _handleBackPress(appPlugin);
          });
        } catch (e) {}
        try {
          appPlugin.addListener('appUrlOpen', function(event) {
            var incoming = event && event.url;
            if (!incoming || typeof URL === 'undefined') return;
            try {
              var parsed = new URL(incoming);
              var code = parsed.searchParams.get('code');
              if (code && typeof window !== 'undefined' && window.CloudAuth && typeof window.CloudAuth.ensureClient === 'function') {
                var client = window.CloudAuth.ensureClient();
                if (client && client.auth && typeof client.auth.exchangeCodeForSession === 'function') {
                  client.auth.exchangeCodeForSession(code).then(function() {
                    if (window.CloudSync && typeof window.CloudSync.pullState === 'function' && window.S) {
                      return window.CloudSync.pullState(window.S);
                    }
                  }).catch(function(err) {
                    if (typeof console !== 'undefined' && console.warn) {
                      console.warn('[NativeBridge] Deep-link code exchange failed:', err && err.message ? err.message : err);
                    }
                  });
                }
              }
            } catch (err) {}
          });
        } catch (e) {}
      }
    }
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('deviceready', initNativeChrome);
  }

  window.NativeBridge = {
    APP_BUILD: APP_BUILD,
    isCapacitorNative: isCapacitorNative,
    initNativeChrome: initNativeChrome,
    checkForAppUpdate: checkForAppUpdate,
    haptic: haptic,
    requestNotificationPermissions: requestNotificationPermissions,
    scheduleNativeBatch: scheduleNativeBatch,
    sendTestNotification: sendTestNotification
  };
})();
