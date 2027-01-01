'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('HIGH-04: bottom nav buttons do not declare orphan role="tab" or aria-selected', () => {
  const html = read('index.html');
  const bnavMatch = html.match(/<nav class="bnav" id="bnav"[\s\S]*?<\/nav>/);
  assert.ok(bnavMatch, '#bnav must exist');
  assert.doesNotMatch(bnavMatch[0], /role="tab"/, 'bnav must not have role="tab" without tablist');
  assert.doesNotMatch(bnavMatch[0], /aria-selected=/, 'bnav buttons must not set aria-selected without role="tab"');
  const tabsJs = read('core/tabs.js');
  assert.match(tabsJs, /getAttribute\('role'\)\s*===\s*'tab'/, '_syncNavButtons must guard aria-selected for role="tab" only');
});

test('HIGH-04: top header crest wrapper has no nested interactive role/tabindex', () => {
  const html = read('index.html');
  const m = html.match(/<div class="iq-tb-crest-wrap"[^>]*>/);
  assert.ok(m, '.iq-tb-crest-wrap must exist');
  assert.doesNotMatch(m[0], /role="button"/, '.iq-tb-crest-wrap must not wrap inner buttons as role="button"');
  assert.doesNotMatch(m[0], /tabindex="0"/, '.iq-tb-crest-wrap must not be keyboard-focusable around buttons');
});

test('HIGH-04: carousel dots and header chips meet 24x24px minimum target size', () => {
  const css = read('styles/main.css');
  assert.match(css, /\.carousel-dot\s*\{[^}]*min-width:\s*24px;[^}]*min-height:\s*24px;/s);
  assert.match(css, /\.carousel-dot::before\s*\{/);
  assert.match(css, /\.iq-curved-header\s+\.tb-user-meta\s*\{[^}]*min-height:\s*24px;/s);
  assert.match(css, /\.iq-curved-header\s+\.tb-stat-xp\s*\{[^}]*min-height:\s*24px;/s);
  assert.match(css, /\.iq-qibla-chip\s*\{[^}]*min-height:\s*24px;/s);
});

test('MED-10: Dark/Night themes use accessible --sc-primary-text, deeper --sc-primary-container, and white Quick Guide heading', () => {
  const tokens = read('styles/tokens.css');
  const darkBlock = tokens.match(/html\[data-theme="dark"\]\s*\{[^}]*--sc-primary:[^}]*\}/);
  const nightBlock = tokens.match(/html\[data-theme="night"\],\s*html\[data-theme="oled"\]\s*\{[^}]*--sc-primary:[^}]*\}/);
  assert.ok(darkBlock && nightBlock);
  assert.match(darkBlock[0], /--sc-primary-text:\s*#7EE8AC;/i);
  assert.match(nightBlock[0], /--sc-primary-text:\s*#7EE8AC;/i);
  assert.match(darkBlock[0], /--sc-primary-container:\s*#146C3E;/i);
  assert.match(nightBlock[0], /--sc-primary-container:\s*#146C3E;/i);

  const css = read('styles/main.css');
  assert.match(css, /\.iq-guide-hero h3[\s\S]*?color:\s*#ffffff;/i);
  assert.match(css, /\.iq-curved-header\s+\.tb-stat-xp\s*\{[^}]*--sc-primary-text/s);
  assert.match(css, /\.iq-curved-header\s+\.tb-level\s*\{[^}]*--sc-primary-text/s);
  assert.match(css, /\.iq-reminders-pill\s*\{[^}]*--sc-primary-text/s);
  assert.match(css, /\.iq-text-btn\s*\{[^}]*--sc-primary-text/s);
  assert.match(css, /\.iq-pct-label\s*\{[^}]*--sc-primary-text/s);
});

test('LOW-06: auth error/success boxes expose live regions, overlays avoid duplicate landmarks, privacy/404 have main, heading & role fixes', () => {
  const auth = read('features/auth.js');
  const errMatches = auth.match(/<div id="cloudAuthError"[^>]*>/g) || [];
  const okMatches = auth.match(/<div id="cloudAuthSuccess"[^>]*>/g) || [];
  assert.ok(errMatches.length >= 3);
  assert.ok(okMatches.length >= 3);
  errMatches.forEach((tag) => {
    assert.match(tag, /role="alert"/);
    assert.match(tag, /aria-live="assertive"/);
  });
  okMatches.forEach((tag) => {
    assert.match(tag, /role="status"/);
    assert.match(tag, /aria-live="polite"/);
  });
  assert.match(auth, /aria-describedby="cloudAuthError"/);
  assert.doesNotMatch(auth, /<header class="auth-stitch-crest">/);
  assert.doesNotMatch(auth, /<main class="auth-stitch-main">/);

  const html = read('index.html');
  assert.doesNotMatch(html, /<header class="intro-crest">/);
  assert.doesNotMatch(html, /<main id="introMainView"/);
  assert.match(html, /<footer class="copyright-footer">/);
  const mainIdx = html.indexOf('<main class="tab-content" id="mainContent">');
  const heroStripIdx = html.indexOf('<div class="hero-strip">');
  assert.ok(mainIdx > -1 && heroStripIdx > mainIdx, '.hero-strip must sit inside <main>');

  assert.match(read('privacy.html'), /<main class="container">/);
  assert.match(read('404.html'), /<main class="box">/);
  assert.match(read('core/dynamic.js'), /<h2 class="iq-hq-title">/);
  assert.match(read('core/render-quran.js'), /<div class="iq-quran-continue-card" role="button"/);
  assert.match(html, /class="bnav-icon" aria-hidden="true"/);
});
