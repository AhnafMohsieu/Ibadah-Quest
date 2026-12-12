/* features/device-gate.js — Mobile-only access gate with Admin preview on laptop/PC */
(function() {
  'use strict';

  var ADMIN_EMAILS = ['agyopencode@gmail.com'];
  var CACHED_USER_KEY = 'iq_cloud_user';
  var GATE_ID = 'iqDeviceGate';
  var LOCK_CLASS = 'iq-device-locked';

  function isNativeApp() {
    try {
      return !!(typeof window !== 'undefined' &&
        window.Capacitor &&
        typeof window.Capacitor.isNativePlatform === 'function' &&
        window.Capacitor.isNativePlatform());
    } catch (e) {
      return false;
    }
  }

  function isLocalPreview() {
    try {
      if (typeof window === 'undefined' || !window.location) return false;
      var host = String(window.location.hostname || '').toLowerCase();
      var proto = String(window.location.protocol || '').toLowerCase();
      return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || proto === 'file:';
    } catch (e) {
      return false;
    }
  }

  function isMobileDevice() {
    if (isNativeApp()) return true;
    try {
      var nav = typeof navigator !== 'undefined' ? navigator : {};
      var ua = String(nav.userAgent || '');
      var mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
      var iPadOs = nav.platform === 'MacIntel' && Number(nav.maxTouchPoints || 0) > 1;
      if (mobileUa || iPadOs) return true;

      var coarse = false;
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        coarse = window.matchMedia('(pointer: coarse)').matches;
      }
      var width = typeof window !== 'undefined' ? Number(window.innerWidth || 0) : 0;
      if (coarse && width > 0 && width <= 900) return true;
    } catch (e) {}
    return false;
  }

  function _readCachedUser() {
    try {
      if (typeof window !== 'undefined' && window.CloudSync && typeof window.CloudSync.getCachedUser === 'function') {
        var u = window.CloudSync.getCachedUser();
        if (u && u.email) return u;
      }
    } catch (e) {}
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(CACHED_USER_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.email) return parsed;
        }
      }
    } catch (e) {}
    return null;
  }

  function isAdminUser(user) {
    if (!user) return false;
    var email = String(user.email || '').trim().toLowerCase();
    if (email && ADMIN_EMAILS.indexOf(email) !== -1) return true;
    var role = user.app_metadata && user.app_metadata.role;
    if (role === 'admin') return true;
    return false;
  }

  function _setLocked(locked) {
    try {
      if (typeof document === 'undefined' || !document.documentElement) return;
      if (locked) {
        document.documentElement.classList.add(LOCK_CLASS);
      } else {
        document.documentElement.classList.remove(LOCK_CLASS);
      }
    } catch (e) {}
  }

  function _removeGate() {
    try {
      if (typeof document === 'undefined') return;
      var el = document.getElementById(GATE_ID);
      if (el) el.style.display = 'none';
    } catch (e) {}
  }

  function _renderGate() {
    if (typeof document === 'undefined' || !document.body) return;
    var el = document.getElementById(GATE_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = GATE_ID;
      el.className = 'iq-device-gate';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-labelledby', 'iqDeviceGateTitle');
      document.body.appendChild(el);
    }
    el.style.display = 'flex';
    el.innerHTML =
      '<div class="iq-device-gate-card">' +
        '<div class="iq-device-gate-badge" aria-hidden="true">&#128241;</div>' +
        '<h1 id="iqDeviceGateTitle" class="iq-device-gate-title">Mobile Device Required</h1>' +
        '<p class="iq-device-gate-desc">Ibadah Quest is currently available on mobile devices only. Please open this app on your phone to continue.</p>' +
        '<div class="iq-device-gate-divider"><span>Admin Preview (Laptop / PC)</span></div>' +
        '<form id="iqAdminGateForm" class="iq-device-gate-form">' +
          '<input id="iqAdminGateEmail" class="iq-device-gate-input" type="email" autocomplete="email" placeholder="Admin email" required />' +
          '<input id="iqAdminGatePass" class="iq-device-gate-input" type="password" autocomplete="current-password" placeholder="Password" required />' +
          '<div id="iqAdminGateErr" class="iq-device-gate-err" role="alert" style="display:none;"></div>' +
          '<button id="iqAdminGateBtn" class="iq-device-gate-btn" type="submit">Unlock Mobile Preview</button>' +
        '</form>' +
      '</div>';

    var form = document.getElementById('iqAdminGateForm');
    if (form) {
      form.addEventListener('submit', function(e) {
        e.preventDefault();
        var emailEl = document.getElementById('iqAdminGateEmail');
        var passEl = document.getElementById('iqAdminGatePass');
        unlockWithAdminSignIn(emailEl ? emailEl.value : '', passEl ? passEl.value : '');
      });
    }
  }

  function _showGateError(msg) {
    try {
      var errEl = document.getElementById('iqAdminGateErr');
      if (!errEl) return;
      errEl.textContent = msg;
      errEl.style.display = msg ? 'block' : 'none';
    } catch (e) {}
  }

  function _dismissGateAuthOverlays() {
    try {
      if (window.Auth && typeof window.Auth.hide === 'function') window.Auth.hide();
      var authOv = typeof document !== 'undefined' ? document.getElementById('authOverlay') : null;
      if (authOv) authOv.style.display = 'none';
      var introOv = typeof document !== 'undefined' ? document.getElementById('introOverlay') : null;
      if (introOv) introOv.style.display = 'none';
    } catch (e) {}
  }

  async function unlockWithAdminSignIn(email, password) {
    var cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      _showGateError('Please enter admin email and password.');
      return { ok: false, error: 'Missing credentials' };
    }
    if (!isAdminUser({ email: cleanEmail })) {
      _showGateError('Access denied: only the project admin can preview on laptop/PC.');
      return { ok: false, error: 'Not admin' };
    }
    if (!window.CloudSync || typeof window.CloudSync.signIn !== 'function') {
      _showGateError('Cloud authentication is still loading. Please try again in a moment.');
      return { ok: false, error: 'CloudSync unavailable' };
    }

    var btn = typeof document !== 'undefined' ? document.getElementById('iqAdminGateBtn') : null;
    if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }
    _showGateError('');

    try {
      var res = await window.CloudSync.signIn(cleanEmail, password);
      if (!res || !res.ok) {
        _showGateError((res && res.error) || 'Invalid admin credentials.');
        return { ok: false, error: (res && res.error) || 'Sign-in failed' };
      }
      if (!isAdminUser(res.user)) {
        if (typeof window.CloudSync.signOut === 'function') {
          await window.CloudSync.signOut();
        }
        _showGateError('Access denied: admin privileges required.');
        return { ok: false, error: 'Not admin' };
      }
      _setLocked(false);
      _removeGate();
      _dismissGateAuthOverlays();
      if (typeof window.CloudSync.pullState === 'function' && typeof window.S !== 'undefined') {
        try {
          var pullRes = await window.CloudSync.pullState(window.S);
          if (pullRes && pullRes.ok && pullRes.state) {
            window.S = pullRes.state;
            if (typeof window.renderAll === 'function') window.renderAll();
          }
        } catch (e) {}
      }
      return { ok: true, user: res.user };
    } catch (e) {
      _showGateError((e && e.message) || 'Sign-in failed.');
      return { ok: false, error: (e && e.message) || 'Sign-in failed' };
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Unlock Mobile Preview'; }
    }
  }

  function checkAccess() {
    if (isLocalPreview()) {
      _setLocked(false);
      _removeGate();
      return { allowed: true, mode: 'local_preview' };
    }
    if (isMobileDevice()) {
      _setLocked(false);
      _removeGate();
      return { allowed: true, mode: 'mobile' };
    }
    var user = _readCachedUser();
    if (isAdminUser(user)) {
      _setLocked(false);
      _removeGate();
      return { allowed: true, mode: 'admin_desktop' };
    }
    _setLocked(true);
    _renderGate();
    return { allowed: false, mode: 'blocked_desktop' };
  }

  // Apply lock class immediately before first paint if non-mobile, non-local, and non-admin
  if (!isLocalPreview() && !isMobileDevice() && !isAdminUser(_readCachedUser())) {
    _setLocked(true);
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('DOMContentLoaded', function() {
      checkAccess();
    });
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('iq:cloud-status', function() {
      checkAccess();
    });
  }

  if (typeof window !== 'undefined') {
    window.DeviceGate = {
      isMobileDevice: isMobileDevice,
      isAdminUser: isAdminUser,
      checkAccess: checkAccess,
      unlockWithAdminSignIn: unlockWithAdminSignIn
    };
  }
})();
