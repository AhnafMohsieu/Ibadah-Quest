'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const { loadFile } = require('./helpers/load.js');

function loadGroups() {
  const sb = loadFile(path.join(__dirname, '..', 'data', 'tab-groups.js'), {});
  return sb.window.TAB_GROUPS;
}

const KNOWLEDGE_FILTER_TABS = new Set(['tafsir', 'fiqh', 'heart', 'seerah']);

test('5-pillar navigation structure declares ibadah, quests, worship, knowledge, profile_main', () => {
  const g = loadGroups();
  assert.deepEqual(Object.keys(g), ['ibadah', 'quests', 'worship', 'knowledge', 'profile_main']);
  assert.ok(!g.library, 'library pillar removed');
  assert.ok(!g.names_main, 'names folded into knowledge');
});

test('profile_main group is declared in data with overview, trophies, stats, settings in order', () => {
  const g = loadGroups();
  assert.ok(Array.isArray(g.profile_main), 'profile_main must exist in data/tab-groups.js');
  assert.deepEqual(
    g.profile_main.map(t => t.id),
    ['overview', 'trophies', 'stats', 'settings']
  );
  g.profile_main.forEach(t => {
    assert.ok(t.label && t.icon, 'each entry needs icon+label: ' + JSON.stringify(t));
  });
});

test('worship and quests groups declare the streamlined core tabs', () => {
  const g = loadGroups();
  assert.deepEqual(g.ibadah.map(t => t.id), ['today']);
  assert.deepEqual(g.quests.map(t => t.id), ['journeys']);
  assert.deepEqual(g.worship.map(t => t.id), ['dhikr', 'morning', 'quran', 'hadith', 'fasting', 'charity', 'memorization']);
});

test('every declared tab id in TAB_GROUPS maps to a panel in index.html', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const g = loadGroups();
  for (const cat of Object.keys(g)) {
    g[cat].forEach(item => {
      const targetPanel = KNOWLEDGE_FILTER_TABS.has(item.id) ? 'panel-knowledge' : `panel-${item.id}`;
      assert.ok(html.includes(`id="${targetPanel}"`), `missing ${targetPanel} for tab ${item.id}`);
    });
  }
});

test('knowledge group holds the 4 filter tabs for the unified Knowledge Library', () => {
  const g = loadGroups();
  assert.deepEqual(
    g.knowledge.map(t => t.id),
    ['tafsir', 'fiqh', 'heart', 'seerah']
  );
});
