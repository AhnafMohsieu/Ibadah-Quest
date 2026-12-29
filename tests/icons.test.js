'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const vm = require('vm');

const iconsPath = path.join(__dirname, '..', 'data', 'icons.js');
const iconsSrc = fs.readFileSync(iconsPath, 'utf8');

const sandbox = { window: {} };
vm.runInNewContext(iconsSrc, sandbox, { filename: 'data/icons.js' });
for (const key of Object.keys(sandbox.window)) sandbox[key] = sandbox.window[key];

const rootAssets = path.join(__dirname, '..', 'assets', 'icons');

test('every ID in IQ_IDS maps to a defined code', () => {
  for (const [id, key] of Object.entries(sandbox.IQ_IDS)) {
    assert.ok(sandbox.IQ_CODES[key], `ID "${id}" references unknown key "${key}"`);
  }
});

test('every emoji key has a codepoint and PNG file', () => {
  for (const key of Object.keys(sandbox.IQ_EMOJI)) {
    assert.ok(sandbox.IQ_CODES[key], `emoji key "${key}" is missing its codepoint`);
    const fname = 'emoji_u' + sandbox.IQ_CODES[key].toLowerCase() + '.png';
    assert.ok(fs.existsSync(path.join(rootAssets, fname)), `missing asset ${fname}`);
  }
});

test('iqIcon(key) returns a path to an existing icon asset, empty for unknown', () => {
  assert.ok(sandbox.iqIcon('fajr').includes('assets/stitch/icons/iq_icon_fajr.jpg'));
  assert.strictEqual(sandbox.iqIcon('definitely_not_a_key'), '');
});

test('every Stitch icon asset in IQ_STITCH_ICONS exists on disk and is valid PNG/JPEG', () => {
  const root = path.join(__dirname, '..');
  for (const [k, rel] of Object.entries(sandbox.IQ_STITCH_ICONS || {})) {
    const full = path.join(root, rel);
    assert.ok(fs.existsSync(full), `missing Stitch icon for "${k}": ${rel}`);
    const hdr = fs.readFileSync(full).slice(0, 4);
    const isPng = hdr[0] === 0x89 && hdr[1] === 0x50 && hdr[2] === 0x4e && hdr[3] === 0x47;
    const isJpg = hdr[0] === 0xff && hdr[1] === 0xd8 && hdr[2] === 0xff;
    assert.ok(isPng || isJpg, `invalid image header for "${k}": ${rel}`);
  }
});

test('iqSrc resolves ids through grammar maps', () => {
  const resolved = sandbox.iqSrc('quran');
  assert.ok(/<\/?.+>/.test(resolved) === false); // iqSrc returns a path, not a tag
  assert.ok(/\.(png|jpg)$/i.test(resolved));
});

test('non-Stitch icons render as monochrome inline SVGs instead of emoji PNGs', () => {
  const searchIcon = sandbox.iqIcon('search');
  assert.ok(searchIcon.startsWith('<svg class="iq-icon iq-svg-icon"'), 'expected inline SVG for search');
  assert.ok(!searchIcon.includes('emoji_u'), 'must not render emoji PNG for UI chrome icons');
  const checkIcon = sandbox.iqIcon('check');
  assert.ok(checkIcon.startsWith('<svg class="iq-icon iq-svg-icon"'), 'expected inline SVG for check');
});