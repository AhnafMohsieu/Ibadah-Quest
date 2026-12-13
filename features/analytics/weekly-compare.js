(function() {
  'use strict';

  function getWeekStats(weekOffset) {
    const now = new Date();
    const target = new Date(now);
    target.setDate(target.getDate() + (weekOffset * 7));

    const weekStart = ws(target);
    const weekEnd = we(target);

    let xp = 0;
    let prayers = 0;
    const quests = 0;
    let deeds = 0;
    let voluntary = 0;
    let activeDays = 0;

    const dates = Object.keys(S.log || {}).filter(d => d >= weekStart && d <= weekEnd).sort();

    dates.forEach(d => {
      const log = S.log[d];
      if (!log) return;

      const p = log.p || {};
      const pXp = log.pXp || {};
      const v = log.v || {};
      const vXp = log.vXp || {};
      const dDeeds = log.d || {};

      const dayPrayers = Object.values(p).filter(val => val === true).length;
      const dayVol = Object.values(v).filter(Boolean).length;
      const dayDeeds = Object.values(dDeeds).filter(Boolean).length;

      prayers += dayPrayers;
      voluntary += dayVol;
      deeds += dayDeeds;
      if (dayPrayers > 0 || dayVol > 0 || dayDeeds > 0) activeDays++;

      let dayXP = 0;
      if (typeof PRAYERS !== 'undefined') {
        PRAYERS.forEach(pr => {
          if (p[pr.id]) {
            dayXP += (pXp[pr.id] != null) ? Number(pXp[pr.id]) : pr.xp;
          }
        });
      }
      if (typeof VOLUNTARY !== 'undefined') {
        Object.keys(v).forEach(id => {
          if (v[id]) {
            const vp = VOLUNTARY.find(x => x.id === id);
            if (vp) dayXP += (vXp[id] != null) ? Number(vXp[id]) : vp.xp;
          }
        });
      }
      Object.keys(dDeeds).forEach(id => {
        if (dDeeds[id] && typeof DEEDS !== 'undefined') {
          const deed = DEEDS.find(dd => dd.id === id);
          if (deed) dayXP += deed.xp;
        }
      });
      xp += dayXP;
    });

    return { xp, prayers, quests, deeds, voluntary, activeDays, weekStart, weekEnd };
  }

  function calculateChange(current, previous) {
    if (previous === 0) {
      return current > 0 ? 100 : 0;
    }
    return Math.round(((current - previous) / previous) * 100);
  }

  function renderWeeklyCompare() {
    const container = document.getElementById('weeklyCompare');
    if (!container) return;

    const currentWeek = getWeekStats(0);
    const previousWeek = getWeekStats(-1);

    const _wt = (s) => (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(s) : s;
    const _wn = (v) => (typeof window !== 'undefined' && typeof window.iqFormatNum === 'function') ? window.iqFormatNum(v) : String(v);
    const _ico = (k) => (typeof iqIcon === 'function') ? iqIcon(k) : '';

    function renderCard(iconKey, label, curVal, prevVal, suffix) {
      const change = calculateChange(curVal, prevVal);
      const cls = change > 0 ? 'positive' : (change < 0 ? 'negative' : 'neutral');
      const arrow = change > 0 ? '↑' : (change < 0 ? '↓' : '•');
      const badgeText = (prevVal === 0 && curVal > 0)
        ? _wt('New')
        : (change === 0 ? _wt('Same') : `${arrow} ${_wn(Math.abs(change))}%`);
      const maxVal = Math.max(curVal, prevVal, 1);
      const curPct = Math.round((curVal / maxVal) * 100);
      const prevPct = Math.round((prevVal / maxVal) * 100);

      return `<div class="compare-card">
        <div class="compare-card-top">
          <span class="compare-label">${_ico(iconKey)} ${_wt(label)}</span>
          <span class="compare-change ${cls} iq-tabular">${badgeText}</span>
        </div>
        <div class="compare-value iq-tabular">${_wn(curVal)}${suffix ? `<span class="compare-unit"> ${suffix}</span>` : ''}</div>
        <div class="compare-bars" aria-hidden="true">
          <div class="compare-bar-row"><span class="compare-bar-lbl">${_wt('Now')}</span><div class="compare-bar-track"><div class="compare-bar-fill is-cur" style="width:${curPct}%"></div></div></div>
          <div class="compare-bar-row"><span class="compare-bar-lbl">${_wt('Prev')}</span><div class="compare-bar-track"><div class="compare-bar-fill is-prev" style="width:${prevPct}%"></div></div></div>
        </div>
        <div class="compare-prev iq-tabular">${_wt('Last week')}: ${_wn(prevVal)}</div>
      </div>`;
    }

    const curGoodActs = currentWeek.deeds + currentWeek.voluntary;
    const prevGoodActs = previousWeek.deeds + previousWeek.voluntary;

    container.innerHTML = `
      <div class="compare-head-row">
        <div class="section-title" style="margin:0;">${_ico('bar-chart-3')} ${_wt('Weekly Comparison')}</div>
        <span class="compare-period-pill iq-tabular"><bdi dir="ltr">${currentWeek.weekStart.slice(5)}</bdi> → <bdi dir="ltr">${currentWeek.weekEnd.slice(5)}</bdi></span>
      </div>
      <div class="compare-grid">
        ${renderCard('zap', 'XP Earned', currentWeek.xp, previousWeek.xp, '')}
        ${renderCard('mosque', 'Prayers Logged', currentWeek.prayers, previousWeek.prayers, '/ ' + _wn(35))}
        ${renderCard('sparkles', 'Deeds & Sunnah', curGoodActs, prevGoodActs, '')}
        ${renderCard('flame', 'Active Days', currentWeek.activeDays, previousWeek.activeDays, '/ ' + _wn(7))}
      </div>
    `;
  }

  window.getWeekStats = getWeekStats;
  window.renderWeeklyCompare = renderWeeklyCompare;
})();
