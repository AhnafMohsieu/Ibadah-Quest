const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'features', 'hadith-library.js'), 'utf8');

test('library: targets verified CDN and minified editions', () => {
  assert.ok(src.includes('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/'));
  assert.ok(src.includes("eng-' + id + '.min.json'"));
  assert.ok(src.includes("ara-' + id + '.min.json'"));
});

test('library: exactly the six remote collections, Musnad Ahmad absent', () => {
  const ids = [...src.matchAll(/id:'([a-z]+)', name:/g)].map(m => m[1]);
  assert.deepEqual(ids, ['abudawud', 'tirmidhi', 'nasai', 'ibnmajah', 'malik', 'qudsi']);
  assert.ok(!src.toLowerCase().includes('musnad'));
});

test('library: cache-first with shared in-flight promise and arabic backfill', () => {
  assert.match(src, /ContentCache\.get\('col-' \+ id\)/);
  assert.match(src, /_pending\[id\]/);
  assert.ok(src.includes('ensureBundledArabic'));
  assert.match(src, /window\.HadithLibrary = \{/);
});

test('renderer: hadith UI wires library + audio', () => {
  const dyn = fs.readFileSync(path.join(__dirname, '..', 'core', 'render-hadith.js'), 'utf8');
  assert.match(dyn, /HadithLibrary\.ensureHadithCollection\(/);
  assert.match(dyn, /HadithLibrary\.ensureBundledArabic\(/);
  assert.match(dyn, /AppAudio\.toggleTTS\(/);
  assert.match(dyn, /window\.hadithSpeak = hadithSpeak;/);
  assert.match(dyn, /Tap to download/, 'remote cards download strictly on demand (MED-23)');
  assert.doesNotMatch(dyn, /HadithLibrary\.preloadRemoteCollections\(/, 'opening Hadith tab must not burst-preload 15 remote requests (MED-23)');
  assert.match(dyn, /nawawi:\s*'nawawi40'/, 'sunnah.com verify link maps nawawi to nawawi40 (LOW-05)');
});

test('quran reader carries no tafsir UI (lives in interpretation browser)', () => {
  const dyn = fs.readFileSync(path.join(__dirname, '..', 'core', 'render-quran.js'), 'utf8');
  assert.ok(!dyn.includes('verse-tafsir-btn'), 'verse tafsir buttons must be gone');
  assert.ok(!dyn.includes('tafsir-panel'), 'inline tafsir panels must be gone');
  assert.ok(!dyn.includes('fillOpenTafsirs'), 'panel filler must be gone');
  assert.ok(!dyn.includes('tafsir-hint'), 'edition hint must be gone');
  assert.ok(!dyn.includes('openTafsir'), 'open-panel state must be gone');
  assert.ok(dyn.includes('function setTafsirEdition'), 'edition writer stays for the browser');
  const st = fs.readFileSync(path.join(__dirname, '..', 'core', 'state-schema.js'), 'utf8');
  assert.match(st, /tafsirEdition:'ibnkathir'/);
  assert.match(st, /tafsirLookup:\{surah:1,ayah:1\}/);
  const act = fs.readFileSync(path.join(__dirname, '..', 'core', 'actions.js'), 'utf8');
  assert.ok(!act.includes("toggleTafsir: appAction"), 'facade must drop toggleTafsir');
  assert.ok(!act.includes("retryTafsir: appAction"), 'facade must drop retryTafsir');
  assert.ok(act.includes("setTafsirEdition: appAction('setTafsirEdition')"), 'facade keeps setTafsirEdition');
});
