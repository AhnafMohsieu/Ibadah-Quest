'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

test('manifest declares the app identity', () => {
  assert.strictEqual(manifest.name, 'Ibadah Quest');
  assert.strictEqual(manifest.short_name, 'IbadahQuest');
  assert.strictEqual(manifest.lang, 'en');
  assert.strictEqual(manifest.display, 'standalone');
  assert.strictEqual(manifest.start_url, './');
  assert.strictEqual(manifest.scope, './');
});

test('manifest uses the iQ AA emerald-teal base theme colors', () => {
  assert.strictEqual(manifest.theme_color, '#054944');
  assert.strictEqual(manifest.background_color, '#f2fbf8');
});

test('manifest declares refreshed v2 PWA icon alongside maskable fallback', () => {
  assert.ok(Array.isArray(manifest.icons));
  assert.ok(manifest.icons.length >= 4);
  assert.ok(manifest.icons.some(i => i.src === 'assets/icons/icon-v2.svg' && i.type === 'image/svg+xml'));
  assert.ok(manifest.icons.some(i => i.src === 'assets/icons/icon.svg' && i.purpose === 'maskable'));
  assert.ok(manifest.icons.some(i => i.src === 'assets/icons/app-icon-192.png' && i.sizes === '192x192' && i.type === 'image/png'));
  assert.ok(manifest.icons.some(i => i.src === 'assets/icons/app-icon-512.png' && i.sizes === '512x512' && i.type === 'image/png'));
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(ROOT, icon.src)), 'missing manifest icon: ' + icon.src);
  }
});

test('manifest declares valid mobile and desktop screenshots', () => {
  assert.ok(Array.isArray(manifest.screenshots) && manifest.screenshots.length >= 2);
  assert.ok(manifest.screenshots.some(s => s.form_factor === 'narrow'));
  assert.ok(manifest.screenshots.some(s => s.form_factor === 'wide'));
  for (const shot of manifest.screenshots) {
    assert.ok(fs.existsSync(path.join(ROOT, shot.src)), 'missing manifest screenshot: ' + shot.src);
  }
});
