'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { loadFile } = require('./helpers/load.js');

const ROOT = path.join(__dirname, '..');

function makeClassList() {
  const set = new Set();
  return {
    add(c) { set.add(c); },
    remove(c) { set.delete(c); },
    contains(c) { return set.has(c); }
  };
}

function loadGate({ userAgent, innerWidth, coarse, cachedUser, signInResult, location }) {
  const docEl = { classList: makeClassList() };
  const elements = {};
  const body = {
    appendChild(el) {
      if (el && el.id) elements[el.id] = el;
    }
  };
  const win = {
    innerWidth: innerWidth || 1440,
    location: location || { hostname: 'example.github.io', protocol: 'https:' },
    matchMedia: () => ({ matches: !!coarse }),
    addEventListener: () => {},
    CloudSync: {
      getCachedUser: () => cachedUser || null,
      signIn: async () => signInResult || { ok: false, error: 'Invalid' },
      signOut: async () => ({ ok: true })
    }
  };

  const sb = loadFile(path.join(ROOT, 'features', 'device-gate.js'), {
    navigator: { userAgent: userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', platform: 'Win32', maxTouchPoints: 0 },
    window: win,
    localStorage: { getItem: () => (cachedUser ? JSON.stringify(cachedUser) : null) },
    document: {
      documentElement: docEl,
      body,
      createElement: () => ({ id: '', className: '', style: {}, setAttribute() {}, innerHTML: '' }),
      getElementById: (id) => elements[id] || null,
      addEventListener: () => {}
    }
  });
  return { sb, docEl, win, elements };
}

test('DeviceGate allows mobile devices automatically', () => {
  const { sb, docEl } = loadGate({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    innerWidth: 390,
    coarse: true
  });
  assert.strictEqual(sb.window.DeviceGate.isMobileDevice(), true);
  const res = sb.window.DeviceGate.checkAccess();
  assert.strictEqual(res.allowed, true);
  assert.strictEqual(res.mode, 'mobile');
  assert.strictEqual(docEl.classList.contains('iq-device-locked'), false);
});

test('DeviceGate blocks non-admin users on laptop/PC', () => {
  const { sb, docEl } = loadGate({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    innerWidth: 1440,
    coarse: false,
    cachedUser: { id: 'u1', email: 'visitor@example.com' }
  });
  assert.strictEqual(sb.window.DeviceGate.isMobileDevice(), false);
  const res = sb.window.DeviceGate.checkAccess();
  assert.strictEqual(res.allowed, false);
  assert.strictEqual(res.mode, 'blocked_desktop');
  assert.strictEqual(docEl.classList.contains('iq-device-locked'), true);
});

test('DeviceGate unlocks mobile preview on laptop/PC for admin user', () => {
  const { sb, docEl } = loadGate({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    innerWidth: 1440,
    coarse: false,
    cachedUser: { id: 'admin1', email: 'agyopencode@gmail.com' }
  });
  const res = sb.window.DeviceGate.checkAccess();
  assert.strictEqual(res.allowed, true);
  assert.strictEqual(res.mode, 'admin_desktop');
  assert.strictEqual(docEl.classList.contains('iq-device-locked'), false);
});

test('DeviceGate unlockWithAdminSignIn rejects non-admin email and unlocks for admin', async () => {
  const nonAdmin = loadGate({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    innerWidth: 1440
  });
  const denied = await nonAdmin.sb.window.DeviceGate.unlockWithAdminSignIn('other@example.com', 'secret123');
  assert.strictEqual(denied.ok, false);
  assert.strictEqual(nonAdmin.docEl.classList.contains('iq-device-locked'), true);

  const admin = loadGate({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    innerWidth: 1440,
    signInResult: { ok: true, user: { id: 'admin1', email: 'agyopencode@gmail.com' } }
  });
  const ok = await admin.sb.window.DeviceGate.unlockWithAdminSignIn('agyopencode@gmail.com', 'secret123');
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(admin.docEl.classList.contains('iq-device-locked'), false);
});

test('DeviceGate allows local development preview on localhost', () => {
  const { sb, docEl } = loadGate({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    innerWidth: 1440,
    coarse: false,
    location: { hostname: '127.0.0.1', protocol: 'http:' }
  });
  const res = sb.window.DeviceGate.checkAccess();
  assert.strictEqual(res.allowed, true);
  assert.strictEqual(res.mode, 'local_preview');
  assert.strictEqual(docEl.classList.contains('iq-device-locked'), false);
});
