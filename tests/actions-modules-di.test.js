'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadModuleWindow(relPath) {
  const ctx = { window: {}, console, setTimeout, clearTimeout };
  const code = fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
  vm.runInNewContext(code, ctx, { filename: relPath });
  return ctx.window;
}

function makeFakeElement(id) {
  const classes = new Set();
  const listeners = {};
  const attrs = {};
  return {
    id: id || '',
    innerHTML: '',
    value: '',
    style: {},
    attrs,
    listeners,
    removed: false,
    focused: false,
    parentNode: { removeChild(el) { el.removed = true; } },
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c)
    },
    setAttribute: (k, v) => { attrs[k] = v; },
    getAttribute: (k) => attrs[k],
    removeAttribute: (k) => { delete attrs[k]; },
    addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
    removeEventListener: () => {},
    querySelectorAll: () => [],
    focus() { this.focused = true; },
    remove() { this.removed = true; }
  };
}

test('Dialogs.create: modal queue advances via closeToastOverlay and watchdog', () => {
  const win = loadModuleWindow('core/dialogs.js');
  const overlay = makeFakeElement('toastOverlay');
  const trigger = makeFakeElement('btn');
  const timers = [];
  const fakeWin = {};
  const fakeDoc = {
    activeElement: trigger,
    getElementById: (id) => (id === 'toastOverlay' ? overlay : null)
  };
  const dialogs = win.Dialogs.create({
    window: fakeWin,
    document: fakeDoc,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {}
  });

  const order = [];
  dialogs.runModalQueue([
    (done) => {
      order.push('first');
      dialogs.openToastModal('<div>One</div>');
      fakeWin._iqModalDone = done;
    },
    () => { order.push('second'); }
  ], 10000);

  assert.deepEqual(order, ['first']);
  assert.equal(overlay.classList.contains('iq-modal-open'), true);

  dialogs.closeToastOverlay();
  assert.equal(overlay.style.display, 'none');
  assert.equal(trigger.focused, true);

  // Run the 300ms closeToastOverlay continuation timer
  const cont = timers.find(t => t.ms === 300);
  assert.ok(cont, '300ms continuation timer scheduled');
  cont.fn();
  assert.deepEqual(order, ['first', 'second']);
});

test('Settings.create: theme resolution, clamping, Khatam pages, and bookmarks stay isolated', () => {
  const win = loadModuleWindow('core/settings.js');
  const state = {
    theme: 'light',
    seasonalAccent: false,
    scriptScale: 1,
    log: {},
    td: {},
    bookmarks: []
  };
  const attrs = {};
  const cssProps = {};
  const lsMap = {};
  const toasts = [];
  let saved = 0;

  const fakeDoc = {
    documentElement: {
      setAttribute: (k, v) => { attrs[k] = v; },
      removeAttribute: (k) => { delete attrs[k]; },
      style: { setProperty: (k, v) => { cssProps[k] = v; } }
    },
    querySelector: () => ({ setAttribute: (k, v) => { attrs['meta:' + k] = v; } })
  };

  const settings = win.Settings.create({
    window: {},
    document: fakeDoc,
    getState: () => state,
    saveState: () => { saved++; },
    today: () => '2026-12-29',
    toast: (_ico, msg) => { toasts.push(msg); },
    localStorage: { setItem: (k, v) => { lsMap[k] = v; } },
    matchMedia: () => ({ matches: true })
  });

  assert.equal(settings.iqResolveTheme('system'), 'dark');
  settings.iqSetTheme('night');
  assert.equal(state.theme, 'night');
  assert.equal(attrs['data-theme'], 'night');
  assert.equal(attrs['meta:content'], '#030605');
  assert.equal(lsMap.iqTheme, 'night');

  settings.iqSetScriptScale(9.5);
  assert.equal(state.scriptScale, 1.4);
  assert.equal(cssProps['--iq-script-scale'], '1.4');

  settings.iqLogKhatamPages(5);
  assert.equal(state.khatamGoal.pagesRead, 5);
  assert.equal(state.log['2026-12-29'].d.quran, true);
  assert.ok(toasts.some(m => m.includes('+5 Quran pages logged')));

  settings.toggleBookmark('surah:1');
  assert.equal(settings.isBookmarked('surah:1'), true);
  settings.toggleBookmark('surah:1');
  assert.equal(settings.isBookmarked('surah:1'), false);
  assert.ok(saved >= 4);
});

test('DataTransfer.create: exportCSVData formats sorted daily rows cleanly', () => {
  const win = loadModuleWindow('core/data-transfer.js');
  const state = {
    log: {
      '2026-12-29': { p: { fajr: true, dhuhr: 'qada', asr: true }, d: { charity: 1, quran: 1 } },
      '2026-12-28': { p: { fajr: true }, d: {} }
    },
    fastingDays: { '2026-12-29': true }
  };
  const transfer = win.DataTransfer.create({
    window: {},
    document: null,
    getState: () => state
  });

  const csv = transfer.exportCSVData();
  const lines = csv.split('\n');
  assert.deepEqual(lines, [
    'date,prayers_done,prayers_qada,dhikr_count,fasted',
    '2026-12-28,1,0,0,0',
    '2026-12-29,2,1,2,1'
  ]);
});

test('InfoModals.create: renderQadaVerseHtml filters surah/ayah and escapes HTML', () => {
  const win = loadModuleWindow('core/info-modals.js');
  const modals = win.InfoModals.create({
    window: {},
    document: null,
    escapeHTML: (s) => String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;')
  });

  const pool = [
    { source: 'Quran 112:1', arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ', roman: 'Qul huwa Allahu ahad', english: 'Say: He is <Allah>, the One.' },
    { source: 'Quran 112:2', arabic: 'اللَّهُ الصَّمَدُ', english: 'Allah, the Eternal Refuge.' },
    { source: 'Quran 113:1', arabic: 'قُلْ أَعُوذُ', english: 'Say: I seek refuge.' }
  ];

  const fullSurah = modals.renderQadaVerseHtml(pool, 112, null);
  assert.ok(fullSurah.includes('&lt;Allah&gt;'));
  assert.ok(fullSurah.includes('(1)') && fullSurah.includes('(2)'));
  assert.ok(!fullSurah.includes('seek refuge'));

  const singleAyah = modals.renderQadaVerseHtml(pool, 112, 2);
  assert.ok(singleAyah.includes('Eternal Refuge'));
  assert.ok(!singleAyah.includes('Qul huwa'));
});
