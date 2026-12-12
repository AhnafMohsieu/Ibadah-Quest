'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const vm = require('vm');

function loadSandbox(files, globals) {
  const sandbox = Object.assign({
    window: {},
    console,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }
  }, globals || {});
  for (const key of Object.keys(sandbox)) {
    if (key !== 'window' && typeof sandbox[key] !== 'undefined') {
      sandbox.window[key] = sandbox[key];
    }
  }
  for (const f of files) {
    const code = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    vm.runInNewContext(code, sandbox, { filename: f });
    if (sandbox.window) {
      for (const key of Object.keys(sandbox.window)) {
        sandbox[key] = sandbox.window[key];
      }
    }
  }
  return sandbox;
}

function today(d = new Date()) {
  return d.getFullYear() + '-' + (d.getMonth() + 1).toString().padStart(2, '0') + '-' + d.getDate().toString().padStart(2, '0');
}

function dateAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return today(d);
}

function setup() {
  const S = {
    log: {},
    tp: 0, td: {}, vc: {}, tj: 0, pd: 0, cs: 0, bs: 0, lad: today(),
    xp: 0, lv: 1, ua: {}, ur: {}, ab: null
  };
  S.log[today()] = { p: {}, d: {}, v: {} };
  function tlog() {
    const t = today();
    if (!S.log[t]) S.log[t] = { p: {}, d: {}, v: {} };
    return S.log[t];
  }
  const sandbox = loadSandbox(['core/xp.js', 'core/prayers.js'], {
    S,
    tlog,
    PRAYERS: [
      { id: 'fajr', xp: 70 },
      { id: 'dhuhr', xp: 50, fri: { xp: 100 } },
      { id: 'asr', xp: 40 },
      { id: 'maghrib', xp: 50 },
      { id: 'isha', xp: 60 }
    ],
    VOLUNTARY: [{ id: 'witr', xp: 45 }],
    DEEDS: [{ id: 'charity', xp: 35 }],
    today,
    lvFrom: () => 1,
    isFri: () => false,
    playSound: () => {},
    saveState: () => {},
    renderDynamic: () => {},
    markDirty: () => {},
    clearDirty: () => {},
    checkQ: () => {},
    checkA: () => {},
    checkCombo: () => {},
    checkSurpriseReward: () => {},
    checkMilestones: () => {},
    checkLevelUp: () => {}
  });
  sandbox.S = S;
  return sandbox;
}

function allPrayers() {
  return { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true };
}

test('toggleP: praying Fajr sets l.p.fajr = true, increases S.tp and S.xp', () => {
  const s = setup();
  s.toggleP('fajr');
  const l = s.S.log[today()];
  assert.strictEqual(l.p.fajr, true);
  assert.strictEqual(s.S.tp, 1);
  assert.strictEqual(s.S.xp, 70);
});

test('toggleP: unpraying Fajr sets l.p.fajr = false, decreases S.tp and S.xp', () => {
  const s = setup();
  s.toggleP('fajr');
  s.toggleP('fajr');
  const l = s.S.log[today()];
  assert.strictEqual(l.p.fajr, false);
  assert.strictEqual(s.S.tp, 0);
  assert.strictEqual(s.S.xp, 0);
});

test('toggleP: XP amount matches PRAYERS data', () => {
  const s = setup();
  s.toggleP('asr');
  assert.strictEqual(s.S.xp, 40);
  s.toggleP('asr');
  s.toggleP('isha');
  assert.strictEqual(s.S.xp, 60);
});

test('toggleP: Friday bonus for Dhuhr', () => {
  const s = setup();
  s.isFri = () => true;
  s.toggleP('dhuhr');
  assert.strictEqual(s.S.xp, 100);
  assert.strictEqual(s.S.tj, 1);
  s.toggleP('dhuhr');
  assert.strictEqual(s.S.xp, 0);
  assert.strictEqual(s.S.tj, 0);
});

test('togglePrayerQada: grants 1/4 integer XP (no fraction) and unlocks full XP after 3 Qul + 100 Istighfar + 10 Ayatul Kursi with no extra deed XP', () => {
  const s = setup();
  // Fajr = 70 XP -> 1/4 = Math.floor(70 / 4) = 17 XP
  s.togglePrayerQada('fajr');
  const l = s.S.log[today()];
  assert.strictEqual(l.p.fajr, 'qada');
  assert.strictEqual(s.S.tp, 1);
  assert.strictEqual(s.S.xp, 17);
  assert.strictEqual(l.qadaPenalty.fajr.completed, false);

  // Partial completion does not unlock full XP
  s.advanceQadaPenalty('fajr', 'qul', 3);
  s.advanceQadaPenalty('fajr', 'istighfar', 50);
  assert.strictEqual(s.S.xp, 17);
  assert.strictEqual(l.qadaPenalty.fajr.completed, false);

  // Completing remaining Istighfar (100) + Ayatul Kursi (10) unlocks full 70 XP and no extra
  s.advanceQadaPenalty('fajr', 'istighfar', 50);
  s.advanceQadaPenalty('fajr', 'kursi', 10);
  assert.strictEqual(l.qadaPenalty.fajr.completed, true);
  assert.strictEqual(s.S.xp, 70);
});

test('togglePrayerQada: switching on-time to Qada deducts 3/4 XP, and unchecking Qada refunds granted XP', () => {
  const s = setup();
  s.toggleP('asr'); // 40 XP
  assert.strictEqual(s.S.xp, 40);
  s.togglePrayerQada('asr'); // switches to qada -> 10 XP
  assert.strictEqual(s.S.xp, 10);
  s.togglePrayerQada('asr'); // unchecks -> 0 XP
  assert.strictEqual(s.S.xp, 0);
  assert.strictEqual(s.S.tp, 0);
});

test('toggleV: toggling voluntary prayer on/off', () => {
  const s = setup();
  s.toggleV('witr');
  assert.strictEqual(s.S.xp, 45);
  assert.strictEqual(s.S.vc.witr, 1);
  s.toggleV('witr');
  assert.strictEqual(s.S.xp, 0);
  assert.strictEqual(s.S.vc.witr, 0);
});

test('toggleV: XP adjustment', () => {
  const s = setup();
  s.toggleV('witr');
  assert.strictEqual(s.S.xp, 45);
  s.toggleV('witr');
  s.toggleV('witr');
  assert.strictEqual(s.S.xp, 45);
});

test('toggleD: toggling deed on/off', () => {
  const s = setup();
  s.toggleD('charity');
  assert.strictEqual(s.S.xp, 35);
  assert.strictEqual(s.S.td.charity, 1);
  s.toggleD('charity');
  assert.strictEqual(s.S.xp, 0);
  assert.strictEqual(s.S.td.charity, 0);
});

test('toggleD: XP adjustment', () => {
  const s = setup();
  s.toggleD('charity');
  assert.strictEqual(s.S.xp, 35);
  s.toggleD('charity');
  s.toggleD('charity');
  assert.strictEqual(s.S.xp, 35);
});

test('invalid prayer, voluntary prayer, and deed ids do not mutate logs', () => {
  const s = setup();
  s.toggleP('not-a-prayer');
  s.toggleV('not-a-voluntary-prayer');
  s.toggleD('not-a-deed');
  assert.deepStrictEqual(s.S.log[today()], { p: {}, d: {}, v: {} });
  assert.strictEqual(s.S.xp, 0);
});

test('recalc: calculates current streak correctly', () => {
  const s = setup();
  s.S.log[dateAgo(2)] = { p: allPrayers() };
  s.S.log[dateAgo(1)] = { p: allPrayers() };
  s.S.log[today()] = { p: allPrayers() };
  s.recalc();
  assert.strictEqual(s.S.cs, 3);
});

test('recalc: calculates best streak correctly', () => {
  const s = setup();
  s.S.log[dateAgo(6)] = { p: allPrayers() };
  s.S.log[dateAgo(5)] = { p: allPrayers() };
  s.S.log[dateAgo(3)] = { p: allPrayers() };
  s.S.log[dateAgo(2)] = { p: allPrayers() };
  s.S.log[dateAgo(1)] = { p: allPrayers() };
  s.S.log[today()] = { p: allPrayers() };
  s.recalc();
  assert.strictEqual(s.S.bs, 4);
});

test('recalc: counts perfect days', () => {
  const s = setup();
  s.S.log[dateAgo(2)] = { p: allPrayers() };
  s.S.log[dateAgo(1)] = { p: allPrayers() };
  s.S.log[today()] = { p: allPrayers() };
  s.recalc();
  assert.strictEqual(s.S.pd, 3);
});

test('recalc preserves archived perfect days', () => {
  const s = setup();
  s.S.pdArchived = 12;
  s.S.log[today()] = { p: allPrayers() };
  s.recalc();
  assert.strictEqual(s.S.pd, 13);
});

test('fetchPrayerTimes uses the saved prayer location', async () => {
  const requests = [];
  const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const sandbox = loadSandbox(['core/render-prayers.js'], {
    S: { prayerSettings: { lat: 51.5072, lng: -0.1276, label: 'London', method: 2 } },
    localStorage: storage,
    fetch: async (url) => {
      requests.push(url);
      return { json: async () => ({ code: 200, data: { timings: {
        Fajr: '04:00', Sunrise: '05:30', Dhuhr: '12:30', Asr: '16:00', Maghrib: '20:00', Isha: '21:30'
      } } }) };
    },
    escapeHTML: (v) => String(v == null ? '' : v).replace(/[&<>\"']/g, function(ch) { return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[ch]; })
  });
  const times = await sandbox.fetchPrayerTimes();
  assert.strictEqual(times.Fajr.h, 4);
  assert.match(requests[0], /latitude=51\.5072/);
  assert.match(requests[0], /longitude=-0\.1276/);
  assert.match(requests[0], /method=2/);
});
test('stopPrayerTimer clears and nulls the running countdown interval', () => {
  const cleared = [];
  const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const sandbox = loadSandbox(['core/render-prayers.js'], {
    S: { prayerSettings: { lat: 51.5072, lng: -0.1276, label: 'London', method: 2 } },
    localStorage: storage,
    fetch: async () => ({ json: async () => ({ code: 200, data: { timings: {} } }) }),
    escapeHTML: (v) => String(v == null ? '' : v).replace(/[&<>"']/g, function(ch) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]; }),
    clearInterval: (id) => { cleared.push(id); }
  });
  assert.strictEqual(typeof sandbox.stopPrayerTimer, 'function');
  assert.strictEqual(sandbox.window.timerInt, undefined);
  sandbox.stopPrayerTimer(); // no-op when nothing running
  assert.deepStrictEqual(cleared, []);
  sandbox.window.timerInt = 1234;
  sandbox.stopPrayerTimer();
  assert.deepStrictEqual(cleared, [1234]);
  assert.strictEqual(sandbox.window.timerInt, null);
});

test('activateTab releases the prayer timer when leaving the Timer tab', () => {
  const tabsSource = fs.readFileSync(path.join(__dirname, '..', 'core', 'tabs.js'), 'utf8');
  assert.match(tabsSource, /stopPrayerTimer/);
  assert.match(tabsSource, /(?:rawTabId|tabId) !== 'timer'/);
});

test('computeNextPrayer identifies upcoming prayer and rolls over to Fajr next day after Isha', () => {
  const sandbox = loadSandbox(['core/render-prayers.js'], {
    S: { prayerSettings: { lat: 23.8103, lng: 90.4125, label: 'Dhaka', method: 1 } },
    escapeHTML: (v) => String(v == null ? '' : v)
  });
  const sampleTimes = {
    Fajr: { h: 5, m: 0 },
    Dhuhr: { h: 12, m: 15 },
    Asr: { h: 15, m: 45 },
    Maghrib: { h: 17, m: 30 },
    Isha: { h: 19, m: 0 }
  };
  const midDay = new Date(2026, 10, 26, 13, 0, 0);
  const resMid = sandbox.computeNextPrayer(sampleTimes, midDay);
  assert.strictEqual(resMid.name, 'Asr');
  assert.strictEqual(resMid.timeLabel, '3:45 PM');
  assert.strictEqual(resMid.isTomorrow, false);
  assert.strictEqual(resMid.countdownText, '02:45:00');

  const lateNight = new Date(2026, 10, 26, 22, 30, 0);
  const resNight = sandbox.computeNextPrayer(sampleTimes, lateNight);
  assert.strictEqual(resNight.name, 'Fajr');
  assert.strictEqual(resNight.timeLabel, '5:00 AM');
  assert.strictEqual(resNight.isTomorrow, true);
  assert.strictEqual(resNight.countdownText, '06:30:00');
});

test('updatePrayerSettings validates coordinates, updates state, saves, and refreshes views', () => {
  let saved = 0;
  const state = { prayerSettings: { lat: 23.8103, lng: 90.4125, label: 'Dhaka', method: 1 } };
  const sandbox = loadSandbox(['core/render-prayers.js'], {
    S: state,
    saveState: () => { saved++; },
    escapeHTML: (v) => String(v == null ? '' : v)
  });
  const updated = sandbox.updatePrayerSettings({ lat: 21.4225, lng: 39.8262, label: 'Makkah', method: 4 });
  assert.strictEqual(updated.label, 'Makkah');
  assert.strictEqual(updated.method, 4);
  assert.strictEqual(state.prayerSettings.lat, 21.4225);
  assert.strictEqual(saved, 1);

  const clamped = sandbox.updatePrayerSettings({ lat: 999, lng: -999, label: '   ', method: -5 });
  assert.strictEqual(clamped.lat, 21.4225, 'invalid latitude must not overwrite valid value');
  assert.strictEqual(clamped.label, 'Makkah', 'blank label falls back cleanly');
});

test('togglePrayerQada marks made-up state truthfully and preserves XP/streak totals cleanly', () => {
  const s = setup();
  s.togglePrayerQada('fajr');
  assert.strictEqual(s.S.log[today()].p.fajr, 'qada');
  assert.strictEqual(s.S.tp, 1);
  assert.strictEqual(s.S.xp, 17);

  // Toggling Qada off clears prayer and refunds once
  s.togglePrayerQada('fajr');
  assert.strictEqual(s.S.log[today()].p.fajr, false);
  assert.strictEqual(s.S.tp, 0);
  assert.strictEqual(s.S.xp, 0);
});

test('recalc preserves current streak when prayer tracking is paused (Streak Grace Mode)', () => {
  const s = setup();
  s.S.prayerSettings = { lat: 23.8, lng: 90.4, label: 'Dhaka', method: 1, paused: true };
  s.S.cs = 7;
  s.S.log = {};
  s.recalc();
  assert.strictEqual(s.S.cs, 7, 'paused prayer mode protects active streak across excused days');
  assert.strictEqual(s.S.bs, 7);
});
