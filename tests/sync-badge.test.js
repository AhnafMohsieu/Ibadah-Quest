'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { loadFile } = require('./helpers/load.js');

const ROOT = path.join(__dirname, '..');

function setupSyncBadge() {
  const listeners = {};
  const attrs = {};
  const labelEl = { textContent: '' };
  const badgeEl = {
    title: '',
    setAttribute(k, v) { attrs[k] = v; },
    getAttribute(k) { return attrs[k]; },
    querySelector(sel) { return sel === '.tb-sync-label' ? labelEl : null; }
  };

  let authScreen = null;
  let syncCalls = 0;
  let cloudStatus = { syncState: 'signed_out', user: null, lastError: null };

  const win = {
    escapeHTML: (s) => String(s == null ? '' : s),
    addEventListener(evt, fn) { listeners[evt] = fn; },
    CloudSync: { getStatus: () => cloudStatus },
    Auth: { show(mode) { authScreen = mode; } },
    App: { syncNow() { syncCalls++; } }
  };

  const sb = loadFile(path.join(ROOT, 'core', 'dynamic.js'), {
    S: { lastTab: 'today', lv: 1, xp: 0, cs: 0 },
    window: win,
    document: {
      body: { classList: { remove: () => {} } },
      getElementById(id) { return id === 'tbSyncBadge' ? badgeEl : null; },
      querySelector: () => null
    }
  });

  return {
    sb,
    win,
    badgeEl,
    labelEl,
    attrs,
    listeners,
    setCloudStatus(next) { cloudStatus = next; },
    getAuthScreen: () => authScreen,
    getSyncCalls: () => syncCalls
  };
}

test('renderSyncBadge updates data-sync, label, and aria-label across states', () => {
  const env = setupSyncBadge();
  env.win.renderSyncBadge({ syncState: 'synced' });
  assert.strictEqual(env.attrs['data-sync'], 'synced');
  assert.strictEqual(env.labelEl.textContent, 'Saved');
  assert.match(env.attrs['aria-label'], /Saved/i);

  env.win.renderSyncBadge({ syncState: 'syncing' });
  assert.strictEqual(env.attrs['data-sync'], 'syncing');
  assert.strictEqual(env.labelEl.textContent, 'Saving…');

  env.win.renderSyncBadge({ syncState: 'error', lastError: 'Timeout' });
  assert.strictEqual(env.attrs['data-sync'], 'error');
  assert.strictEqual(env.labelEl.textContent, 'Retry sync');
  assert.strictEqual(env.badgeEl.title, 'Timeout');

  env.listeners['iq:cloud-status']({ detail: { syncState: 'offline' } });
  assert.strictEqual(env.attrs['data-sync'], 'offline');
  assert.strictEqual(env.labelEl.textContent, 'Offline');
});

test('handleSyncBadgeClick opens login when signed out and triggers syncNow when signed in', () => {
  const env = setupSyncBadge();
  env.win.handleSyncBadgeClick();
  assert.strictEqual(env.getAuthScreen(), 'login');
  assert.strictEqual(env.getSyncCalls(), 0);

  env.setCloudStatus({ syncState: 'synced', user: { id: 'u-1', email: 'a@b.c' } });
  env.win.handleSyncBadgeClick();
  assert.strictEqual(env.getSyncCalls(), 1);
});
