'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadFile } = require('./helpers/load.js');

const ROOT = path.join(__dirname, '..');

function loadSections() {
  return loadFile(path.join(ROOT, 'data', 'panel-sections.js'), {}).window.PANEL_SECTIONS;
}

test('PANEL_SECTIONS covers every streamlined 5-tab section', () => {
  const s = loadSections();
  assert.deepEqual(Object.keys(s), ['home', 'quests', 'worship', 'knowledge', 'profile']);
  for (const key of Object.keys(s)) {
    assert.ok(Array.isArray(s[key]) && s[key].length > 0, 'missing section: ' + key);
  }
  const allPanels = Object.values(s).flat();
  assert.strictEqual(allPanels.length, 17, 'expected 17 streamlined panels across 5 sections');
});

test('every listed panel id exists in index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const s = loadSections();
  const missing = [];
  for (const key of Object.keys(s)) {
    for (const p of s[key]) {
      if (!html.includes(`id="${p}"`)) missing.push(key + ':' + p);
    }
  }
  assert.deepEqual(missing, [], 'panels referenced but not in index.html: ' + missing.join(', '));
});

test('tabs.js consumes PANEL_SECTIONS and no second literal map remains', () => {
  const src = fs.readFileSync(path.join(ROOT, 'core', 'tabs.js'), 'utf8');
  assert.ok(src.includes('PANEL_SECTIONS'), 'tabs.js must use PANEL_SECTIONS');
  assert.ok(!/var\s+panelLookup/.test(src), 'inline panelLookup literal must be deleted');
  assert.ok(!/var sections = \{/.test(src), 'local sections literal must be deleted');
});

test('streamlined 15-panel shell & merged areas exist; retired panels gone', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const p of [
    'panel-today', 'panel-journeys',
    'panel-dhikr', 'panel-morning', 'panel-evening', 'panel-duas', 'panel-situational',
    'panel-quran', 'panel-hadith', 'panel-fasting', 'panel-charity', 'panel-memorization',
    'panel-knowledge', 'panel-overview', 'panel-trophies', 'panel-stats', 'panel-settings'
  ]) {
    assert.ok(html.includes(`id="${p}"`), 'missing ' + p);
  }
  assert.ok(html.includes('id="charityArea"') && html.includes('id="zakatcalcArea"') && html.includes('id="financeArea"'), 'charity/finance/zakat merged');
  assert.ok(html.includes('id="knowledgeLibraryArea"'), 'knowledgeLibraryArea missing');
  assert.ok(html.includes('id="overviewArea"'), 'overviewArea missing');
  for (const retired of [
    'panel-rewards', 'panel-growth', 'section-library', 'panel-purification',
    'panel-technology', 'panel-battles', 'panel-healthlog', 'panel-gallery', 'panel-goals'
  ]) {
    assert.ok(!html.includes(`id="${retired}"`), 'retired ' + retired + ' still present');
  }
});
