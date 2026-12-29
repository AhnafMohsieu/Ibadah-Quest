'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadStateSchema() {
  const ctx = { window: {}, console };
  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'state-schema.js'), 'utf8');
  vm.runInNewContext(code, ctx, { filename: 'state-schema.js' });
  return ctx.window.StateSchema;
}

test('StateSchema: freshState works standalone with explicit todayKey', () => {
  const schema = loadStateSchema();
  const st = schema.freshState('2026-12-29');
  assert.equal(st.schemaVersion, schema.STATE_SCHEMA_VERSION);
  assert.equal(st.lad, '2026-12-29');
  assert.equal(st.qd, '2026-12-29');
  assert.deepEqual(JSON.parse(JSON.stringify(st.log['2026-12-29'])), { p: {}, d: {}, v: {} });
});

test('StateSchema: migrateState upgrades v1 Fajr key to lowercase fajr', () => {
  const schema = loadStateSchema();
  const legacy = { schemaVersion: 1, log: { '2026-01-02': { p: { Fajr: true }, d: {}, v: {} } } };
  const migrated = schema.migrateState(legacy);
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.log['2026-01-02'].p.fajr, true);
  assert.equal(migrated.log['2026-01-02'].p.Fajr, undefined);
});

test('StateSchema: normalizeState remaps retired tabs, normalizes qadaBacklog and lastActiveDate', () => {
  const schema = loadStateSchema();
  const normalized = schema.normalizeState({
    lastTab: 'purification',
    lastSub: 'zakatcalc',
    lastCat: 'rewards',
    lastActiveDate: '2026-12-28',
    lad: '2026-12-01',
    qadaBacklog: { counts: { fajr: -5, dhuhr: 3.9 }, dailyPace: 99, totalLogged: -2 },
    log: { '2026-12-28': { p: { Fajr: true } } }
  }, '2026-12-29');

  assert.equal(normalized.lastTab, 'worship-rulings');
  assert.equal(normalized.lastSub, 'charity');
  assert.equal(normalized.lastCat, 'profile_main');
  assert.equal(normalized.lad, '2026-12-28');
  assert.equal(normalized.lastActiveDate, undefined);
  assert.equal(normalized.qadaBacklog.counts.fajr, 0);
  assert.equal(normalized.qadaBacklog.counts.dhuhr, 3);
  assert.equal(normalized.qadaBacklog.dailyPace, 30);
  assert.equal(normalized.qadaBacklog.totalLogged, 0);
  assert.equal(normalized.log['2026-12-28'].p.fajr, true);
  assert.deepEqual(JSON.parse(JSON.stringify(normalized.log['2026-12-28'].d)), {});
  assert.deepEqual(JSON.parse(JSON.stringify(normalized.log['2026-12-28'].v)), {});
});
