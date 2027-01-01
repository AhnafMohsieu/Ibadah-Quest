const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'features', 'tafsir-library.js'), 'utf8');

function loadModule(quranSurahs) {
  const window = {};
  new Function('window', 'QURAN_SURAHS', SRC)(window, quranSurahs || []);
  return window.TafsirLibrary;
}

test('sanitizeRichText strips scripts, styles, handlers, javascript: urls', () => {
  const T = loadModule([]);
  assert.equal(T.sanitizeRichText('<p onclick="evil()">ok</p><script>alert(1)<\/script>'), '<p>ok</p>');
  assert.equal(T.sanitizeRichText('<style>.x{}</style><b>keep</b>'), '<b>keep</b>');
  assert.equal(T.sanitizeRichText('<a href="javascript:alert(1)">x</a>'), '<a>x</a>');
  assert.equal(T.sanitizeRichText("<p onmouseover='bad()'>y</p>"), '<p>y</p>');
  assert.equal(T.sanitizeRichText('<iframe src="https://evil.example"></iframe><p style="color:rgb(59,62,102)">hi</p>'), '<p>hi</p>');
  assert.equal(T.sanitizeRichText('<img src=x onerror=alert(1)>'), '');
  assert.equal(T.sanitizeRichText('<a href="vbscript:msgbox(1)">z</a>'), '<a>z</a>');
  assert.equal(T.sanitizeRichText(null), '');
});

test('HIGH-05: sanitizeRichText blocks no-space handlers, nested script, whitespace script, and entity-encoded schemes', () => {
  const T = loadModule([]);
  const cases = [
    '<img src="x"onerror="window.__hit=1">',
    '<scr<script></script>ipt>window.__hit=2<\/script>',
    '<script >window.__hit=3<\/script >',
    '<a href="java&#x09;script:window.__hit=4">click</a>',
    '<img src=x oonnerror="a"onerror="window.__hit=5">'
  ];
  for (const payload of cases) {
    const clean = T.sanitizeRichText(payload);
    assert.ok(!/onerror|<script|javascript:/i.test(clean), 'unsafe markup survived: ' + clean);
    assert.ok(!/<img\b/i.test(clean), 'img tag must be stripped: ' + clean);
  }
});

test('editions list exposes only Ibn Kathir', () => {
  const T = loadModule([]);
  assert.deepEqual(T.EDITIONS.map(e => e.id), ['ibnkathir']);
  assert.equal(T.EDITIONS[0].lang, 'en');
  assert.equal(T.EDITIONS[0].dir, 'ltr');
  assert.equal(T.EDITIONS[0].apiId, 169);
});

test('wiring pins: CDN endpoint and cache key', () => {
  assert.ok(SRC.includes('https://api.quran.com/api/v4/tafsirs/'));
  assert.match(SRC, /ContentCache\.get\('taf-' \+ editionId/);
  assert.match(SRC, /window\.TafsirLibrary = \{/);
});

test('fetchJSON aborts hung requests (offline-first timeout)', () => {
  assert.match(SRC, /AbortController/);
  assert.match(SRC, /12000/);
  assert.match(SRC, /signal/);
});
