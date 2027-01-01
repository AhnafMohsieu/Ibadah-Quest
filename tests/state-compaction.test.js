'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadCompaction() {
  const ctx = { window: {}, console };
  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'state-compaction.js'), 'utf8');
  vm.runInNewContext(code, ctx, { filename: 'state-compaction.js' });
  return ctx.window;
}

test('StateCompaction.create: compactDhikrSessions operates purely on passed state with injected clock', () => {
  const { createStateCompactor } = loadCompaction();
  const fixedNow = Date.UTC(2026, 11, 29, 12, 0, 0);
  const day = 86400000;
  const compactor = createStateCompactor({ now: () => fixedNow });

  const state = { dhikrSessions: [] };
  for (let i = 0; i < 120; i++) {
    state.dhikrSessions.push({ type: 'subhanallah', count: 33, ts: fixedNow - (10 + (i % 3)) * day });
  }
  for (let i = 0; i < 5; i++) {
    state.dhikrSessions.push({ type: 'alhamdulillah', count: 33, ts: fixedNow - i * 1000 });
  }

  compactor.compactDhikrSessions(state);
  assert.equal(state.dhikrSessions.length, 8); // 5 recent + 3 aggregated day buckets
  const archivedTotal = state.dhikrSessions
    .filter(s => s.type === 'subhanallah')
    .reduce((sum, s) => sum + s.count, 0);
  assert.equal(archivedTotal, 120 * 33);
});

test('StateCompaction.create: compactXpDaily preserves prior _archived across multiple runs', () => {
  const { createStateCompactor } = loadCompaction();
  const fixedNow = Date.UTC(2026, 11, 29, 12, 0, 0);
  const compactor = createStateCompactor({ now: () => fixedNow });

  const state = {
    xpDaily: {
      _archived: 50,
      '2026-11-01:prayer:fajr': 20,
      '2026-12-28:prayer:fajr': 15
    }
  };

  compactor.compactXpDaily(state);
  assert.equal(state.xpDaily._archived, 70);
  assert.equal(state.xpDaily['2026-12-28:prayer:fajr'], 15);
  assert.equal(state.xpDaily['2026-11-01:prayer:fajr'], undefined);

  // Second run keeps _archived intact
  compactor.compactXpDaily(state);
  assert.equal(state.xpDaily._archived, 70);
});

test('StateCompaction.create: compactLogs archives logs older than 365 days and recalculates pd', () => {
  const { createStateCompactor } = loadCompaction();
  const fixedNow = new Date(2026, 11, 29, 12, 0, 0).getTime();
  const compactor = createStateCompactor({ now: () => fixedNow });

  const fullDay = { p: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, d: {}, v: {} };
  const partialDay = { p: { fajr: true }, d: {}, v: {} };
  const state = {
    pdArchived: 2,
    pd: 4,
    log: {
      '2025-01-10': fullDay,
      '2025-02-10': partialDay,
      '2026-12-20': fullDay
    }
  };

  const res = compactor.compactLogs(state);
  assert.equal(res.archivedPerfectDays, 1);
  assert.equal(state.log['2025-01-10'], undefined);
  assert.equal(state.log['2025-02-10'], undefined);
  assert.ok(state.log['2026-12-20']);
  assert.equal(state.pdArchived, 3);
  assert.equal(state.pd, 4); // 3 archived + 1 active
});

test('StateCompaction: explicit state argument does not mutate window.S', () => {
  const win = loadCompaction();
  win.S = { xpDaily: { '2020-01-01:old': 10 }, dhikrSessions: [] };
  const other = { xpDaily: { '2020-01-01:other': 25 }, dhikrSessions: [] };

  win.StateCompaction.compactStorage(other, Date.UTC(2026, 11, 29));
  assert.equal(other.xpDaily._archived, 25);
  assert.equal(win.S.xpDaily['2020-01-01:old'], 10);
});

test('HIGH-03: compactXpDaily preserves recent pipe-delimited keys and prunes old ones', () => {
  const { createStateCompactor } = loadCompaction();
  const fixedNow = Date.UTC(2027, 0, 1, 12, 0, 0);
  const compactor = createStateCompactor({ now: () => fixedNow });
  const state = {
    xpDaily: {
      'masjid_checkin|2027-01-01': true,
      'qada_backlog|count|2026-12-30': 3,
      'old_action|2026-11-01': true
    }
  };
  compactor.compactXpDaily(state);
  assert.equal(state.xpDaily['masjid_checkin|2027-01-01'], true);
  assert.equal(state.xpDaily['qada_backlog|count|2026-12-30'], 3);
  assert.equal(state.xpDaily['old_action|2026-11-01'], undefined);
});
