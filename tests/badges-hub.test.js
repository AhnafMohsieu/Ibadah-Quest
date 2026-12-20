'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function loadBadgesContext(opts) {
  const options = opts || {};
  const areas = {
    overviewArea: { innerHTML: '' },
    achArea: { innerHTML: '' },
    statsArea: { innerHTML: '' },
    calArea: { innerHTML: '' },
    statArea: { innerHTML: '' },
    gardenArea: { innerHTML: '' },
    dhikrCounterArea: { innerHTML: '' },
    duaArea: { innerHTML: '' }
  };
  const clickListeners = [];
  const activateCalls = [];
  let gardenCalled = 0;

  const S = {
    lv: 4,
    xp: 420,
    tp: 25,
    cs: 6,
    bs: 10,
    pd: 3,
    tq: 12,
    td: { charity: 2 },
    ua: { a1: 1 },
    featuredAchievements: [],
    graceMode: true,
    enabledModules: { fasting: true, charity: true, memorization: true },
    lang: 'en',
    theme: 'light',
    numerals: 'auto',
    bnTermMode: 'namaz',
    scriptScale: 1,
    hijriOffset: 0,
    seasonalAccent: false,
    soundEnabled: false,
    notificationsEnabled: false,
    notificationSettings: { prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, quietStart: '22:30', quietEnd: '04:30', quietEnabled: true },
    log: {},
    dhikrStats: { daily: {} },
    dailyChallengeGoals: { dhikr: 500, quranMinutes: 20 }
  };

  const sandbox = {
    S,
    currentUser: 'default',
    ACHS: [
      { id: 'a1', name: 'First Step', desc: 'Log 1 prayer', tier: 'bronze' },
      { id: 'a2', name: 'Consistent', desc: '7 day streak', tier: 'silver' }
    ],
    DUA_POOL: [],
    WEEKDAYS_EN: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    WEEKDAYS_AR: ['', '', '', '', '', '', ''],
    WEEKDAYS_ROM: ['', '', '', '', '', '', ''],
    HIJRI_MONTHS_AR: ['Muharram'],
    calViewYear: 2026,
    calViewMonth: 11,
    calViewHijriM: 1,
    calViewHijriY: 1448,
    iqIcon: (name) => `<i data-icon="${name}"></i>`,
    escapeHTML: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    t: (s) => s,
    lvFrom: () => 4,
    lvTitle: () => 'Seeker',
    xpFor: (lv) => lv * 100,
    today: (d) => {
      const dt = d || new Date();
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    },
    gregorianToHijri: () => ({ day: 1, month: 1, year: 1448 }),
    saveState: () => {},
    loadState: () => S,
    toast: () => {},
    localStorage: {
      _data: {},
      getItem(k) { return Object.prototype.hasOwnProperty.call(this._data, k) ? this._data[k] : null; },
      setItem(k, v) { this._data[k] = String(v); },
      removeItem(k) { delete this._data[k]; }
    },
    document: {
      body: { classList: { remove() {}, add() {} } },
      getElementById: (id) => (Object.prototype.hasOwnProperty.call(areas, id) ? areas[id] : null),
      querySelectorAll: () => [],
      addEventListener: (ev, fn) => { if (ev === 'click') clickListeners.push(fn); }
    },
    CloudSync: {
      getStatus: () => ({ user: { email: 'user@example.com' }, syncState: 'synced' })
    },
    getPrayerSettings: () => ({ label: 'Dhaka', asrSchool: 'hanafi' }),
    gardenStage: () => ({ name: 'Sapling', stage: 3, icon: 'sprout', xpPct: 0.4, xpForNext: 500 }),
    renderGarden: () => { gardenCalled++; },
    resetGardenCount: () => { gardenCalled = 0; },
    renderAchievementShowcase: () => {},
    activateTab: (tab) => { activateCalls.push(tab); },
    console,
    setTimeout,
    clearTimeout,
    Promise
  };

  if (options.omitSecondaryAreas) {
    delete areas.calArea;
    delete areas.statArea;
    delete areas.gardenArea;
  }

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const staticCode = fs.readFileSync(path.join(ROOT, 'core', 'static.js'), 'utf8');
  const dynamicCode = fs.readFileSync(path.join(ROOT, 'core', 'dynamic.js'), 'utf8');
  const quranCode = fs.readFileSync(path.join(ROOT, 'core', 'render-quran.js'), 'utf8');
  const hadithCode = fs.readFileSync(path.join(ROOT, 'core', 'render-hadith.js'), 'utf8');
  const actionsCode = fs.readFileSync(path.join(ROOT, 'core', 'actions.js'), 'utf8');

  vm.runInNewContext(staticCode, sandbox);
  vm.runInNewContext(dynamicCode, sandbox);
  vm.runInNewContext(quranCode, sandbox);
  vm.runInNewContext(hadithCode, sandbox);
  vm.runInNewContext(actionsCode, sandbox);

  return {
    sb: sandbox,
    areas,
    clickListeners,
    activateCalls,
    resetGardenCount: () => { gardenCalled = 0; },
    getGardenCalled: () => gardenCalled
  };
}

test('getBadgesSwitcherHtml renders Overview, Badges, and Analytics with correct active state', () => {
  const { sb } = loadBadgesContext();
  const ovHtml = sb.window.getBadgesSwitcherHtml('overview');
  assert.ok(ovHtml.includes('iq-single-switcher'), 'switcher container class missing');
  assert.ok(ovHtml.includes('data-action="switch-tab"'), 'data-action="switch-tab" missing');
  assert.ok(ovHtml.includes('data-tab="overview"') && ovHtml.includes('data-tab="trophies"') && ovHtml.includes('data-tab="stats"'));
  assert.ok(/class="iq-single-switcher-tab is-active"[^>]*data-tab="overview"/.test(ovHtml), 'overview tab should be active');

  const trHtml = sb.window.getBadgesSwitcherHtml('trophies');
  assert.ok(/class="iq-single-switcher-tab is-active"[^>]*data-tab="trophies"/.test(trHtml), 'trophies tab should be active');

  const stHtml = sb.window.getBadgesSwitcherHtml('stats');
  assert.ok(/class="iq-single-switcher-tab is-active"[^>]*data-tab="stats"/.test(stHtml), 'stats tab should be active');
});

test('renderOverview renders switcher, streak/grace, garden/calendar summary, module toggles, and settings hub', () => {
  const { sb, areas, getGardenCalled, resetGardenCount } = loadBadgesContext();
  resetGardenCount();
  sb.window.renderOverview();
  const html = areas.overviewArea.innerHTML;

  assert.ok(html.includes('data-tab="overview"') && html.includes('is-active'), 'Overview switcher active');
  assert.ok(html.includes('Progress &amp; Badges') || html.includes('Progress & Badges'), 'Progress & Badges header missing');
  assert.ok(html.includes('6-Day Streak') && html.includes('Grace Mode'), 'Streak & Grace Mode card missing');
  assert.ok(html.includes('Spiritual Garden &amp; Monthly Calendar') || html.includes('Spiritual Garden & Monthly Calendar'), 'Garden & Calendar summary missing');
  assert.ok(html.includes('Customize Worship Modules'), 'Customize Worship Modules section missing');
  assert.ok(html.includes('data-action="toggle-worship-module"') && html.includes('data-module="fasting"'), 'Fasting toggle missing');
  assert.ok(!html.includes('data-module="charity"') && !html.includes('data-module="memorization"'), 'removed modules stay omitted');

  // Settings & Account Hub controls
  assert.ok(html.includes('Settings &amp; Account Hub') || html.includes('Settings & Account Hub'), 'Settings & Account Hub heading missing');
  assert.ok(html.includes('user@example.com') && html.includes('Online · Saved'), 'Cloud Sync identity/status missing');
  assert.ok(html.includes('App.syncNow') && html.includes('App.logout'), 'Cloud Sync controls missing');
  assert.ok(html.includes("App.iqSetTheme('light')") && html.includes("App.iqSetTheme('dark')") && html.includes("App.iqSetTheme('night')"), 'Theme controls missing');
  assert.ok(html.includes("App.iqSetLanguage('en')") && html.includes("App.iqSetLanguage('bn')") && html.includes("App.iqSetLanguage('ar')"), 'Language controls missing');
  assert.ok(html.includes('App.openPrayerQiblaSheet'), 'Prayer Calculation Settings trigger missing');
  assert.ok(html.includes('App.exportData()') && html.includes('App.importData()'), 'Backup export/import controls missing');
  assert.ok(html.includes('App.toggleNotifications()'), 'Notifications control missing');
  assert.ok(html.includes('App.openSecuritySettings()'), 'App PIN Lock control missing');

  // Garden and Calendar renderers called
  assert.strictEqual(getGardenCalled(), 1, 'renderGarden should be invoked by renderOverview');
  assert.ok(areas.calArea.innerHTML.includes('cal-grid'), 'Calendar should render into calArea');
});

test('renderOverview works cleanly when secondary areas (#calArea, #statArea) are absent', () => {
  const { sb, areas } = loadBadgesContext({ omitSecondaryAreas: true });
  assert.doesNotThrow(() => sb.window.renderOverview());
  assert.ok(areas.overviewArea.innerHTML.includes('Progress &amp; Badges'));
  assert.doesNotThrow(() => sb.window.renderProfile());
});

test('renderAch and renderStats include the unified 3-tab switcher at the top', () => {
  const { sb, areas } = loadBadgesContext();
  sb.window.renderAch();
  assert.ok(areas.achArea.innerHTML.startsWith('<div class="iq-single-switcher"'), 'renderAch should start with switcher');
  assert.ok(/class="iq-single-switcher-tab is-active"[^>]*data-tab="trophies"/.test(areas.achArea.innerHTML), 'trophies tab active in renderAch');
  assert.ok(areas.achArea.innerHTML.includes('Trophy Cabinet'), 'Trophy Cabinet preserved');

  sb.window.renderStats();
  assert.ok(areas.statsArea.innerHTML.startsWith('<div class="iq-single-switcher"'), 'renderStats should start with switcher');
  assert.ok(/class="iq-single-switcher-tab is-active"[^>]*data-tab="stats"/.test(areas.statsArea.innerHTML), 'stats tab active in renderStats');
  assert.ok(areas.statsArea.innerHTML.includes('Weekly Breakdown'), 'Analytics Weekly Breakdown preserved');
});

test('delegated click actions toggle worship modules and switch tabs from Overview', () => {
  const { sb, areas, clickListeners, activateCalls } = loadBadgesContext();
  assert.ok(clickListeners.length >= 1, 'actions.js should register delegated click listener');
  const dispatchClick = (ev) => { clickListeners.forEach((fn) => fn(ev)); };

  // Toggle fasting module off via data-action="toggle-worship-module"
  assert.strictEqual(sb.window.isWorshipModuleEnabled('fasting'), true);
  const modBtn = {
    getAttribute: (k) => (k === 'data-action' ? 'toggle-worship-module' : (k === 'data-module' ? 'fasting' : null))
  };
  dispatchClick({ target: { closest: () => modBtn } });
  assert.strictEqual(sb.window.isWorshipModuleEnabled('fasting'), false);
  assert.ok(/data-module="fasting"/.test(areas.overviewArea.innerHTML));
  assert.ok(/aria-checked="false"[^>]*data-module="fasting"/.test(areas.overviewArea.innerHTML), 'Overview should re-render with updated aria-checked');

  // Switch tab via data-action="switch-tab"
  const tabBtn = {
    getAttribute: (k) => (k === 'data-action' ? 'switch-tab' : (k === 'data-tab' ? 'trophies' : null))
  };
  dispatchClick({ target: { closest: () => tabBtn } });
  assert.deepStrictEqual(activateCalls, ['trophies']);
});
