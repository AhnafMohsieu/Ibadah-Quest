(function() {
  'use strict';

  function renderCharts() {
    if (typeof Charts !== 'undefined' && Charts.destroyAll) Charts.destroyAll();
  }

  function renderInsights() {
    const el = document.getElementById('analyticsDashboardArea') || document.getElementById('statsArea');
    if (!el) return;
    renderCharts();
    el.innerHTML = '';
  }

  function setRange() {
    renderInsights();
  }

  window.Dashboard = { renderInsights, setRange };
})();
