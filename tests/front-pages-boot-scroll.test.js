'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('index.html pre-paint boot gate shows Welcome immediately and hides app shell before scripts load', () => {
  const html = read('index.html');
  assert.match(html, /html\.iq-boot-welcome\s+#introOverlay\s*\{[^}]*display:\s*flex/s,
    'critical CSS must show #introOverlay immediately when iq-boot-welcome is set');
  assert.match(html, /html\.iq-boot-welcome\s+\.iq-app-shell/s,
    'critical CSS must hide .iq-app-shell while iq-boot-welcome is active');
  assert.match(html, /html\.iq-overlay-open,\s*html\.iq-overlay-open\s+body\s*\{[^}]*overflow:\s*hidden/s,
    'critical CSS must lock outer document scroll while front overlay is open');
  assert.match(html, /iq-boot-welcome/, 'head script must apply iq-boot-welcome class before body renders');
  assert.match(html, /iq_cloud_user/, 'head pre-paint gate must check cached cloud user');
  assert.doesNotMatch(html, /:\s*window\.startJourney\(\)/,
    'introBtn onclick must guard window.startJourney before invoking');
});

test('startJourney opens Auth overlay immediately without 420ms Home Page flash for unauthenticated users', () => {
  const src = read('core/actions.js');
  const startIdx = src.indexOf('function startJourney()');
  assert.ok(startIdx > -1, 'startJourney function must exist');
  const body = src.slice(startIdx, src.indexOf('window.startJourney = startJourney;', startIdx));
  const authShowIdx = body.indexOf("window.Auth.show('login')");
  const setTimeoutIdx = body.indexOf('setTimeout(');
  assert.ok(authShowIdx > -1, 'startJourney must open Auth.show("login") when auth is required');
  assert.ok(setTimeoutIdx === -1 || authShowIdx < setTimeoutIdx,
    'Auth.show("login") must execute synchronously BEFORE any 420ms fade timeout so Home Page never flashes');
});

test('initApp defaults introSeen to false when state is missing and does not push #/ibadah/today while welcome overlay is active', () => {
  const src = read('core/actions.js');
  assert.doesNotMatch(src, /const introSeen = \(S \? !!S\.introSeen : true\)/,
    'introSeen must default to false, not true, when S is falsy');
  assert.match(src, /_bootOverlayActive|iq-overlay-open/,
    'initApp must coordinate overlay lock and suppress URL hash push while welcome/auth overlay is visible');
});

test('data-transfer _performResetAll clears iq_guest_mode on logout/reset', () => {
  const src = read('core/data-transfer.js');
  const resetIdx = src.indexOf('function _performResetAll()');
  assert.ok(resetIdx > -1);
  const block = src.slice(resetIdx, resetIdx + 900);
  assert.match(block, /iq_guest_mode/, '_performResetAll must remove iq_guest_mode');
});

test('weekly Sadaqah prompt does not fire during pre-boot welcome or while overlays are open', () => {
  const src = read('core/dynamic.js');
  const idx = src.indexOf('window.iqMaybeShowWeeklySadaqahPrompt = function()');
  assert.ok(idx > -1);
  const block = src.slice(idx, idx + 900);
  assert.match(block, /iq-boot-welcome|iq-overlay-open/,
    'weekly Sadaqah prompt must abort when iq-boot-welcome or iq-overlay-open is active');
});

test('front pages allow vertical scroll ONLY inside main content areas (never clipping Sign Up or outer document)', () => {
  const mainCss = read('styles/main.css');
  const secCss = read('styles/sections.css');

  const introBody = mainCss.slice(mainCss.indexOf('\n.intro-body {'), mainCss.indexOf('\n.intro-body {') + 600);
  assert.match(introBody, /overflow-y:\s*auto/, '.intro-body main area must allow vertical scroll');

  const setupView = mainCss.slice(mainCss.indexOf('\n.intro-setup-view {'), mainCss.indexOf('\n.intro-setup-view {') + 600);
  assert.match(setupView, /overflow-y:\s*auto/, '.intro-setup-view main area must allow vertical scroll');

  const authMain = secCss.slice(secCss.indexOf('\n.auth-stitch-main {'), secCss.indexOf('\n.auth-stitch-main {') + 500);
  assert.match(authMain, /overflow-y:\s*auto/, '.auth-stitch-main must allow vertical scroll');

  const authCard = secCss.slice(secCss.indexOf('\n.auth-stitch-card {'), secCss.indexOf('\n.auth-stitch-card {') + 500);
  assert.doesNotMatch(authCard, /overflow:\s*hidden/, '.auth-stitch-card must not clip Sign Up form controls');
});
