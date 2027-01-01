'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function makeZakatEnv(values) {
  const els = {};
  for (const [k, v] of Object.entries(values)) {
    els[k] = { value: String(v), innerHTML: '', textContent: '' };
  }
  els.zkResult = { innerHTML: '', textContent: '' };
  const lsData = {};
  const ctx = {
    console,
    localStorage: {
      getItem: (k) => (k in lsData ? lsData[k] : null),
      setItem: (k, v) => { lsData[k] = String(v); },
      removeItem: (k) => { delete lsData[k]; }
    },
    document: {
      getElementById: (id) => els[id] || null,
      querySelectorAll: () => []
    },
    iqIcon: () => '',
    window: {}
  };
  ctx.window = ctx;
  vm.runInNewContext(read('features/zakat-calc.js'), ctx, { filename: 'features/zakat-calc.js' });
  return { ctx, els };
}

test('MED-09: calcZakat rejects negative liabilities instead of inflating zakatable wealth', () => {
  const { ctx, els } = makeZakatEnv({
    zkCurrency: 'USD',
    zkStandard: 'gold',
    zkGold: '0',
    zkSilver: '0',
    zkCash: '10000',
    zkInvest: '0',
    zkBusiness: '0',
    zkDebts: '0',
    zkLiabilities: '-5000',
    zkGoldPrice: '85',
    zkSilverPrice: '1.05'
  });
  ctx.calcZakat();
  assert.match(els.zkResult.innerHTML, /negative/i);
  assert.doesNotMatch(els.zkResult.innerHTML, /375\.00|15000\.00/);
});

test('MED-09: calcZakat rejects zero metal price for active Nisab standard instead of substituting default', () => {
  const { ctx, els } = makeZakatEnv({
    zkCurrency: 'USD',
    zkStandard: 'gold',
    zkGold: '0',
    zkSilver: '0',
    zkCash: '10000',
    zkInvest: '0',
    zkBusiness: '0',
    zkDebts: '0',
    zkLiabilities: '0',
    zkGoldPrice: '0',
    zkSilverPrice: '1.05'
  });
  ctx.calcZakat();
  assert.match(els.zkResult.innerHTML, /positive|greater than 0/i);
  assert.doesNotMatch(els.zkResult.innerHTML, /7435\.80|Estimated Zakat/i);
});

test('MED-09: calcZakat computes valid zakat cleanly for positive inputs', () => {
  const { ctx, els } = makeZakatEnv({
    zkCurrency: 'USD',
    zkStandard: 'gold',
    zkGold: '0',
    zkSilver: '0',
    zkCash: '10000',
    zkInvest: '0',
    zkBusiness: '0',
    zkDebts: '0',
    zkLiabilities: '0',
    zkGoldPrice: '85',
    zkSilverPrice: '1.05'
  });
  ctx.calcZakat();
  assert.match(els.zkResult.innerHTML, /250\.00/);
});

test('MED-12: Day-0 evening users see neutral EARLIER badge instead of bright red MISSED', () => {
  const src = read('core/render-prayers.js');
  assert.match(src, /function _isDayZeroUser\(/);
  assert.match(src, /tr\('EARLIER'\)/);
  assert.match(src, /is-earlier/);
});

test('MED-20: computeOfflinePrayerTimes flags Tromso winter polar non-monotonic ordering and renderPrayerTimes shows warning', () => {
  const adhan = require('adhan');
  const warns = [];
  const ctx = {
    console: { log: () => {}, warn: (...a) => warns.push(a.join(' ')), error: () => {} },
    adhan,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    document: { getElementById: () => null, querySelectorAll: () => [] },
    window: {},
    Date,
    Intl,
    Math
  };
  ctx.window = ctx;
  ctx.window.adhan = adhan;
  vm.runInNewContext(read('core/render-prayers.js'), ctx, { filename: 'core/render-prayers.js' });

  const tromso = {
    label: 'Tromso',
    lat: 69.6492,
    lng: 18.9553,
    method: 3,
    asrSchool: 'shafi',
    highLat: 'seventh',
    tz: 'Europe/Oslo',
    offsets: {}
  };
  const res = ctx.computeOfflinePrayerTimes(new Date('2026-12-21T12:00:00Z'), tromso);
  assert.ok(res, 'Tromso winter should still return a result object');
  assert.equal(res._polarOrderWarning, true, 'must flag non-monotonic Asr < Sunrise/Dhuhr');
  assert.ok(warns.some((w) => /polar|non-monotonic/i.test(w)), 'must log warning for polar ordering');
  assert.match(read('core/render-prayers.js'), /_polarOrderWarning[\s\S]*?local masjid/i);
});
