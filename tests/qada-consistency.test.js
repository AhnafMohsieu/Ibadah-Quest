'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { loadFile } = require('./helpers/load.js');

const ROOT = path.join(__dirname, '..');

function loadQC(overrides) {
  let saved = 0;
  let xpGrants = [];
  const state = Object.assign({
    lv: 1,
    xp: 0,
    log: {},
    notificationsEnabled: false,
    qadaBacklog: {
      counts: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 },
      includeWitr: false,
      dailyPace: 5,
      totalLogged: 0,
      todayLogged: {}
    }
  }, (overrides && overrides.S) || {});

  const ctx = loadFile(path.join(ROOT, 'features', 'qada-consistency.js'), Object.assign({
    S: state,
    saveState: () => { saved++; },
    today: (d) => {
      const dt = d || new Date();
      return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
    },
    grantCappedDailyXp: (amt, key, cap) => {
      xpGrants.push({ amt, key, cap });
      return xpGrants.length <= cap;
    },
    document: { getElementById: () => null },
    window: {
      t: (k) => k,
      iqFormatNum: (v) => String(v),
      escapeHTML: (v) => String(v == null ? '' : v),
      iqIcon: (n) => '[' + n + ']',
      saveState: () => { saved++; },
      grantCappedDailyXp: (amt, key, cap) => {
        xpGrants.push({ amt, key, cap });
        return xpGrants.length <= cap;
      }
    }
  }, overrides || {}));
  return { ctx, state, getSaved: () => saved, xpGrants };
}

test('freshState and normalizeState initialize qadaBacklog cleanly', () => {
  const s = loadFile(path.join(ROOT, 'core', 'state.js'), {
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    window: {}
  });
  const fresh = s.window.freshState();
  assert.equal(fresh.qadaBacklog.dailyPace, 5);
  assert.equal(fresh.qadaBacklog.includeWitr, false);
  assert.equal(fresh.qadaBacklog.counts.fajr, 0);

  const norm = s.window.normalizeState({ log: {}, td: {}, qadaBacklog: { counts: { fajr: -5, isha: 12.8 }, dailyPace: 0, includeWitr: 1 } });
  assert.equal(norm.qadaBacklog.counts.fajr, 0);
  assert.equal(norm.qadaBacklog.counts.isha, 12);
  assert.equal(norm.qadaBacklog.dailyPace, 5);
  assert.equal(norm.qadaBacklog.includeWitr, true);
});

test('estimateQadaBacklog calculates per-prayer backlog and estimated days', () => {
  const { ctx } = loadQC();
  const sum = ctx.window.estimateQadaBacklog({ years: 1, months: 0, days: 0, includeWitr: false, dailyPace: 5 });
  assert.equal(sum.counts.fajr, 365);
  assert.equal(sum.counts.witr, 0);
  assert.equal(sum.totalRemaining, 365 * 5);
  assert.equal(sum.estDays, 365);
});

test('estimateQadaBacklog includes Witr when toggled', () => {
  const { ctx } = loadQC();
  const sum = ctx.window.estimateQadaBacklog({ years: 0, months: 1, days: 0, includeWitr: true, dailyPace: 6 });
  assert.equal(sum.counts.witr, 30);
  assert.equal(sum.totalRemaining, 30 * 6);
  assert.equal(sum.estDays, 30);
});

test('logQadaBacklog decrements backlog, grants capped XP, and supports -1 undo', () => {
  const { ctx, state, xpGrants } = loadQC({
    S: {
      qadaBacklog: {
        counts: { fajr: 3, dhuhr: 2, asr: 0, maghrib: 0, isha: 0, witr: 0 },
        includeWitr: false,
        dailyPace: 5,
        totalLogged: 0,
        todayLogged: {}
      }
    }
  });
  assert.equal(ctx.window.logQadaBacklog('fajr', 1), true);
  assert.equal(state.qadaBacklog.counts.fajr, 2);
  assert.equal(state.qadaBacklog.totalLogged, 1);
  assert.equal(xpGrants.length, 1);
  assert.equal(xpGrants[0].amt, 10);
  assert.equal(xpGrants[0].cap, 10);

  // Cannot log when remaining is 0
  assert.equal(ctx.window.logQadaBacklog('asr', 1), false);

  // Undo restores count
  assert.equal(ctx.window.logQadaBacklog('fajr', -1), true);
  assert.equal(state.qadaBacklog.counts.fajr, 3);
  assert.equal(state.qadaBacklog.totalLogged, 0);
});

test('computePrayerConsistency computes onTime vs qada vs missed and detects weakest prayer', () => {
  const log = {};
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    log[k] = {
      p: {
        fajr: i < 2 ? true : false,
        dhuhr: true,
        asr: true,
        maghrib: i < 5 ? true : 'qada',
        isha: true
      }
    };
  }
  const { ctx } = loadQC({ S: { log } });
  const res = ctx.window.computePrayerConsistency(7);
  assert.equal(res.days, 7);
  assert.equal(res.weakestPrayer.id, 'fajr');
  assert.equal(res.weakestPrayer.onTime, 2);
  const mag = res.prayers.find(p => p.id === 'maghrib');
  assert.equal(mag.onTime, 5);
  assert.equal(mag.qada, 2);
  assert.equal(mag.rate, 100);
  assert.ok(res.nudge && res.nudge.title.includes('Fajr'));
});
