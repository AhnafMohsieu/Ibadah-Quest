'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadBridge(native = true) {
  const calls = { statusBar: [], splash: 0, haptics: [], backListeners: [], tabs: [], minimized: 0, closedSheets: 0, goBackCalls: 0, toasts: [] };
  const openIds = new Set();
  const ctx = {
    console,
    S: { lastTab: 'quran' },
    App: { activateTab: (t) => calls.tabs.push(t) },
    goBackTab: () => {
      calls.goBackCalls++;
      if (ctx.S.lastTab !== 'today') {
        calls.tabs.push('today');
        ctx.S.lastTab = 'today';
        return true;
      }
      return false;
    },
    toast: (_ico, msg) => calls.toasts.push(msg),
    closeActiveSheet: () => { calls.closedSheets++; openIds.clear(); },
    closeToastOverlay: () => {},
    Capacitor: native ? {
      isNativePlatform: () => true,
      Plugins: {
        StatusBar: {
          setBackgroundColor: async (o) => calls.statusBar.push(o),
          setStyle: async (o) => calls.statusBar.push(o)
        },
        SplashScreen: { hide: async () => { calls.splash++; } },
        Haptics: {
          impact: async (o) => calls.haptics.push(o),
          notification: async (o) => calls.haptics.push(o)
        },
        App: {
          addListener: (ev, fn) => { if (ev === 'backButton') calls.backListeners.push(fn); },
          minimizeApp: async () => { calls.minimized++; }
        }
      }
    } : null,
    document: {
      addEventListener: () => {},
      getElementById: (id) => openIds.has(id)
        ? { classList: { contains: () => true }, getAttribute: () => 'false', style: { display: 'block' }, innerHTML: 'x' }
        : null
    },
    window: {}
  };
  ctx.window = ctx;
  const code = fs.readFileSync(path.join(__dirname, '..', 'features', 'native-bridge.js'), 'utf8');
  vm.runInNewContext(code, ctx);
  return { NativeBridge: ctx.NativeBridge, calls, openIds, ctx };
}

test('NativeBridge: initNativeChrome styles StatusBar, hides SplashScreen, and wires Back button', () => {
  const { NativeBridge, calls, openIds } = loadBridge(true);
  NativeBridge.initNativeChrome();
  assert.equal(calls.statusBar.length, 2);
  assert.equal(calls.statusBar[0].color, '#054944');
  assert.equal(calls.splash, 1);
  assert.equal(calls.backListeners.length, 1);

  // Back button closes open overlay first
  openIds.add('iqDrawer');
  calls.backListeners[0]();
  assert.equal(calls.closedSheets, 1);

  // Next Back press navigates to previous tab via goBackTab
  calls.backListeners[0]();
  assert.deepEqual(calls.tabs, ['today']);

  // First Back on root Home shows double-back prompt instead of exiting
  calls.backListeners[0]();
  assert.equal(calls.minimized, 0);
  assert.equal(calls.toasts.length, 1);

  // Second Back within 2s minimizes app
  calls.backListeners[0]();
  assert.equal(calls.minimized, 1);
});

test('NativeBridge: haptic triggers native impact or notification', () => {
  const { NativeBridge, calls } = loadBridge(true);
  assert.equal(NativeBridge.haptic(10), true);
  assert.equal(NativeBridge.haptic([30, 50, 30]), true);
  assert.equal(calls.haptics[0].style, 'LIGHT');
  assert.equal(calls.haptics[1].type, 'SUCCESS');
});

test('NativeBridge: checkForAppUpdate prompts when remote build is newer', async () => {
  let dialogArgs = null;
  const ctx = {
    console,
    fetch: async () => ({
      ok: true,
      json: async () => ({ version: '2.3.0', build: 999, apkUrl: 'https://example.com/app.apk', notes: 'New features' })
    }),
    iqConfirmDialog: (title, msg, btn, onConfirm) => { dialogArgs = { title, msg, btn, onConfirm }; },
    document: { addEventListener: () => {} },
    window: {}
  };
  ctx.window = ctx;
  const code = fs.readFileSync(path.join(__dirname, '..', 'features', 'native-bridge.js'), 'utf8');
  vm.runInNewContext(code, ctx);
  const res = await ctx.NativeBridge.checkForAppUpdate({ manual: true });
  assert.equal(res.ok, true);
  assert.equal(res.updateAvailable, true);
  assert.equal(res.build, 999);
  assert.equal(dialogArgs.title, 'Update Available');
});
