/* core/cloud-auth.js — Supabase client initialization, authentication & cached user */
(function() {
  'use strict';

  var DEFAULT_SUPABASE_URL = 'https://qiglgufwxevdzoenbvqu.supabase.co';
  var DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFpZ2xndWZ3eGV2ZHpvZW5idnF1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NzYzNzcsImV4cCI6MjExMjU1MjM3N30.wvOWq7ImoXWgSysG1fFZFmPUFFV72236NJc_i1Of9UU';
  var DEFAULT_CACHED_USER_KEY = 'iq_cloud_user';
  var DEFAULT_REDIRECT_URL = 'https://ahnafmohsieu.github.io/Ibadah-Quest/';
  var MIN_PASSWORD_LEN = 8;

  function _formatAuthError(err, action, fallback) {
    var status = err && Number(err.status);
    var raw = String((err && err.message) || fallback || 'Authentication error.');
    if (status === 429 || /rate limit|too many requests|over_email_send_rate_limit/i.test(raw)) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[CloudAuth] Rate limited (429) on ' + action + ':', raw);
      }
      return { ok: false, rateLimited: true, error: 'Too many attempts right now. Please wait a few minutes and try again.' };
    }
    if (/captcha/i.test(raw)) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[CloudAuth] CAPTCHA check rejected on ' + action + ':', raw);
      }
      return { ok: false, captchaFailed: true, error: 'Please complete the human verification challenge and try again.' };
    }
    return { ok: false, error: raw };
  }

  function createCloudAuth(deps) {
    var d = deps || {};
    var supabaseUrl = d.supabaseUrl || DEFAULT_SUPABASE_URL;
    var supabaseAnonKey = d.supabaseAnonKey || DEFAULT_SUPABASE_ANON_KEY;
    var cachedUserKey = d.cachedUserKey || DEFAULT_CACHED_USER_KEY;
    var defaultRedirectUrl = d.redirectUrl || DEFAULT_REDIRECT_URL;
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);

    var _client = d.client || null;
    var _user = null;
    var _session = null;
    var _authListenerBound = false;
    var _persistSession = true;

    function _getLs() {
      if (d.localStorage !== undefined) return d.localStorage;
      try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
    }

    function _getSs() {
      if (d.sessionStorage !== undefined) return d.sessionStorage;
      try { return typeof sessionStorage !== 'undefined' ? sessionStorage : null; } catch (e) { return null; }
    }

    function _getActiveStore() {
      if (!_persistSession) {
        var ss = _getSs();
        if (ss) return ss;
      }
      return _getLs();
    }

    function setPersistSession(remember) {
      _persistSession = !!remember;
      try {
        var ss = _getSs();
        if (ss) {
          if (_persistSession) ss.removeItem('iq_cloud_ephemeral');
          else ss.setItem('iq_cloud_ephemeral', '1');
        }
      } catch (e) {}
    }

    var _authStorageAdapter = {
      getItem: function(k) {
        try {
          var active = _getActiveStore();
          if (active) {
            var v = active.getItem(k);
            if (v !== null && v !== undefined) return v;
          }
          var other = _persistSession ? _getSs() : _getLs();
          return other ? other.getItem(k) : null;
        } catch (e) { return null; }
      },
      setItem: function(k, v) {
        try {
          var active = _getActiveStore();
          if (active) active.setItem(k, v);
          var other = _persistSession ? _getSs() : _getLs();
          if (other && other !== active) other.removeItem(k);
        } catch (e) {}
      },
      removeItem: function(k) {
        try {
          var ls = _getLs();
          var ss = _getSs();
          if (ls) ls.removeItem(k);
          if (ss && ss !== ls) ss.removeItem(k);
        } catch (e) {}
      }
    };

    try {
      var initSs = _getSs();
      if (initSs && initSs.getItem('iq_cloud_ephemeral') === '1') _persistSession = false;
    } catch (e) {}

    function _lsGet(k) {
      return _authStorageAdapter.getItem(k);
    }

    function _lsSet(k, v) {
      _authStorageAdapter.setItem(k, v);
    }

    function _lsDel(k) {
      _authStorageAdapter.removeItem(k);
    }

    function _getSupabaseLib() {
      if (d.supabase !== undefined) return d.supabase;
      if (win && win.supabase) return win.supabase;
      return null;
    }

    function setCachedUser(user) {
      if (user && user.id) {
        _user = { id: user.id, email: user.email || '' };
        _lsSet(cachedUserKey, JSON.stringify(_user));
      } else {
        _user = null;
        _lsDel(cachedUserKey);
      }
      return _user;
    }

    function getCachedUser() {
      if (_user && _user.id) return _user;
      var raw = _lsGet(cachedUserKey);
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

    function getSession() {
      return _session;
    }

    function ensureClient() {
      if (_client) return _client;
      var lib = _getSupabaseLib();
      if (lib && typeof lib.createClient === 'function') {
        _client = lib.createClient(supabaseUrl, supabaseAnonKey, {
          auth: {
            flowType: 'pkce',
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storageKey: 'iq_supabase_auth',
            storage: _authStorageAdapter
          }
        });
      }
      return _client;
    }

    async function init(opts) {
      var onAuthChange = (opts && typeof opts.onAuthChange === 'function')
        ? opts.onAuthChange
        : (typeof d.onAuthChange === 'function' ? d.onAuthChange : null);
      var client = ensureClient();
      getCachedUser();
      if (!client) {
        return { configured: false, user: _user };
      }

      if (!_authListenerBound) {
        _authListenerBound = true;
        try {
          client.auth.onAuthStateChange(function(event, session) {
            _session = session || null;
            setCachedUser(session ? session.user : null);
            if (event === 'PASSWORD_RECOVERY') {
              try {
                if (win && typeof win.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                  win.dispatchEvent(new CustomEvent('iq:password-recovery', { detail: { user: _user } }));
                }
              } catch (e) {}
            }
            if (onAuthChange) onAuthChange(event, _session, _user);
          });
        } catch (e) {}
      }

      try {
        var res = await client.auth.getSession();
        _session = (res && res.data && res.data.session) || null;
        if (_session && _session.user) {
          setCachedUser(_session.user);
        } else {
          setCachedUser(null);
        }
      } catch (e) {
        setCachedUser(null);
      }

      return { configured: true, user: _user, session: _session };
    }

    async function signUp(email, password, captchaToken) {
      var client = ensureClient();
      if (!client) return { ok: false, error: 'Cloud client not loaded. Check your connection and reload.' };
      var cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !password || String(password).length < MIN_PASSWORD_LEN) {
        return { ok: false, error: 'Enter a valid email and password (at least ' + MIN_PASSWORD_LEN + ' characters).' };
      }
      try {
        var opts = { emailRedirectTo: defaultRedirectUrl };
        if (typeof captchaToken === 'string' && captchaToken.trim()) opts.captchaToken = captchaToken.trim();
        var res = await client.auth.signUp({
          email: cleanEmail,
          password: String(password),
          options: opts
        });
        if (res.error) return _formatAuthError(res.error, 'signUp', 'Sign-up failed.');
        var user = res.data && res.data.user;
        var session = res.data && res.data.session;
        if (session && user) {
          _session = session;
          setCachedUser(user);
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
      var client = ensureClient();
      if (!client) return { ok: false, error: 'Cloud client not loaded. Check your connection and reload.' };
      try {
        var redirectUrl = (win && win.location && /^https?:/.test(win.location.protocol))
          ? (win.location.origin + win.location.pathname)
          : defaultRedirectUrl;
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

    async function signIn(email, password, captchaToken) {
      var client = ensureClient();
      if (!client) return { ok: false, error: 'Cloud client not loaded. Check your connection and reload.' };
      var cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: 'Please enter both email and password.' };
      }
      try {
        var payload = { email: cleanEmail, password: String(password) };
        if (typeof captchaToken === 'string' && captchaToken.trim()) payload.options = { captchaToken: captchaToken.trim() };
        var res = await client.auth.signInWithPassword(payload);
        if (res.error) return _formatAuthError(res.error, 'signIn', 'Sign-in failed.');
        _session = res.data && res.data.session;
        setCachedUser(res.data && res.data.user);
        return { ok: true, user: _user, session: _session };
      } catch (e) {
        return { ok: false, error: (e && e.message) || 'Network error during sign-in.' };
      }
    }

    async function resetPassword(email, captchaToken) {
      var client = ensureClient();
      if (!client) return { ok: false, error: 'Cloud client not loaded. Check your connection and reload.' };
      var cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail) return { ok: false, error: 'Please enter your email address.' };
      if (typeof client.auth.resetPasswordForEmail !== 'function') {
        return { ok: false, error: 'Password reset is not supported by this client.' };
      }
      try {
        var opts = { redirectTo: defaultRedirectUrl };
        if (typeof captchaToken === 'string' && captchaToken.trim()) opts.captchaToken = captchaToken.trim();
        var res = await client.auth.resetPasswordForEmail(cleanEmail, opts);
        if (res && res.error) return _formatAuthError(res.error, 'resetPassword', 'Could not send reset email.');
        return { ok: true, message: 'Password reset link sent! Check your email inbox.' };
      } catch (e) {
        return { ok: false, error: (e && e.message) || 'Network error during password reset.' };
      }
    }

    async function updatePassword(newPassword) {
      var client = ensureClient();
      if (!client) return { ok: false, error: 'Cloud client not loaded.' };
      if (!newPassword || String(newPassword).length < MIN_PASSWORD_LEN) {
        return { ok: false, error: 'Password must be at least ' + MIN_PASSWORD_LEN + ' characters.' };
      }
      if (typeof client.auth.updateUser !== 'function') {
        return { ok: false, error: 'Password update is not supported by this client.' };
      }
      try {
        var res = await client.auth.updateUser({ password: String(newPassword) });
        if (res && res.error) return _formatAuthError(res.error, 'updatePassword', 'Could not update password.');
        return { ok: true, message: 'Password updated successfully.' };
      } catch (e) {
        return { ok: false, error: (e && e.message) || 'Network error while updating password.' };
      }
    }

    async function signOut() {
      var client = ensureClient();
      if (client) {
        try { await client.auth.signOut(); } catch (e) {}
      }
      _session = null;
      setCachedUser(null);
      return { ok: true };
    }

    return {
      SUPABASE_URL: supabaseUrl,
      ensureClient: ensureClient,
      setPersistSession: setPersistSession,
      getCachedUser: getCachedUser,
      setCachedUser: setCachedUser,
      getSession: getSession,
      init: init,
      signUp: signUp,
      signIn: signIn,
      signInWithGoogle: signInWithGoogle,
      resetPassword: resetPassword,
      updatePassword: updatePassword,
      signOut: signOut
    };
  }

  if (typeof window !== 'undefined') {
    var defaultAuth = createCloudAuth();
    defaultAuth.create = createCloudAuth;
    window.createCloudAuth = createCloudAuth;
    window.CloudAuth = defaultAuth;
  }
})();
