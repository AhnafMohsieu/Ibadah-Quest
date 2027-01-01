'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const tabGroupsSrc = fs.readFileSync(path.join(root, 'data', 'tab-groups.js'), 'utf8');
const panelSectionsSrc = fs.readFileSync(path.join(root, 'data', 'panel-sections.js'), 'utf8');
const tabsSrc = fs.readFileSync(path.join(root, 'core', 'tabs.js'), 'utf8');

function createTabSandbox(options = {}) {
  const dom = {
    attributes: {},
    panels: {},
    knowledgeCalls: [],
    prayerSheetCalls: 0
  };

  const makeMockEl = (tag, dataTab, dataCat) => ({
    tagName: tag.toUpperCase(),
    dataset: {},
    classList: {
      _classes: new Set(),
      add: function(c) { this._classes.add(c); },
      remove: function(c) { this._classes.delete(c); },
      toggle: function(c, v) { if (v) this._classes.add(c); else this._classes.delete(c); },
      contains: function(c) { return this._classes.has(c); }
    },
    getAttribute: (attr) => {
      if (attr === 'data-tab') return dataTab || null;
      if (attr === 'data-cat') return dataCat || null;
      return null;
    },
    setAttribute: () => {},
    removeAttribute: () => {},
    style: {},
    innerHTML: '',
    textContent: ''
  });

  if (options.withKnowledgePanel !== false) {
    dom.panels['panel-knowledge'] = makeMockEl('div', 'knowledge');
  }

  const sandbox = {
    window: {},
    console,
    iqIcon: () => '★',
    t: (k) => k,
    S: { lastCat: 'ibadah', lastSub: 'today' },
    saveState: () => {},
    renderKnowledgeLibrary: (cat, raw) => {
      dom.knowledgeCalls.push({ cat, raw });
    },
    openPrayerQiblaSheet: () => {
      dom.prayerSheetCalls += 1;
    },
    document: {
      body: {
        setAttribute: (k, v) => { dom.attributes[k] = v; },
        getAttribute: (k) => dom.attributes[k]
      },
      getElementById: (id) => {
        if (options.missingPanels && options.missingPanels.has(id)) return null;
        if (!dom.panels[id]) dom.panels[id] = makeMockEl('div', id.replace('panel-', ''));
        return dom.panels[id];
      },
      querySelector: (sel) => {
        if (sel === '.bnav-btn.active') return makeMockEl('button', null, dom.attributes['data-active-segment'] || 'ibadah');
        return makeMockEl('div');
      },
      querySelectorAll: (sel) => {
        if (sel.includes('.tab-panel')) return Object.values(dom.panels);
        return [];
      },
      addEventListener: () => {},
      removeEventListener: () => {}
    },
    history: { pushState: () => {} }
  };
  sandbox.window = sandbox;

  vm.runInNewContext(tabGroupsSrc, sandbox);
  sandbox.window.TAB_GROUPS = sandbox.TAB_GROUPS;
  vm.runInNewContext(panelSectionsSrc, sandbox);
  vm.runInNewContext(tabsSrc, sandbox);

  return { sandbox, dom };
}

test('5-section routing: ibadah, quests, worship, knowledge, profile_main via switchCategory', () => {
  const { sandbox, dom } = createTabSandbox();
  const expectedFirst = {
    ibadah: 'today',
    quests: 'journeys',
    worship: 'dhikr',
    knowledge: 'tafsir',
    profile_main: 'overview'
  };
  for (const [cat, firstTab] of Object.entries(expectedFirst)) {
    sandbox.window.switchCategory(cat);
    assert.strictEqual(sandbox.S.lastCat, cat);
    assert.strictEqual(sandbox.S.lastSub, firstTab);
    assert.strictEqual(dom.attributes['data-active-segment'], cat);
    assert.strictEqual(dom.attributes['data-active-tab'], firstTab);
  }
});

test('cross-category tab routing: switching to quran routes to worship segment', () => {
  const { sandbox, dom } = createTabSandbox();
  sandbox.window.activateTab('quran');
  assert.strictEqual(sandbox.S.lastCat, 'worship');
  assert.strictEqual(dom.attributes['data-active-segment'], 'worship');
  assert.strictEqual(dom.attributes['data-active-tab'], 'quran');
});

test('knowledge routing: tafsir, fiqh, heart, seerah activate panel-knowledge and call renderKnowledgeLibrary', () => {
  const { sandbox, dom } = createTabSandbox();
  for (const cat of ['tafsir', 'fiqh', 'heart', 'seerah']) {
    sandbox.window.activateTab(cat);
    assert.strictEqual(sandbox.S.lastCat, 'knowledge');
    assert.strictEqual(dom.attributes['data-active-segment'], 'knowledge');
    assert.strictEqual(dom.attributes['data-active-tab'], cat);
    assert.ok(dom.panels['panel-knowledge'].classList.contains('active'));
  }
  assert.deepStrictEqual(
    dom.knowledgeCalls.map(c => c.cat),
    ['tafsir', 'fiqh', 'heart', 'seerah']
  );
});

test('knowledge routing falls back to panel-<tabId> when panel-knowledge does not exist yet', () => {
  const { sandbox, dom } = createTabSandbox({
    withKnowledgePanel: false,
    missingPanels: new Set(['panel-knowledge'])
  });
  sandbox.window.activateTab('fiqh');
  assert.strictEqual(sandbox.S.lastCat, 'knowledge');
  assert.ok(dom.panels['panel-fiqh'].classList.contains('active'));
});

test('legacy knowledge aliases redirect to heart, fiqh, or seerah and pass rawTabId', () => {
  const { sandbox, dom } = createTabSandbox();
  sandbox.window.activateTab('hadith');
  assert.strictEqual(sandbox.S.lastSub, 'hadith');
  assert.strictEqual(sandbox.S.lastCat, 'worship');
  assert.strictEqual(dom.attributes['data-active-segment'], 'worship');
  assert.strictEqual(dom.attributes['data-active-tab'], 'hadith');

  sandbox.window.activateTab('sunnahs');
  assert.strictEqual(sandbox.S.lastSub, 'heart');
  assert.strictEqual(sandbox.S.lastCat, 'knowledge');
  assert.strictEqual(dom.attributes['data-active-segment'], 'knowledge');
  assert.strictEqual(dom.attributes['data-active-tab'], 'heart');

  sandbox.window.activateTab('allah_names');
  assert.strictEqual(sandbox.S.lastSub, 'heart');
  assert.strictEqual(sandbox.S.lastCat, 'knowledge');
  assert.strictEqual(dom.attributes['data-active-tab'], 'heart');

  sandbox.window.activateTab('aqeedah');
  assert.strictEqual(sandbox.S.lastSub, 'fiqh');
  assert.strictEqual(sandbox.S.lastCat, 'knowledge');

  sandbox.window.activateTab('stories');
  assert.strictEqual(sandbox.S.lastSub, 'seerah');
  assert.strictEqual(sandbox.S.lastCat, 'knowledge');

  assert.deepStrictEqual(dom.knowledgeCalls, [
    { cat: 'heart', raw: 'sunnahs' },
    { cat: 'heart', raw: 'allah_names' },
    { cat: 'fiqh', raw: 'aqeedah' },
    { cat: 'seerah', raw: 'stories' }
  ]);
});

test('legacy tab aliases redirect gracefully to consolidated tabs across sections', () => {
  const { sandbox, dom } = createTabSandbox();

  sandbox.window.activateTab('zakatcalc');
  assert.strictEqual(sandbox.S.lastSub, 'charity');
  assert.strictEqual(sandbox.S.lastCat, 'worship');
  assert.strictEqual(dom.attributes['data-active-segment'], 'worship');

  sandbox.window.activateTab('finance');
  assert.strictEqual(sandbox.S.lastSub, 'charity');
  assert.strictEqual(sandbox.S.lastCat, 'worship');

  sandbox.window.activateTab('memorization');
  assert.strictEqual(sandbox.S.lastSub, 'memorization');
  assert.strictEqual(sandbox.S.lastCat, 'worship');

  sandbox.window.activateTab('fasting');
  assert.strictEqual(sandbox.S.lastSub, 'fasting');
  assert.strictEqual(sandbox.S.lastCat, 'worship');

  sandbox.window.activateTab('rewards');
  assert.strictEqual(sandbox.S.lastSub, 'trophies');
  assert.strictEqual(sandbox.S.lastCat, 'profile_main');
  assert.strictEqual(dom.attributes['data-active-segment'], 'profile_main');

  sandbox.window.activateTab('profile');
  assert.strictEqual(sandbox.S.lastSub, 'overview');
  assert.strictEqual(sandbox.S.lastCat, 'profile_main');
  assert.strictEqual(dom.attributes['data-active-segment'], 'profile_main');

  sandbox.window.activateTab('quests');
  assert.strictEqual(sandbox.S.lastSub, 'journeys');
  assert.strictEqual(sandbox.S.lastCat, 'quests');
  assert.strictEqual(dom.attributes['data-active-segment'], 'quests');

  sandbox.window.activateTab('timer');
  assert.strictEqual(sandbox.S.lastSub, 'today');
  assert.strictEqual(sandbox.S.lastCat, 'ibadah');
  assert.strictEqual(dom.attributes['data-active-segment'], 'ibadah');
  assert.strictEqual(dom.prayerSheetCalls, 1);

  sandbox.window.activateTab('gratitude');
  assert.strictEqual(sandbox.S.lastSub, 'today');
  assert.strictEqual(sandbox.S.lastCat, 'ibadah');

  sandbox.window.activateTab('healthlog');
  assert.strictEqual(sandbox.S.lastSub, 'today');
  assert.strictEqual(sandbox.S.lastCat, 'ibadah');
});

test('cross-category tab routing: profile tabs route to profile_main and back to today routes to ibadah', () => {
  const { sandbox, dom } = createTabSandbox();
  sandbox.window.activateTab('trophies');
  assert.strictEqual(sandbox.S.lastCat, 'profile_main');
  assert.strictEqual(dom.attributes['data-active-segment'], 'profile_main');
  assert.strictEqual(dom.attributes['data-active-tab'], 'trophies');

  sandbox.window.activateTab('today');
  assert.strictEqual(sandbox.S.lastCat, 'ibadah');
  assert.strictEqual(dom.attributes['data-active-segment'], 'ibadah');
  assert.strictEqual(dom.attributes['data-active-tab'], 'today');
});

test('legacy category remapping works in switchCategory', () => {
  const { sandbox } = createTabSandbox();
  sandbox.window.switchCategory('library');
  assert.strictEqual(sandbox.S.lastCat, 'knowledge');
  assert.strictEqual(sandbox.S.lastSub, 'tafsir');

  sandbox.window.switchCategory('rewards');
  assert.strictEqual(sandbox.S.lastCat, 'profile_main');
  assert.strictEqual(sandbox.S.lastSub, 'overview');
});
