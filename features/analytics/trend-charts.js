(function() {
  'use strict';

  function getPrayerTrend(days) {
    const stats = Analytics.getPrayerStats(days);
    const labels = stats.daily.map(d => d.date.slice(5));
    const values = stats.daily.map(d => Math.round(d.count / 5 * 100));
    return { labels, values };
  }

  function getXPTrend(days) {
    const stats = Analytics.getXPStats(days);
    const labels = stats.daily.map(d => d.date.slice(5));
    const values = stats.daily.map(d => d.cumulative);
    return { labels, values };
  }

  function renderTrendCharts() {
    const container = document.getElementById('trendCharts');
    if (container) container.innerHTML = '';
  }

  window.renderTrendCharts = renderTrendCharts;
  window.getPrayerTrend = getPrayerTrend;
  window.getXPTrend = getXPTrend;
})();
