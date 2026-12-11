'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'www');

const FILES = [
  'index.html',
  '404.html',
  'privacy.html',
  'manifest.json',
  'version.json',
  'sw.js',
  'robots.txt',
  'sitemap.xml'
];

const DIRS = [
  'assets',
  'core',
  'data',
  'features',
  'styles'
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

for (const file of FILES) {
  const src = path.join(ROOT, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(OUT, file));
  }
}

for (const dir of DIRS) {
  const src = path.join(ROOT, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(OUT, dir), { recursive: true });
  }
}

console.log('Prepared native web bundle in www/');
