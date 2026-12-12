'use strict';

/**
 * Verifies core/precache-manifest.js against disk files and index.html assets.
 *
 * Usage:  node scripts/check-precache.js
 * Exits:  0 on success, 1 if any referenced asset is missing or uncached.
 */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const manifestCode = fs.readFileSync(path.join(root, 'core', 'precache-manifest.js'), 'utf8');

const sandbox = {};
sandbox.self = sandbox;
vm.runInNewContext(manifestCode, sandbox, { filename: 'core/precache-manifest.js' });

const list = sandbox.__PRECACHE;
if (!Array.isArray(list) || list.length === 0) {
  console.error('Precache check FAILED — core/precache-manifest.js did not define a non-empty __PRECACHE array.');
  process.exit(1);
}

const errors = [];
const precacheSet = new Set();

for (const entry of list) {
  const clean = String(entry || '').replace(/^\.\//, '').split('?')[0];
  if (!clean) continue;
  if (precacheSet.has(clean)) {
    errors.push('Duplicate precache entry: ' + clean);
  }
  precacheSet.add(clean);
  if (!fs.existsSync(path.join(root, clean))) {
    errors.push('Precache entry missing on disk: ' + entry);
  }
}

// Verify every <script src> and local <link href> in index.html is precached
const scriptSrcs = [...html.matchAll(/<script[^>]+src=["']([^"'?]+)/g)].map(m => m[1]);
for (const src of scriptSrcs) {
  const clean = src.replace(/^\.\//, '');
  if (!precacheSet.has(clean)) {
    errors.push('index.html <script> missing from core/precache-manifest.js: ' + clean);
  }
}

const linkHrefs = [...html.matchAll(/<link[^>]+href=["']([^"'?]+)/g)]
  .map(m => m[1])
  .filter(h => !/^https?:\/\//i.test(h) && h !== 'manifest.json');
for (const href of linkHrefs) {
  const clean = href.replace(/^\.\//, '');
  if (!precacheSet.has(clean)) {
    errors.push('index.html <link> missing from core/precache-manifest.js: ' + clean);
  }
}

// Verify lazy analytics scripts listed in index.html are also precached
const lazyBlock = html.match(/window\._loadAnalytics\s*=[\s\S]*?var scripts=\[([^\]]+)\]/);
if (lazyBlock) {
  const lazyScripts = [...lazyBlock[1].matchAll(/['"]([^'"?]+)(?:\?[^'"]*)?['"]/g)].map(m => m[1]);
  for (const src of lazyScripts) {
    if (!precacheSet.has(src)) {
      errors.push('Lazy analytics script missing from core/precache-manifest.js: ' + src);
    }
  }
}

if (errors.length > 0) {
  console.error('Precache check FAILED (' + errors.length + ' issue(s)):');
  for (const err of errors) console.error('  - ' + err);
  process.exit(1);
}

console.log('OK — ' + precacheSet.size + ' precache entries verified (' + scriptSrcs.length + ' HTML scripts covered).');
