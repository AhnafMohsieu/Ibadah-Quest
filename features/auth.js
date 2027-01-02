(function() {
  'use strict';

  // ═══════════════════════════════════════════════════════
  // AUTH & SECURITY MODULE (features/auth.js)
  // ═══════════════════════════════════════════════════════

  const SEC_PREFIX = 'iq_sec_';
  const SESSION_UNLOCKED_PREFIX = 'iq_unlocked_';
  const MAX_FAILED_ATTEMPTS = 5;
  const LOCKOUT_MS = 30000; // 30 seconds

  // Pure JavaScript SHA-256 implementation (works in any environment)
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var lengthProperty = 'length';
    var i, j;
    var result = '';
    var words = [];
    var asciiBitLength = ascii[lengthProperty] * 8;
    var hash = [];
    var k = [];
    var primeCounter = 0;
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, .5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1/3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii[lengthProperty] % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words[lengthProperty]] = ((asciiBitLength / maxWord) | 0);
    words[words[lengthProperty]] = (asciiBitLength | 0);
    for (j = 0; j < words[lengthProperty];) {
      var w = words.slice(j, j += 16);
      var oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
        var s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
        var ch = (hash[4] & hash[5]) ^ (~hash[4] & hash[6]);
        var maj = (hash[0] & hash[1]) ^ (hash[0] & hash[2]) ^ (hash[1] & hash[2]);
        var temp1 = hash[7] + (rightRotate(hash[4], 6) ^ rightRotate(hash[4], 11) ^ rightRotate(hash[4], 25)) + ch + k[i] + (w[i] = (i < 16) ? w[i] : (w[i - 16] + s0 + w[i - 7] + s1) | 0);
        var temp2 = (rightRotate(hash[0], 2) ^ rightRotate(hash[0], 13) ^ rightRotate(hash[0], 22)) + maj;
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  function generateSalt() {
    try {
      if (window.crypto && window.crypto.getRandomValues) {
        const arr = new Uint8Array(16);
        window.crypto.getRandomValues(arr);
        return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch(e) {}
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }

  function getCredentials(user) {
    try {
      const raw = localStorage.getItem(SEC_PREFIX + user);
      if (raw) return JSON.parse(raw);
    } catch(e) {}
    return { hasPin: false, salt: '', hash: '', failedAttempts: 0, lockoutUntil: 0 };
  }

  function saveCredentials(user, cred) {
    try {
      localStorage.setItem(SEC_PREFIX + user, JSON.stringify(cred));
    } catch(e) {}
  }

  function isSessionUnlocked(user) {
    try {
      return sessionStorage.getItem(SESSION_UNLOCKED_PREFIX + user) === '1';
    } catch(e) {
      return false;
    }
  }

  function setSessionUnlocked(user, unlocked) {
    try {
      if (unlocked) {
        sessionStorage.setItem(SESSION_UNLOCKED_PREFIX + user, '1');
      } else {
        sessionStorage.removeItem(SESSION_UNLOCKED_PREFIX + user);
      }
    } catch(e) {}
  }

  function isLocked(user) {
    const target = user || (typeof currentUser !== 'undefined' ? currentUser : 'default');
    const cred = getCredentials(target);
    if (!cred.hasPin) return false;
    return !isSessionUnlocked(target);
  }

  function getLockoutRemaining(user) {
    const cred = getCredentials(user);
    if (!cred.lockoutUntil) return 0;
    const remaining = Math.ceil((cred.lockoutUntil - Date.now()) / 1000);
    if (remaining <= 0) {
      cred.failedAttempts = 0;
      cred.lockoutUntil = 0;
      saveCredentials(user, cred);
      return 0;
    }
    return remaining;
  }

  function verifyPin(user, pin) {
    const cred = getCredentials(user);
    const lockout = getLockoutRemaining(user);
    if (lockout > 0) {
      return { success: false, lockout: true, remainingSec: lockout };
    }

    if (!cred.hasPin) {
      setSessionUnlocked(user, true);
      return { success: true };
    }

    const testHash = sha256(cred.salt + String(pin).trim());
    if (testHash === cred.hash) {
      cred.failedAttempts = 0;
      cred.lockoutUntil = 0;
      saveCredentials(user, cred);
      setSessionUnlocked(user, true);
      return { success: true };
    }

    cred.failedAttempts = (cred.failedAttempts || 0) + 1;
    if (cred.failedAttempts >= MAX_FAILED_ATTEMPTS) {
      cred.lockoutUntil = Date.now() + LOCKOUT_MS;
      saveCredentials(user, cred);
      return { success: false, lockout: true, remainingSec: Math.ceil(LOCKOUT_MS / 1000) };
    }

    saveCredentials(user, cred);
    const attemptsLeft = MAX_FAILED_ATTEMPTS - cred.failedAttempts;
    return { success: false, lockout: false, attemptsLeft: attemptsLeft };
  }

  function setPin(user, newPin, currentPin) {
    const cred = getCredentials(user);
    if (cred.hasPin) {
      const v = verifyPin(user, currentPin);
      if (!v.success) return { success: false, error: v.lockout ? 'Account locked due to failed attempts' : 'Current PIN incorrect' };
    }
    const clean = String(newPin).trim();
    if (clean.length < 4 || clean.length > 8) {
      return { success: false, error: 'PIN must be between 4 and 8 digits' };
    }
    const salt = generateSalt();
    const hash = sha256(salt + clean);
    cred.hasPin = true;
    cred.salt = salt;
    cred.hash = hash;
    cred.failedAttempts = 0;
    cred.lockoutUntil = 0;
    saveCredentials(user, cred);
    setSessionUnlocked(user, true);
    return { success: true };
  }

  function removePin(user, currentPin) {
    const cred = getCredentials(user);
    if (!cred.hasPin) return { success: true };
    const v = verifyPin(user, currentPin);
    if (!v.success) return { success: false, error: v.lockout ? 'Account locked' : 'Current PIN incorrect' };
    cred.hasPin = false;
    cred.salt = '';
    cred.hash = '';
    cred.failedAttempts = 0;
    cred.lockoutUntil = 0;
    saveCredentials(user, cred);
    setSessionUnlocked(user, true);
    return { success: true };
  }

  function lockUser(user) {
    const target = user || (typeof currentUser !== 'undefined' ? currentUser : 'default');
    setSessionUnlocked(target, false);
    showAuthOverlay('unlock');
  }

  // ═══════════════════════════════════════════════════════
  // UI OVERLAY RENDERING
  // ═══════════════════════════════════════════════════════

  let _lockoutTimer = null;

  function _syncOverlayScrollLock(isAuthOpen) {
    try {
      var root = typeof document !== 'undefined' && document.documentElement;
      if (!root || !root.classList) return;
      root.classList.remove('iq-boot-welcome');
      if (isAuthOpen) {
        root.classList.add('iq-overlay-open');
        return;
      }
      var introOv = document.getElementById('introOverlay');
      var introOpen = !!(introOv && introOv.classList && introOv.classList.contains('visible'));
      root.classList.toggle('iq-overlay-open', introOpen);
    } catch (e) {}
  }

  function closeAuthOverlay() {
    const el = document.getElementById('authOverlay');
    if (!el) return;
    if (_lockoutTimer) { clearInterval(_lockoutTimer); _lockoutTimer = null; }
    el.classList.remove('show');
    el.style.display = 'none';
    el.innerHTML = '';
    _syncOverlayScrollLock(false);
  }

  function showAuthOverlay(mode, opts) {
    const el = document.getElementById('authOverlay');
    if (!el) return;
    if (_lockoutTimer) { clearInterval(_lockoutTimer); _lockoutTimer = null; }

    const activeUser = (typeof currentUser !== 'undefined' ? currentUser : 'default');
    const targetUser = (opts && opts.user) || activeUser;
    const cred = getCredentials(targetUser);
    const lockoutSec = getLockoutRemaining(targetUser);

    el.style.display = 'flex';
    el.classList.add('show');
    _syncOverlayScrollLock(true);

    if (mode === 'login' || mode === 'initial') {
      renderLoginGatewayView(el, targetUser, cred, lockoutSec);
    } else if (mode === 'unlock') {
      renderUnlockView(el, targetUser, cred, lockoutSec);
    } else if (mode === 'security') {
      renderSecurityView(el, targetUser, cred);
    } else if (mode === 'avatar') {
      renderAvatarPickerView(el);
    }
  }

  
  function _at(s) {
    return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(s) : s;
  }
  function _an(v) {
    return (typeof window !== 'undefined' && typeof window.iqFormatNum === 'function') ? window.iqFormatNum(v) : String(v);
  }
  function _eyeSvg(visible) {
    if (visible) {
      return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  }

  function _isIntroVisible() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('iq_intro_seen') === '1') return false;
      if (typeof S !== 'undefined' && S && S.introSeen) return false;
      return true;
    } catch (e) { return false; }
  }

  function _getTurnstileSiteKey() {
    try {
      return (typeof window !== 'undefined' && typeof window.IQ_TURNSTILE_SITE_KEY === 'string')
        ? window.IQ_TURNSTILE_SITE_KEY.trim()
        : '';
    } catch (e) { return ''; }
  }

  function _turnstileContainerHtml() {
    const key = _getTurnstileSiteKey();
    if (!key) return '';
    const esc = (typeof window !== 'undefined' && typeof window.escapeHTML === 'function')
      ? window.escapeHTML
      : function(s) { return String(s == null ? '' : s).replace(/["'<>&]/g, ''); };
    return `<div id="cloudAuthTurnstile" class="cf-turnstile" data-sitekey="${esc(key)}" style="margin:6px 0;"></div>`;
  }

  function _getTurnstileToken() {
    try {
      const inp = typeof document !== 'undefined' ? document.querySelector('input[name="cf-turnstile-response"]') : null;
      if (inp && inp.value) return String(inp.value).trim();
      if (typeof window !== 'undefined' && window.turnstile && typeof window.turnstile.getResponse === 'function') {
        return String(window.turnstile.getResponse() || '').trim();
      }
    } catch (e) {}
    return '';
  }

  function _resetTurnstile() {
    try {
      if (typeof window !== 'undefined' && window.turnstile && typeof window.turnstile.reset === 'function') {
        window.turnstile.reset();
      }
    } catch (e) {}
  }

  let _cloudAuthMode = 'signin';

  function renderLoginGatewayView(container, user, cred, lockoutSec) {
    const ico = (typeof window !== 'undefined' && typeof window.iqIcon === 'function') ? window.iqIcon : null;
    const userAvatar = (typeof S !== 'undefined' && S && S.avatar) ? S.avatar : (ico ? ico('moon') : '');
    const isSignup = _cloudAuthMode === 'signup';
    const isForgot = _cloudAuthMode === 'forgot';
    const isReset = _cloudAuthMode === 'reset';
    const hasCloud = !!(typeof window !== 'undefined' && window.CloudSync);
    const esc = (typeof window !== 'undefined' && typeof window.escapeHTML === 'function')
      ? window.escapeHTML
      : function(s) { return String(s == null ? '' : s); };

    if (!hasCloud) {
      container.classList.remove('auth-overlay-stitch');
      const userLabel = user === 'default' ? _at('Account') : user;
      container.innerHTML = `<div class="auth-card" role="dialog" aria-modal="true"><h2 id="authLoginTitle" class="auth-title">${_at('Welcome to Ibadah Quest')}</h2><div class="auth-badge">${esc(userLabel)}</div></div>`;
      return;
    }

    if (isReset) {
      container.classList.remove('auth-overlay-stitch');
      container.innerHTML = `
        <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="authLoginTitle">
          <div class="auth-header">
            <div class="auth-bismillah" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>
            <div class="auth-icon-crescent" style="font-size:2.1rem;margin:4px auto 10px;display:flex;align-items:center;justify-content:center;width:64px;height:64px;border-radius:50%;background:var(--accent-bg);border:2px solid var(--accent);color:var(--accent-dark);">
              ${userAvatar}
            </div>
            <h2 id="authLoginTitle" class="auth-title">${_at('Set New Password')}</h2>
            <p class="auth-sub" style="margin:6px 0 12px;font-size:0.86rem;line-height:1.45;color:var(--text2);">
              ${_at('Enter a new password (at least 8 characters) for your account.')}
            </p>
          </div>
          <form onsubmit="event.preventDefault(); window.Auth.submitNewPassword();" class="auth-security-form" style="text-align:start;">
            <div class="auth-field" style="margin-bottom:12px;">
              <label for="cloudNewPassword" style="display:block;font-size:0.82rem;font-weight:600;margin-bottom:4px;color:var(--text);">${_at('New Password')}</label>
              <input type="password" id="cloudNewPassword" class="auth-text-input" placeholder="${_at('At least 8 characters')}" autocomplete="new-password" minlength="8" aria-describedby="cloudAuthError" required style="width:100%;" />
            </div>
            <div id="cloudAuthError" class="auth-error-msg" role="alert" aria-live="assertive" style="display:none;margin-bottom:10px;"></div>
            <div id="cloudAuthSuccess" class="auth-success-msg" role="status" aria-live="polite" style="display:none;margin-bottom:10px;"></div>
            <div class="auth-actions">
              <button type="submit" id="cloudAuthSubmitBtn" class="auth-btn auth-btn-primary" style="width:100%;">${_at('Update Password')}</button>
            </div>
          </form>
        </div>
      `;
      return;
    }

    container.classList.add('auth-overlay-stitch');
    const curLang = (typeof I18N !== 'undefined' && I18N.lang) || 'en';

    if (isForgot) {
      container.innerHTML = `
        <div class="auth-stitch-frame">
          <div class="auth-stitch-crest">
            <img src="assets/stitch/hero-courtyard.jpg" alt="" class="intro-crest-bg" aria-hidden="true" decoding="async">
            <div class="intro-crest-gradient" aria-hidden="true"></div>
            <div class="auth-stitch-crest-inner">
              <div class="auth-stitch-brand">
                <div class="auth-stitch-emblem"><img src="assets/stitch/emblem-lantern.jpg" alt="Ibadah Quest" width="64" height="64" decoding="async"></div>
                <h1 class="auth-stitch-title">${_at('Ibadah Quest')}</h1>
                <p class="auth-stitch-sub">${_at('Your Daily Spiritual Sanctuary')}</p>
                <p class="auth-stitch-bismillah" dir="rtl" lang="ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p>
              </div>
            </div>
          </div>
          <div class="auth-stitch-main">
            <section class="auth-stitch-card" role="dialog" aria-modal="true" aria-labelledby="authLoginTitle">
              <div class="auth-stitch-heading">
                <h2 id="authLoginTitle">${_at('Reset Password')}</h2>
                <p>${_at('Enter your email and we will send a Supabase password reset link.')}</p>
              </div>
              <form onsubmit="event.preventDefault(); window.Auth.submitPasswordReset();" class="auth-stitch-form">
                <div class="auth-stitch-field">
                  <label for="cloudAuthEmail">${_at('Email')}</label>
                  <input type="email" id="cloudAuthEmail" class="auth-stitch-input" placeholder="you@example.com" autocomplete="email" aria-describedby="cloudAuthError" required />
                </div>
                <div id="cloudAuthError" class="auth-error-msg" role="alert" aria-live="assertive" style="display:none;"></div>
                <div id="cloudAuthSuccess" class="auth-success-msg" role="status" aria-live="polite" style="display:none;"></div>
                ${_turnstileContainerHtml()}
                <button type="submit" id="cloudAuthSubmitBtn" class="auth-stitch-gold-btn">${_at('Send Reset Link')} &rarr;</button>
                <button type="button" class="auth-btn auth-btn-secondary" style="width:100%;" onclick="window.Auth.setCloudAuthTab('signin')">${_at('Back to Sign In')}</button>
              </form>
            </section>
          </div>
        </div>
      `;
      return;
    }

    let h = `
      <div class="auth-stitch-frame">
        <div class="auth-stitch-crest">
          <img src="assets/stitch/hero-courtyard.jpg" alt="" class="intro-crest-bg" aria-hidden="true" decoding="async">
          <div class="intro-crest-gradient" aria-hidden="true"></div>
          <div class="auth-stitch-crest-inner">
            <div class="auth-stitch-topbar" style="justify-content:flex-end;">
              <div role="group" aria-label="Language" class="intro-lang-pill">
                <button type="button" data-lang="en" aria-pressed="${curLang === 'en'}" class="intro-lang-btn${curLang === 'en' ? ' active' : ''}" onclick="window.Auth.setAuthLang('en')">EN</button>
                <button type="button" data-lang="bn" aria-pressed="${curLang === 'bn'}" class="intro-lang-btn${curLang === 'bn' ? ' active' : ''}" onclick="window.Auth.setAuthLang('bn')">বাংলা</button>
                <button type="button" data-lang="ar" aria-pressed="${curLang === 'ar'}" class="intro-lang-btn${curLang === 'ar' ? ' active' : ''}" onclick="window.Auth.setAuthLang('ar')">العربية</button>
              </div>
            </div>
            <div class="auth-stitch-brand">
              <div class="auth-stitch-emblem"><img src="assets/stitch/emblem-lantern.jpg" alt="Ibadah Quest" width="64" height="64" decoding="async"></div>
              <h1 class="auth-stitch-title">${_at('Ibadah Quest')}</h1>
              <p class="auth-stitch-sub">${_at('Your Daily Spiritual Sanctuary')}</p>
              <p class="auth-stitch-bismillah" dir="rtl" lang="ar">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</p>
            </div>
          </div>
        </div>

        <div class="auth-stitch-main">
          <section class="auth-stitch-card" role="dialog" aria-modal="true" aria-labelledby="authLoginTitle">
            <div class="auth-stitch-heading">
              <h2 id="authLoginTitle">${_at(isSignup ? 'Create your account' : 'Welcome to the Sanctuary')}</h2>
              <p>${_at(isSignup ? 'Save your prayers, Quran progress, and daily streaks across devices.' : 'Sync your prayers, Quran progress, and daily streaks across devices.')}</p>
            </div>

            <div class="auth-stitch-tabs" role="tablist" aria-label="Authentication mode">
              <button type="button" role="tab" aria-selected="${!isSignup}" class="auth-stitch-tab${!isSignup ? ' active' : ''}" onclick="window.Auth.setCloudAuthTab('signin')">${_at('Sign In')}</button>
              <button type="button" role="tab" aria-selected="${isSignup}" class="auth-stitch-tab${isSignup ? ' active' : ''}" onclick="window.Auth.setCloudAuthTab('signup')">${_at('Create Account')}</button>
            </div>

            <form onsubmit="event.preventDefault(); window.Auth.submitCloudAuth('${isSignup ? 'signup' : 'signin'}');" class="auth-stitch-form">
              ${isSignup ? `
              <div class="auth-stitch-field">
                <label for="cloudAuthName">${_at('Full Name')}</label>
                <input type="text" id="cloudAuthName" class="auth-stitch-input" placeholder="${_at('Your name')}" autocomplete="name" />
              </div>` : ''}

              <div class="auth-stitch-field">
                <label for="cloudAuthEmail">${_at('Email')}</label>
                <input type="email" id="cloudAuthEmail" class="auth-stitch-input" placeholder="you@example.com" autocomplete="email" aria-describedby="cloudAuthError" required />
              </div>

              <div class="auth-stitch-field">
                <div class="auth-stitch-pw-row">
                  <label for="cloudAuthPassword">${_at('Password')}</label>
                  ${!isSignup ? `<button type="button" class="auth-stitch-forgot" onclick="window.Auth.setCloudAuthTab('forgot')">${_at('Forgot password?')}</button>` : ''}
                </div>
                <div class="auth-stitch-pw-wrap">
                  <input type="password" id="cloudAuthPassword" class="auth-stitch-input" placeholder="${_at(isSignup ? 'At least 8 characters' : 'Your password')}" autocomplete="${isSignup ? 'new-password' : 'current-password'}" minlength="8" aria-describedby="cloudAuthError" required />
                  <button type="button" id="cloudAuthTogglePw" class="auth-stitch-eye" aria-label="Show password" onclick="window.Auth.toggleCloudPassword()">${_eyeSvg(false)}</button>
                </div>
              </div>

              ${isSignup ? `
              <div class="auth-stitch-field">
                <label for="cloudAuthConfirm">${_at('Confirm Password')}</label>
                <input type="password" id="cloudAuthConfirm" class="auth-stitch-input" placeholder="${_at('Re-enter password')}" autocomplete="new-password" minlength="8" aria-describedby="cloudAuthError" required />
              </div>` : ''}

              <label class="auth-stitch-remember">
                <input type="checkbox" id="cloudAuthRemember" checked />
                <span>${_at('Keep me signed in on this device')}</span>
              </label>

              ${_turnstileContainerHtml()}
              <div id="cloudAuthError" class="auth-error-msg" role="alert" aria-live="assertive" style="display:none;"></div>
              <div id="cloudAuthSuccess" class="auth-success-msg" role="status" aria-live="polite" style="display:none;"></div>

              <button type="submit" id="cloudAuthSubmitBtn" class="auth-stitch-gold-btn">
                <span>${_at(isSignup ? 'Create Account & Begin' : 'Sign In & Begin Quest')}</span>
                <span aria-hidden="true">&rarr;</span>
              </button>
            </form>

            <div class="auth-stitch-oauth">
              <div class="auth-stitch-divider">
                <span></span>
                <small>${_at('or')}</small>
                <span></span>
              </div>
              <button type="button" id="cloudAuthGoogleBtn" class="auth-stitch-google-btn" onclick="window.Auth.submitGoogleAuth()">
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"></path>
                  <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.17 7.21 24 12 24Z"></path>
                  <path fill="#FBBC05" d="M5.03 14.02A7.19 7.19 0 0 1 4.65 12c0-.7.12-1.38.38-2.02V6.84H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.16l4-3.14Z"></path>
                  <path fill="#EA4335" d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.83 1.03 6.84l4 3.14C6.01 6.94 8.76 4.75 12 4.75Z"></path>
                </svg>
                <span>${_at('Continue with Google')}</span>
              </button>
              <button type="button" id="cloudAuthGuestBtn" class="auth-btn auth-btn-secondary" style="width:100%;" onclick="window.Auth.continueAsGuest()">
                ${_at('Continue Offline as Guest')}
              </button>
            </div>

            <div class="auth-stitch-footer">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:0 0 auto;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              <span>${_at('Encrypted cloud backup powered by Supabase.')}</span>
            </div>
          </section>
        </div>
      </div>
    `;

    container.innerHTML = h;
    const emailEl = document.getElementById('cloudAuthEmail');
    if (emailEl && typeof emailEl.focus === 'function') {
      setTimeout(function() { try { emailEl.focus(); } catch (e) {} }, 40);
    }
  }

  function renderUnlockView(container, user, cred, lockoutSec) {
    const userLabel = user === 'default' ? _at('Account') : user;
    const ico = (typeof window !== 'undefined' && typeof window.iqIcon === 'function') ? window.iqIcon : null;
    const userAvatar = (typeof S !== 'undefined' && S && S.avatar) ? S.avatar : (ico ? ico('moon') : '');
    const userLv = (typeof S !== 'undefined' && S && S.lv) ? S.lv : 1;

    let h = `
      <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="authTitle">
        <div class="auth-header">
          <div class="auth-bismillah" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>
          <div class="auth-avatar-ring" style="font-size:2.1rem;margin:6px auto 10px;display:flex;align-items:center;justify-content:center;width:60px;height:60px;border-radius:50%;background:var(--accent-bg);border:2px solid var(--accent);color:var(--accent-dark);">${userAvatar}</div>
          <h2 id="authTitle" class="auth-title">${window.escapeHTML(userLabel)}</h2>
          <div class="auth-badge iq-tabular">${_at('Level')} ${_an(userLv)} &middot; ${ico ? ico('lock') + ' ' : ''}${_at('Protected')}</div>
        </div>

        <div id="authLockoutNotice" class="auth-lockout" style="${lockoutSec > 0 ? 'display:block;' : 'display:none;'}">
          ${_at('Too many failed attempts. Locked for')} <span id="authCountdown" class="iq-tabular">${_an(lockoutSec)}</span>s
        </div>

        <div class="auth-pin-wrap">
          <div class="auth-pin-display">
            <input type="password" id="authPinInput" class="auth-pin-input" maxlength="8" placeholder="••••" autocomplete="off" ${lockoutSec > 0 ? 'disabled' : ''} autofocus />
            <button type="button" class="auth-eye-btn" id="authToggleEye" aria-label="Toggle PIN visibility" onclick="window.Auth.togglePinVisibility()">
              ${_eyeSvg(false)}
            </button>
          </div>
          <div id="authErrorMsg" class="auth-error-msg" style="display:none;"></div>
        </div>

        <div class="auth-keypad">
          ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" class="auth-key iq-tabular" onclick="window.Auth.keypadInput('${n}')">${_an(n)}</button>`).join('')}
          <button type="button" class="auth-key auth-key-action" onclick="window.Auth.keypadClear()">C</button>
          <button type="button" class="auth-key iq-tabular" onclick="window.Auth.keypadInput('0')">${_an(0)}</button>
          <button type="button" class="auth-key auth-key-action" aria-label="Backspace" onclick="window.Auth.keypadBackspace()">&#9003;</button>
        </div>

        <div class="auth-actions">
          <button type="button" class="auth-btn auth-btn-primary" id="authUnlockBtn" onclick="window.Auth.submitUnlock('${window.escapeHTML(user)}')" ${lockoutSec > 0 ? 'disabled' : ''}>
            ${_at('Unlock App')}
          </button>
          <button type="button" class="auth-btn auth-btn-secondary" onclick="window.App && window.App.logout ? window.App.logout() : window.Auth.show('login')">
            ${_at('Sign Out')}
          </button>
        </div>
      </div>
    `;

    container.innerHTML = h;

    const input = document.getElementById('authPinInput');
    if (input) {
      input.focus();
      input.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          window.Auth.submitUnlock(user);
        }
      });
    }

    if (lockoutSec > 0) {
      startLockoutCountdown(user, lockoutSec);
    }
  }

  function startLockoutCountdown(user, sec) {
    let rem = sec;
    const cd = document.getElementById('authCountdown');
    const notice = document.getElementById('authLockoutNotice');
    const inp = document.getElementById('authPinInput');
    const btn = document.getElementById('authUnlockBtn');

    if (_lockoutTimer) clearInterval(_lockoutTimer);
    _lockoutTimer = setInterval(() => {
      rem--;
      if (cd) cd.textContent = rem;
      if (rem <= 0) {
        clearInterval(_lockoutTimer);
        _lockoutTimer = null;
        if (notice) notice.style.display = 'none';
        if (inp) { inp.disabled = false; inp.focus(); }
        if (btn) btn.disabled = false;
      }
    }, 1000);
  }

  function renderSecurityView(container, user, cred) {
    const userLabel = user === 'default' ? _at('Account') : user;
    const ico = (typeof window !== 'undefined' && typeof window.iqIcon === 'function') ? window.iqIcon : null;
    let h = `
      <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="secTitle">
        <div class="auth-header">
          <div class="auth-icon-crescent" style="margin:0 auto 8px;display:flex;align-items:center;justify-content:center;width:52px;height:52px;border-radius:50%;background:var(--accent-bg);border:1px solid var(--accent-border);color:var(--accent-dark);">${ico ? ico('shield') : '🛡️'}</div>
          <h2 id="secTitle" class="auth-title">${_at('Security & PIN')}</h2>
          <div class="auth-badge">${window.escapeHTML(userLabel)} &middot; ${cred.hasPin ? _at('Screen Lock PIN Enabled') : _at('No PIN Set')}</div>
          <p class="auth-sub" style="margin:6px 0 0;font-size:0.78rem;line-height:1.4;color:var(--text2);">${_at('Casual on-device privacy lock only (not cryptographic encryption).')}</p>
        </div>

        <div id="secErrorMsg" class="auth-error-msg" style="display:none;"></div>
        <div id="secSuccessMsg" class="auth-success-msg" style="display:none;"></div>

        <form onsubmit="event.preventDefault(); window.Auth.submitSecurityForm('${window.escapeHTML(user)}');" class="auth-form">
          ${cred.hasPin ? `
            <div class="auth-field">
              <label for="secCurrentPin" class="auth-label">${_at('Current PIN')}</label>
              <input type="password" id="secCurrentPin" class="auth-text-input" maxlength="8" placeholder="${_at('Enter current PIN')}" required />
            </div>
          ` : ''}

          <div class="auth-field">
            <label for="secNewPin" class="auth-label">${_at(cred.hasPin ? 'New PIN (4-8 digits)' : 'Set PIN (4-8 digits)')}</label>
            <input type="password" id="secNewPin" class="auth-text-input" maxlength="8" placeholder="${_at('4 to 8 digits')}" required />
          </div>

          <div class="auth-field">
            <label for="secConfirmPin" class="auth-label">${_at('Confirm PIN')}</label>
            <input type="password" id="secConfirmPin" class="auth-text-input" maxlength="8" placeholder="${_at('Re-enter PIN')}" required />
          </div>

          <div class="auth-actions" style="margin-top:16px;">
            <button type="submit" class="auth-btn auth-btn-primary">
              ${_at(cred.hasPin ? 'Update PIN' : 'Enable Screen Lock PIN')}
            </button>
            ${cred.hasPin ? `
              <button type="button" class="auth-btn auth-btn-danger" onclick="window.Auth.promptRemovePin('${window.escapeHTML(user)}')">
                ${_at('Remove PIN')}
              </button>
            ` : ''}
            <button type="button" class="auth-btn auth-btn-secondary" onclick="window.Auth.close()">
              ${_at('Close')}
            </button>
          </div>
        </form>
      </div>
    `;

    container.innerHTML = h;
  }

  function renderAvatarPickerView(container) {
    const AVATARS = [
      '🌙', '🕌', '📖', '🤲', '⭐', '🕊️', '🌿', '💎',
      '🛡️', '🌴', '💧', '☀️', '🌸', '✨', '🏆', '🧭',
      '🕯️', '📿', '🕋', '🌅', '🌌', '🌾', '🕊', '👑'
    ];
    const currentAvatar = (typeof S !== 'undefined' && S && S.avatar) ? S.avatar : '';
    const ico = (typeof window !== 'undefined' && typeof window.iqIcon === 'function') ? window.iqIcon : null;

    let h = `
      <div class="auth-card" role="dialog" aria-modal="true" aria-labelledby="avatarTitle">
        <div class="auth-header">
          <div class="auth-icon-crescent">${ico ? ico('palette') : '🎨'}</div>
          <h2 id="avatarTitle" class="auth-title">Choose Your Avatar</h2>
          <p class="auth-sub">Select an icon that represents your spiritual journey</p>
        </div>

        <div class="auth-avatar-grid">
          ${AVATARS.map(av => `
            <button type="button" class="auth-avatar-choice ${av === currentAvatar ? 'selected' : ''}" onclick="window.Auth.chooseAvatar('${av}')">
              ${av}
            </button>
          `).join('')}
        </div>

        <div class="auth-actions" style="margin-top:16px;">
          <button type="button" class="auth-btn auth-btn-secondary" onclick="window.Auth.chooseAvatar('')">
            Clear Avatar
          </button>
          <button type="button" class="auth-btn auth-btn-primary" onclick="window.Auth.close()">
            Done
          </button>
        </div>
      </div>
    `;

    container.innerHTML = h;
  }

  // ═══════════════════════════════════════════════════════
  // ACTION HANDLERS & PUBLIC API
  // ═══════════════════════════════════════════════════════

  window.Auth = {
    sha256,
    isLocked,
    verifyPin,
    setPin,
    removePin,
    lockUser,
    show: showAuthOverlay,
    close: closeAuthOverlay,

    checkStartupAuth: function() {
      if (_isIntroVisible()) return true;
      var isGuest = false;
      try { isGuest = typeof localStorage !== 'undefined' && localStorage.getItem('iq_guest_mode') === '1'; } catch (e) {}
      if (!isGuest && typeof window !== 'undefined' && window.CloudSync && !window.CloudSync.getCachedUser()) {
        if (typeof window.iqShowWelcomeOverlay === 'function') {
          window.iqShowWelcomeOverlay();
        } else {
          showAuthOverlay('login');
        }
        return false;
      }
      const activeUser = typeof currentUser !== 'undefined' ? currentUser : 'default';
      if (isLocked(activeUser)) {
        showAuthOverlay('unlock');
        return false;
      }
      return true;
    },

    continueAsGuest: function() {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem('iq_guest_mode', '1');
      } catch (e) {}
      window.Auth.enterApp(typeof currentUser !== 'undefined' ? currentUser : 'default');
    },

    setAuthLang: function(lang) {
      if (typeof window.iqSetIntroLang === 'function') window.iqSetIntroLang(lang);
      else if (typeof window.iqSetLang === 'function') window.iqSetLang(lang);
      showAuthOverlay('login');
    },

    toggleCloudPassword: function() {
      const inp = document.getElementById('cloudAuthPassword');
      const btn = document.getElementById('cloudAuthTogglePw');
      if (!inp) return;
      const isHidden = inp.type === 'password';
      inp.type = isHidden ? 'text' : 'password';
      if (btn) {
        btn.innerHTML = _eyeSvg(isHidden);
        btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
      }
    },

    setCloudAuthTab: function(mode) {
      if (mode === 'signup' || mode === 'forgot' || mode === 'reset') _cloudAuthMode = mode;
      else _cloudAuthMode = 'signin';
      showAuthOverlay('login');
    },

    submitPasswordReset: async function() {
      if (typeof window === 'undefined' || !window.CloudSync || typeof window.CloudSync.resetPassword !== 'function') return;
      const emailEl = document.getElementById('cloudAuthEmail');
      const errEl = document.getElementById('cloudAuthError');
      const okEl = document.getElementById('cloudAuthSuccess');
      const btnEl = document.getElementById('cloudAuthSubmitBtn');
      if (!emailEl) return;
      if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
      if (okEl) { okEl.style.display = 'none'; okEl.textContent = ''; }
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = _at('Sending…'); }
      const captchaToken = _getTurnstileToken();
      if (_getTurnstileSiteKey() && !captchaToken) {
        if (errEl) { errEl.textContent = _at('Please complete the human verification challenge and try again.'); errEl.style.display = 'block'; }
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = _at('Send Reset Link'); }
        return;
      }
      const res = await window.CloudSync.resetPassword(emailEl.value.trim(), captchaToken || undefined);
      if (btnEl) { btnEl.disabled = false; btnEl.textContent = _at('Send Reset Link'); }
      if (!res || !res.ok) {
        _resetTurnstile();
        if (errEl) { errEl.textContent = (res && res.error) || _at('Could not send reset email.'); errEl.style.display = 'block'; }
        return;
      }
      if (okEl) { okEl.textContent = res.message || _at('Reset link sent! Check your email.'); okEl.style.display = 'block'; }
    },

    submitNewPassword: async function() {
      if (typeof window === 'undefined' || !window.CloudSync || typeof window.CloudSync.updatePassword !== 'function') return;
      const passEl = document.getElementById('cloudNewPassword');
      const errEl = document.getElementById('cloudAuthError');
      const okEl = document.getElementById('cloudAuthSuccess');
      const btnEl = document.getElementById('cloudAuthSubmitBtn');
      if (!passEl) return;
      if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
      if (okEl) { okEl.style.display = 'none'; okEl.textContent = ''; }
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = _at('Updating…'); }
      const res = await window.CloudSync.updatePassword(passEl.value);
      if (btnEl) { btnEl.disabled = false; btnEl.textContent = _at('Update Password'); }
      if (!res || !res.ok) {
        if (errEl) { errEl.textContent = (res && res.error) || _at('Could not update password.'); errEl.style.display = 'block'; }
        return;
      }
      _cloudAuthMode = 'signin';
      window.Auth.enterApp(typeof currentUser !== 'undefined' ? currentUser : 'default');
    },

    submitGoogleAuth: async function() {
      const errEl = document.getElementById('cloudAuthError');
      const gBtn = document.getElementById('cloudAuthGoogleBtn');
      if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
      if (!window.CloudSync || typeof window.CloudSync.signInWithGoogle !== 'function') {
        if (errEl) { errEl.textContent = _at('Google sign-in is unavailable offline.'); errEl.style.display = 'block'; }
        return;
      }
      if (gBtn) gBtn.disabled = true;
      const res = await window.CloudSync.signInWithGoogle();
      if (gBtn) gBtn.disabled = false;
      if (!res || !res.ok) {
        if (errEl) { errEl.textContent = (res && res.error) || _at('Google sign-in failed.'); errEl.style.display = 'block'; }
      }
    },

    submitCloudAuth: async function(mode) {
      if (typeof window === 'undefined' || !window.CloudSync) return;
      const emailEl = document.getElementById('cloudAuthEmail');
      const passEl = document.getElementById('cloudAuthPassword');
      const nameEl = document.getElementById('cloudAuthName');
      const confirmEl = document.getElementById('cloudAuthConfirm');
      const errEl = document.getElementById('cloudAuthError');
      const okEl = document.getElementById('cloudAuthSuccess');
      const btnEl = document.getElementById('cloudAuthSubmitBtn');
      if (!emailEl || !passEl) return;
      const email = emailEl.value.trim();
      const password = passEl.value;
      if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
      if (okEl) { okEl.style.display = 'none'; okEl.textContent = ''; }
      if (mode === 'signup' && confirmEl && confirmEl.value !== password) {
        if (errEl) { errEl.textContent = _at('Passwords do not match. Please check and try again.'); errEl.style.display = 'block'; }
        confirmEl.focus();
        return;
      }
      if (mode === 'signup' && nameEl && nameEl.value.trim() && typeof window.S !== 'undefined' && window.S) {
        window.S.name = nameEl.value.trim();
        if (typeof window.saveState === 'function') window.saveState();
      }
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = _at(mode === 'signup' ? 'Creating account…' : 'Signing in…'); }
      const remEl = document.getElementById('cloudAuthRemember');
      if (typeof window.CloudSync.setPersistSession === 'function') {
        window.CloudSync.setPersistSession(remEl ? !!remEl.checked : true);
      }
      const captchaToken = _getTurnstileToken();
      if (_getTurnstileSiteKey() && !captchaToken) {
        if (errEl) { errEl.textContent = _at('Please complete the human verification challenge and try again.'); errEl.style.display = 'block'; }
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = _at(mode === 'signup' ? 'Create Account & Start' : 'Sign In & Sync'); }
        return;
      }

      const res = mode === 'signup'
        ? await window.CloudSync.signUp(email, password, captchaToken || undefined)
        : await window.CloudSync.signIn(email, password, captchaToken || undefined);

      if (!res || !res.ok) {
        _resetTurnstile();
        if (errEl) { errEl.textContent = (res && res.error) || _at('Authentication failed.'); errEl.style.display = 'block'; }
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = _at(mode === 'signup' ? 'Create Account & Start' : 'Sign In & Sync'); }
        return;
      }

      if (res.needsConfirmation) {
        const confirmMsg = res.message || _at('Account created! Please confirm your email, then sign in.');
        if (window.Auth && typeof window.Auth.setCloudAuthTab === 'function') {
          window.Auth.setCloudAuthTab('signin');
        } else {
          _cloudAuthMode = 'signin';
        }
        const nextEmailEl = document.getElementById('cloudAuthEmail');
        if (nextEmailEl) nextEmailEl.value = email;
        const nextOkEl = document.getElementById('cloudAuthSuccess');
        if (nextOkEl) { nextOkEl.textContent = confirmMsg; nextOkEl.style.display = 'block'; }
        return;
      }

      // Authenticated: pull authoritative cloud state (or seed initial state)
      try { if (typeof localStorage !== 'undefined') localStorage.removeItem('iq_guest_mode'); } catch (e) {}
      if (typeof window.S !== 'undefined' && window.S) {
        const pullFn = window.CloudSync.pullState || window.CloudSync.pullAndMerge;
        const syncRes = await pullFn(window.S);
        if (syncRes && syncRes.crossUserBlocked && typeof window.freshState === 'function') {
          window.S = window.freshState();
          if (typeof window.saveState === 'function') window.saveState();
        } else if (syncRes && syncRes.state) {
          window.S = syncRes.state;
          if (!syncRes.remote && typeof window.saveState === 'function') window.saveState();
        }
        if (typeof window.iqApplyTheme === 'function') window.iqApplyTheme();
        if (typeof window.iqSyncLangDir === 'function') window.iqSyncLangDir();
      }
      window.Auth.enterApp(typeof currentUser !== 'undefined' ? currentUser : 'default');
    },

    enterApp: function(user) {
      const target = user || (typeof currentUser !== 'undefined' ? currentUser : 'default');
      try {
        sessionStorage.setItem('iq_session_authenticated', '1');
        sessionStorage.setItem(SESSION_UNLOCKED_PREFIX + target, '1');
        localStorage.setItem('iq_intro_seen', '1');
        if (typeof S !== 'undefined' && S) S.introSeen = true;
      } catch(e) {}
      closeAuthOverlay();
      if (typeof window.isOnboardingComplete === 'function' && !window.isOnboardingComplete() && typeof window.iqOpenIntroSetup === 'function') {
        window.iqOpenIntroSetup();
        return;
      }
      var introOv = document.getElementById('introOverlay');
      if (introOv) {
        introOv.classList.remove('visible');
        introOv.style.display = 'none';
      }
      _syncOverlayScrollLock(false);
      if (typeof window.toast === 'function') {
        const ico = typeof window.iqIcon === 'function' ? window.iqIcon('sparkles') : '';
        window.toast(ico || '✨', 'Welcome to Ibadah Quest!');
      }
      if (typeof window.renderAll === 'function') window.renderAll();
    },

    togglePinVisibility: function() {
      const inp = document.getElementById('authPinInput');
      const btn = document.getElementById('authToggleEye');
      if (!inp) return;
      if (inp.type === 'password') {
        inp.type = 'text';
        if (btn) btn.innerHTML = _eyeSvg(true);
      } else {
        inp.type = 'password';
        if (btn) btn.innerHTML = _eyeSvg(false);
      }
    },

    keypadInput: function(num) {
      const inp = document.getElementById('authPinInput');
      if (!inp || inp.disabled) return;
      if (inp.value.length < 8) {
        inp.value += num;
      }
    },

    keypadClear: function() {
      const inp = document.getElementById('authPinInput');
      if (!inp || inp.disabled) return;
      inp.value = '';
    },

    keypadBackspace: function() {
      const inp = document.getElementById('authPinInput');
      if (!inp || inp.disabled) return;
      inp.value = inp.value.slice(0, -1);
    },

    submitUnlock: function(user) {
      const inp = document.getElementById('authPinInput');
      const errMsg = document.getElementById('authErrorMsg');
      if (!inp) return;
      const pin = inp.value;
      const res = verifyPin(user, pin);

      if (res.success) {
        closeAuthOverlay();
        if (typeof window.toast === 'function') {
          const ico = typeof window.iqIcon === 'function' ? window.iqIcon('key') : '';
          window.toast(ico || '🔓', 'Welcome back' + (user === 'default' ? '!' : ', ' + user + '!'));
        }
        if (typeof window.renderAll === 'function') window.renderAll();
      } else {
        inp.value = '';
        if (res.lockout) {
          showAuthOverlay('unlock', { user });
        } else {
          if (errMsg) {
            errMsg.textContent = `Incorrect PIN. ${res.attemptsLeft} attempts remaining.`;
            errMsg.style.display = 'block';
          }
        }
      }
    },

    submitSecurityForm: function(user) {
      const curInp = document.getElementById('secCurrentPin');
      const newInp = document.getElementById('secNewPin');
      const confInp = document.getElementById('secConfirmPin');
      const errMsg = document.getElementById('secErrorMsg');
      const succMsg = document.getElementById('secSuccessMsg');

      if (!newInp || !confInp) return;
      const curPin = curInp ? curInp.value : '';
      const newPin = newInp.value;
      const confPin = confInp.value;

      if (errMsg) errMsg.style.display = 'none';
      if (succMsg) succMsg.style.display = 'none';

      if (newPin !== confPin) {
        if (errMsg) {
          errMsg.textContent = 'New PIN and Confirmation do not match.';
          errMsg.style.display = 'block';
        }
        return;
      }

      const res = setPin(user, newPin, curPin);
      if (res.success) {
        if (succMsg) {
          succMsg.textContent = 'PIN updated successfully!';
          succMsg.style.display = 'block';
        }
        setTimeout(() => {
          closeAuthOverlay();
          if (typeof window.renderProfile === 'function') window.renderProfile();
          if (typeof window.toast === 'function') {
            const ico = typeof window.iqIcon === 'function' ? window.iqIcon('lock') : '';
            window.toast(ico || '🔒', 'PIN security saved');
          }
        }, 900);
      } else {
        if (errMsg) {
          errMsg.textContent = res.error || 'Failed to update PIN.';
          errMsg.style.display = 'block';
        }
      }
    },

    promptRemovePin: function(user) {
      const finish = function(pin) {
        if (!pin) return;
        const res = removePin(user, pin);
        if (res.success) {
          closeAuthOverlay();
          if (typeof window.renderProfile === 'function') window.renderProfile();
          if (typeof window.toast === 'function') {
            const ico = typeof window.iqIcon === 'function' ? window.iqIcon('key') : '';
            window.toast(ico || '🔓', 'PIN protection removed.', false, 2200);
          }
        } else {
          if (typeof window.iqAlertDialog === 'function') window.iqAlertDialog('PIN Removal', res.error || 'Incorrect PIN.');
          else if (typeof alert === 'function') alert(res.error || 'Incorrect PIN.');
        }
      };
      if (typeof window.iqPromptDialog === 'function') {
        window.iqPromptDialog('Remove PIN', 'Enter current PIN to confirm removal:', 'Current PIN', finish);
      } else if (typeof prompt === 'function') {
        finish(prompt('Enter current PIN to confirm removal:'));
      }
    },

    chooseAvatar: function(emoji) {
      if (typeof window.selectAvatar === 'function') {
        window.selectAvatar(emoji);
      } else if (typeof S !== 'undefined' && S) {
        S.avatar = emoji;
        if (typeof window.saveState === 'function') window.saveState();
        if (typeof window.renderProfile === 'function') window.renderProfile();
      }
      closeAuthOverlay();
      if (typeof window.toast === 'function') {
        const ico = typeof window.iqIcon === 'function' ? window.iqIcon('sparkles') : '';
        window.toast(ico || '✨', 'Avatar updated');
      }
    }
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('iq:password-recovery', function() {
      _cloudAuthMode = 'reset';
      showAuthOverlay('login');
    });
  }

})();
