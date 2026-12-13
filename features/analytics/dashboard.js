(function() {
  'use strict';

  let currentRange = 30;

  function _dt(s) {
    return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(s) : s;
  }
  function _dn(v) {
    return (typeof window !== 'undefined' && typeof window.iqFormatNum === 'function') ? window.iqFormatNum(v) : String(v);
  }

  function dateFilter() {
    const ranges = [{ v: 7, l: _dn(7) + _dt('D') }, { v: 30, l: _dn(30) + _dt('D') }, { v: 90, l: _dn(90) + _dt('D') }, { v: 0, l: _dt('All') }];
    return `<div class="insights-filter">
      ${ranges.map(r => `<button type="button" class="filter-btn ${r.v === currentRange ? 'active' : ''}" onclick="Dashboard.setRange(${r.v})">${r.l}</button>`).join('')}
    </div>`;
  }

  function chartHTML(id, title, height, noData) {
    if (noData) {
      return `<div class="insight-chart-wrap"><div style="height:${height || 200}px;display:flex;align-items:center;justify-content:center;color:var(--text2);font-size:0.85rem;">${_dt('No data for this period')}</div></div>`;
    }
    return `<div class="insight-chart-wrap"><canvas id="${id}" style="width:100%;height:${height || 200}px;"></canvas></div>`;
  }

  function renderCharts() {
    Charts.destroyAll();

    // 1. Prayer Heatmap
    const heatDays = currentRange || 365;
    const heatData = Analytics.getHeatmapData(heatDays);
    if (document.getElementById('chart-heatmap')) {
      Charts.createHeatmap('chart-heatmap', heatData, 'Activity History');
    }

    // 2. Prayer Consistency Line
    const prayer = Analytics.getPrayerStats(currentRange);
    if (prayer.daily.length > 0 && document.getElementById('chart-prayer-line')) {
      const labels = prayer.daily.map(d => d.date.slice(5));
      Charts.createLine('chart-prayer-line', labels, [
        { label: 'All Prayers', data: prayer.daily.map(d => Math.round(d.count / 5 * 100)), borderColor: Charts.COLORS.primary, backgroundColor: Charts.COLORS.bg },
        { label: 'Fajr', data: prayer.daily.map(d => d.fajr * 100), borderColor: Charts.COLORS.accent, backgroundColor: 'rgba(245,158,11,0.1)', borderDash: [4, 4] }
      ], 'Prayer Consistency (%)');
    }
  }

  function renderInsights() {
    const el = document.getElementById('analyticsDashboardArea') || document.getElementById('statsArea');
    if (!el) return;

    if (!S || !S.log || Object.keys(S.log).length === 0) {
      el.innerHTML = `<div class="iq-empty-card" style="text-align:center;padding:20px 16px;color:var(--text2);">${_dt('Start logging prayers or deeds to unlock detailed charts and trends.')}</div>`;
      return;
    }

    const prayer = Analytics.getPrayerStats(currentRange);

    el.innerHTML = `
      <div class="insights-dashboard">
        ${dateFilter()}
        <div class="insights-charts">
          ${chartHTML('chart-heatmap', 'Activity History', 140, false)}
          ${prayer.daily.length > 0 ? chartHTML('chart-prayer-line', 'Prayer Consistency', 200, false) : ''}
        </div>
      </div>`;

    setTimeout(renderCharts, 50);
  }

  function setRange(days) {
    currentRange = days;
    renderInsights();
  }

  window.Dashboard = { renderInsights, setRange };
})();
