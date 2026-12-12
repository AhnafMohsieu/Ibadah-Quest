'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeEl(id) {
  return {
    id: id || '',
    innerHTML: '',
    textContent: '',
    value: '',
    classList: { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false },
    style: {},
    dataset: {},
    setAttribute: () => {},
    removeAttribute: () => {},
    scrollIntoView: () => {},
    focus: () => {},
    querySelector: () => null,
    querySelectorAll: () => []
  };
}

function createHarness(overrides) {
  const area = makeEl('knowledgeLibraryArea');
  const tafsirBrowser = makeEl('tafsirBrowser');
  const searchInput = makeEl('iqKnowSearchInput');
  const elements = {
    knowledgeLibraryArea: area,
    tafsirBrowser: tafsirBrowser,
    iqKnowSearchInput: searchInput
  };
  let tafsirBrowserCalls = 0;
  const xpCalls = [];

  const win = {
    S: { quranLastRead: { surah: 18 } },
    QURAN_SURAHS: [{ n: 18, en: 'Al-Kahf', ar: 'الكهف' }],
    TAFSIR_POOL: [{ title: 'Surah Al-Fatiha', desc: 'The Opening <script>alert(1)</script>', source: 'Ibn Kathir' }],
    HADITHS: [{ title: 'Actions by Intentions', arabic: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ', desc: 'Narrated Umar ibn al-Khattab', source: 'Sahih al-Bukhari' }],
    SUNNAH_POOL: [{ cat: 'Morning', text: 'Smile at your brother', source: 'Tirmidhi' }],
    FIQH_POOL: [{ cat: 'Prayer', title: 'Ruku Ruling', desc: 'Bow with calmness', source: 'Fiqh al-Sunnah' }],
    AQEEDAH_POOL: [{ title: 'Tawhid al-Rububiyyah', desc: 'Oneness of Lordship <img src=x onerror=alert(2)>', source: 'Aqeedah' }],
    SEERAH_POOL: [{ title: 'Birth of the Prophet', desc: 'Year of the Elephant', source: 'Ar-Raheeq al-Makhtum' }],
    NAMES: [
      { name: 'Ar-Rahman', arabic: 'الرَّحْمٰنُ', desc: 'The Most Merciful' },
      { name: 'Ar-Raheem', arabic: 'الرَّحِيْمُ', desc: 'The Especially Merciful' }
    ],
    PROPHETS_POOL: [
      { name: 'Adam', arabic: 'آدَم', desc: 'The first Prophet' }
    ],
    SAHABA_POOL: [{ title: 'Abu Bakr as-Siddiq', desc: 'The closest companion' }],
    NEW_POOLS: {
      purification: [{ title: 'Conditions of Wudu', desc: 'Washing face, arms, wiping head, feet', source: 'Fiqh of Taharah' }],
      salahrules: [{ title: 'Pillars of Salah', desc: 'Takbir, standing, Al-Fatiha', source: 'Fiqh of Salah' }]
    },
    escapeHTML: (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch])),
    t: (s) => String(s),
    iqIcon: (name) => `<i data-icon="${name}"></i>`,
    iqFormatNum: (n) => String(n),
    renderTafsirBrowser: () => { tafsirBrowserCalls++; },
    grantDailyXp: (amt, key) => { xpCalls.push({ amt, key }); },
    _knowledgeCat: 'tafsir',
    _knowledgeTopic: null
  };
  Object.assign(win, overrides || {});

  const sandbox = {
    window: win,
    document: {
      getElementById: (id) => elements[id] || null,
      querySelector: () => null,
      querySelectorAll: () => []
    },
    S: win.S,
    console,
    Math,
    Object,
    Array,
    String,
    Number,
    RegExp,
    JSON
  };
  win.document = sandbox.document;
  const code = fs.readFileSync(path.join(__dirname, '..', 'features', 'knowledge-library.js'), 'utf8');
  vm.runInNewContext(code, sandbox, { filename: 'features/knowledge-library.js' });

  return {
    win,
    area,
    elements,
    getTafsirBrowserCalls: () => tafsirBrowserCalls,
    xpCalls
  };
}

test('renderKnowledgeLibrary switches between tafsir, fiqh, heart, seerah with 4-tab switcher, hero, and module cards', () => {
  const { win, area, getTafsirBrowserCalls } = createHarness();

  win.renderKnowledgeLibrary('tafsir');
  assert.ok(area.innerHTML.includes('iq-single-switcher'), 'must render single-row switcher');
  assert.ok((area.innerHTML.includes("Qur'an") || area.innerHTML.includes('Qur&#39;an')) && area.innerHTML.includes('Fiqh') && area.innerHTML.includes('Heart') && area.innerHTML.includes('Seerah'), 'must have all 4 category tabs');
  assert.ok(area.innerHTML.includes('hero-knowledge-library.jpg'), 'tafsir must render featured hero image');
  assert.ok(area.innerHTML.includes('Al-Kahf'), 'tafsir hero must show last-read surah');
  assert.ok(area.innerHTML.includes('+30 XP'), 'tafsir hero must show +30 XP');
  assert.ok(area.innerHTML.includes('id="tafsirBrowser"'), 'tafsir must include #tafsirBrowser');
  assert.strictEqual(getTafsirBrowserCalls(), 1, 'tafsir must call window.renderTafsirBrowser()');
  assert.ok(area.innerHTML.includes('40 Hadith Nawawi'), 'tafsir quick access must include 40 Hadith Nawawi');
  assert.ok(area.innerHTML.includes('99 Names of Allah'), 'tafsir quick access must include 99 Names of Allah');

  win.renderKnowledgeLibrary('fiqh');
  assert.ok(area.innerHTML.includes('Pillars of Salah &amp; Wudu') || area.innerHTML.includes('Pillars of Salah & Wudu'), 'fiqh must render featured Salah & Wudu hero card');
  assert.ok(area.innerHTML.includes('iq-hero-emerald-card'), 'fiqh must use emerald hero card');
  assert.ok(area.innerHTML.includes('Aqeedah'), 'fiqh must include Aqeedah module card');

  win.renderKnowledgeLibrary('heart');
  for (const label of ['40 Hadith Nawawi', '99 Names of Allah', 'Prophetic Ways', 'Virtues', 'Vices &amp; Repentance', 'Family Life', 'Community', 'Wellness']) {
    assert.ok(area.innerHTML.includes(label) || area.innerHTML.includes(label.replace('&amp;', '&')), 'heart must include ' + label);
  }

  win.renderKnowledgeLibrary('seerah');
  for (const label of ['Prophetic Seerah', 'Stories of the Prophets', 'Inspiring Stories', 'Companions', 'Great Women', 'Scholars', 'Hereafter', 'Paradise', 'Hellfire', 'The Grave', 'Signs of Qiyamah']) {
    assert.ok(area.innerHTML.includes(label), 'seerah must include ' + label);
  }
});

test('searchKnowledgeLibrary searches across loaded pools including NEW_POOLS and renders clickable result cards', () => {
  const { win, area } = createHarness();
  win.renderKnowledgeLibrary('tafsir');

  win.searchKnowledgeLibrary('Intentions');
  assert.ok(area.innerHTML.includes('Actions by Intentions'), 'search must match HADITHS entry');
  assert.ok(area.innerHTML.includes("openKnowledgeTopic('40_hadith')") || area.innerHTML.includes('openKnowledgeTopic(&quot;40_hadith&quot;)'), 'search result must link to openKnowledgeTopic');

  win.searchKnowledgeLibrary('Tayammum'.toLowerCase());
  assert.ok(area.innerHTML.includes('No matching knowledge') || area.innerHTML.includes('Conditions of Wudu') === false);

  win.searchKnowledgeLibrary('Conditions of Wudu');
  assert.ok(area.innerHTML.includes('Conditions of Wudu'), 'search must match NEW_POOLS.purification entry');
  assert.ok(area.innerHTML.includes('purification'), 'search result must reference purification topic');
});

test('openKnowledgeTopic renders entries safely with escapeHTML, back button, +2 XP hook, and grid layout for names_99/prophets', () => {
  const { win, area } = createHarness();

  win.openKnowledgeTopic('40_hadith');
  assert.ok(area.innerHTML.includes('← Back') || area.innerHTML.includes('Back'), 'topic reader must include Back button');
  assert.ok(area.innerHTML.includes('Actions by Intentions'), '40_hadith must render hadith entry');
  assert.ok(area.innerHTML.includes("grantDailyXp(2,'read|40_hadith|0')") || area.innerHTML.includes("grantDailyXp(2, 'read|40_hadith|0')"), 'entry must include +2 XP reading award');

  win.openKnowledgeTopic('aqeedah');
  assert.ok(!area.innerHTML.includes('<img src=x onerror=alert(2)>'), 'must escape HTML in topic entries');
  assert.ok(area.innerHTML.includes('&lt;img src=x onerror=alert(2)&gt;'), 'escaped HTML should be present');

  win.openKnowledgeTopic('names_99');
  assert.ok(area.innerHTML.includes('iq-names-grid'), 'names_99 must render in grid format');
  assert.ok(area.innerHTML.includes('Ar-Rahman'), 'names_99 must render name entries');

  win.openKnowledgeTopic('prophets');
  assert.ok(area.innerHTML.includes('iq-names-grid'), 'prophets must render in grid format');
  assert.ok(area.innerHTML.includes('Adam'), 'prophets must render prophet entries');

  win.openKnowledgeTopic('purification');
  assert.ok(area.innerHTML.includes('Conditions of Wudu'), 'purification must read from NEW_POOLS');

  win.openKnowledgeTopic('seerah');
  assert.ok(area.innerHTML.includes('Birth of the Prophet'), 'seerah must render SEERAH_POOL');

  win.closeKnowledgeTopic();
  assert.ok(area.innerHTML.includes('iq-single-switcher'), 'closeKnowledgeTopic must return to category view');
});

test('renderKnowledgeLibrary honors rawTabId legacy alias to open topic inline', () => {
  const { win, area } = createHarness();
  win.renderKnowledgeLibrary('seerah', 'sahaba');
  assert.ok(area.innerHTML.includes('Abu Bakr as-Siddiq'), 'sahaba alias must open Sahabah topic inline');
  assert.ok(area.innerHTML.includes('Back'), 'alias topic view must include Back button');
});

test('knowledge-library.js exports required globals', () => {
  const { win } = createHarness();
  assert.strictEqual(typeof win.renderKnowledgeLibrary, 'function');
  assert.strictEqual(typeof win.openKnowledgeTopic, 'function');
  assert.strictEqual(typeof win.closeKnowledgeTopic, 'function');
  assert.strictEqual(typeof win.searchKnowledgeLibrary, 'function');
});

test('openKnowledgeTopic lazy-loads 40_hadith via ensureHadithLoaded with in-flight guard and re-renders', async () => {
  let calls = 0;
  let resolveLoad;
  const { win, area } = createHarness({
    HADITHS: [],
    ensureHadithLoaded: () => {
      calls++;
      return new Promise((resolve) => { resolveLoad = resolve; });
    }
  });

  win.openKnowledgeTopic('40_hadith');
  win.openKnowledgeTopic('40_hadith');
  assert.strictEqual(calls, 1, 'ensureHadithLoaded must be called once while in-flight');
  assert.ok(area.innerHTML.includes('loading or not yet available'), 'shows loading placeholder initially');

  win.HADITHS = [{ title: 'Loaded Hadith 1', desc: 'Actions are judged by intentions' }];
  resolveLoad();
  await Promise.resolve();
  await Promise.resolve();

  assert.ok(area.innerHTML.includes('Loaded Hadith 1'), 'must re-render entries after ensureHadithLoaded resolves');
});

test('openKnowledgeTopic lazy-loads pool topics via ensurePoolsForTab and re-renders', async () => {
  const calledWith = [];
  let resolveLoad;
  const { win, area } = createHarness({
    NEW_POOLS: {},
    ensurePoolsForTab: (tabId) => {
      calledWith.push(tabId);
      return new Promise((resolve) => { resolveLoad = resolve; });
    }
  });

  win.openKnowledgeTopic('salahrules');
  assert.deepStrictEqual(calledWith, ['salahrules'], 'must call ensurePoolsForTab with topic id');
  assert.ok(area.innerHTML.includes('loading or not yet available'), 'shows loading placeholder initially');

  win.NEW_POOLS.salahrules = [{ title: 'Loaded Salah Pillar', desc: 'Opening Takbir' }];
  resolveLoad();
  await Promise.resolve();
  await Promise.resolve();

  assert.ok(area.innerHTML.includes('Loaded Salah Pillar'), 'must re-render entries after ensurePoolsForTab resolves');
});
