/* features/qada-consistency.js — Historical Qada Backlog Planner & Smart Consistency Engine */
(function() {
  'use strict';

  var PRAYER_DEFS = [
    { id: 'fajr', label: 'Fajr', icon: 'sunrise' },
    { id: 'dhuhr', label: 'Dhuhr', icon: 'sun' },
    { id: 'asr', label: 'Asr', icon: 'cloud-sun' },
    { id: 'maghrib', label: 'Maghrib', icon: 'sunset' },
    { id: 'isha', label: 'Isha', icon: 'moon' },
    { id: 'witr', label: 'Witr', icon: 'sparkles' }
  ];

  var _consistencyDays = 7;
  var _setupOpen = false;

  function _tr(k) {
    return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(k) : k;
  }
  function _fn(v) {
    return (typeof window !== 'undefined' && typeof window.iqFormatNum === 'function') ? window.iqFormatNum(v) : String(v);
  }
  function _esc(v) {
    if (typeof window !== 'undefined' && typeof window.escapeHTML === 'function') return window.escapeHTML(v);
    return String(v == null ? '' : v);
  }
  function _ico(name) {
    return (typeof window !== 'undefined' && typeof window.iqIcon === 'function') ? window.iqIcon(name) : '';
  }
  function _todayKey(d) {
    if (typeof window !== 'undefined' && typeof window.today === 'function') return window.today(d);
    var dt = d || new Date();
    var y = dt.getFullYear();
    var m = String(dt.getMonth() + 1).padStart(2, '0');
    var day = String(dt.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }
  function _save() {
    if (typeof window !== 'undefined' && typeof window.saveState === 'function') window.saveState();
  }

  function ensureQadaBacklog() {
    if (typeof S === 'undefined' || !S) {
      return { counts: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 }, includeWitr: false, dailyPace: 5, totalLogged: 0, todayLogged: {} };
    }
    if (!S.qadaBacklog || typeof S.qadaBacklog !== 'object') {
      S.qadaBacklog = { counts: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, witr: 0 }, includeWitr: false, dailyPace: 5, totalLogged: 0, todayLogged: {} };
    }
    var qb = S.qadaBacklog;
    if (!qb.counts || typeof qb.counts !== 'object') qb.counts = {};
    for (var i = 0; i < PRAYER_DEFS.length; i++) {
      var pid = PRAYER_DEFS[i].id;
      qb.counts[pid] = Math.max(0, Math.floor(Number(qb.counts[pid]) || 0));
    }
    qb.includeWitr = !!qb.includeWitr;
    qb.dailyPace = Math.max(1, Math.min(30, Math.floor(Number(qb.dailyPace) || 5)));
    qb.totalLogged = Math.max(0, Math.floor(Number(qb.totalLogged) || 0));
    if (!qb.todayLogged || typeof qb.todayLogged !== 'object') qb.todayLogged = {};
    return qb;
  }

  function getQadaSummary() {
    var qb = ensureQadaBacklog();
    var activeDefs = qb.includeWitr ? PRAYER_DEFS : PRAYER_DEFS.slice(0, 5);
    var totalRemaining = 0;
    var prayers = activeDefs.map(function(def) {
      var rem = qb.counts[def.id] || 0;
      totalRemaining += rem;
      return { id: def.id, label: def.label, icon: def.icon, remaining: rem };
    });
    var tk = _todayKey();
    var todayCount = Math.max(0, Math.floor(Number(qb.todayLogged[tk]) || 0));
    var estDays = totalRemaining > 0 ? Math.ceil(totalRemaining / qb.dailyPace) : 0;
    var estDateLabel = '';
    if (estDays > 0) {
      var target = new Date();
      target.setDate(target.getDate() + estDays);
      estDateLabel = target.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    }
    return {
      counts: qb.counts,
      includeWitr: qb.includeWitr,
      dailyPace: qb.dailyPace,
      totalRemaining: totalRemaining,
      totalLogged: qb.totalLogged,
      todayCount: todayCount,
      estDays: estDays,
      estDateLabel: estDateLabel,
      prayers: prayers
    };
  }

  function estimateQadaBacklog(opts) {
    var o = opts || {};
    var years = Math.max(0, Number(o.years) || 0);
    var months = Math.max(0, Number(o.months) || 0);
    var days = Math.max(0, Number(o.days) || 0);
    var perPrayer = Math.max(0, Math.round(years * 365.25 + months * 30 + days));
    var qb = ensureQadaBacklog();
    if (typeof o.includeWitr === 'boolean') qb.includeWitr = o.includeWitr;
    if (o.dailyPace != null) qb.dailyPace = Math.max(1, Math.min(30, Math.floor(Number(o.dailyPace) || 5)));
    for (var i = 0; i < PRAYER_DEFS.length; i++) {
      var pid = PRAYER_DEFS[i].id;
      qb.counts[pid] = (pid === 'witr' && !qb.includeWitr) ? 0 : perPrayer;
    }
    _setupOpen = false;
    _save();
    renderAllQadaConsistency();
    return getQadaSummary();
  }

  function updateQadaSettings(opts) {
    var o = opts || {};
    var qb = ensureQadaBacklog();
    if (typeof o.includeWitr === 'boolean') qb.includeWitr = o.includeWitr;
    if (o.dailyPace != null) qb.dailyPace = Math.max(1, Math.min(30, Math.floor(Number(o.dailyPace) || 5)));
    if (o.counts && typeof o.counts === 'object') {
      for (var i = 0; i < PRAYER_DEFS.length; i++) {
        var pid = PRAYER_DEFS[i].id;
        if (pid in o.counts) qb.counts[pid] = Math.max(0, Math.floor(Number(o.counts[pid]) || 0));
      }
    }
    _save();
    renderAllQadaConsistency();
    return getQadaSummary();
  }

  function logQadaBacklog(prayerId, delta) {
    var qb = ensureQadaBacklog();
    if (!(prayerId in qb.counts)) return false;
    var step = delta === -1 ? -1 : 1;
    var tk = _todayKey();
    if (step === 1) {
      if (qb.counts[prayerId] <= 0) return false;
      qb.counts[prayerId] -= 1;
      qb.totalLogged += 1;
      qb.todayLogged[tk] = (qb.todayLogged[tk] || 0) + 1;
      if (typeof window !== 'undefined' && typeof window.grantCappedDailyXp === 'function') {
        window.grantCappedDailyXp(10, 'qada_backlog', 10);
      } else {
        _save();
      }
    } else {
      qb.counts[prayerId] += 1;
      if (qb.totalLogged > 0) qb.totalLogged -= 1;
      if ((qb.todayLogged[tk] || 0) > 0) qb.todayLogged[tk] -= 1;
      _save();
    }
    renderAllQadaConsistency();
    return true;
  }

  function computePrayerConsistency(days) {
    var windowDays = days === 30 ? 30 : 7;
    var log = (typeof S !== 'undefined' && S && S.log) ? S.log : {};
    var fard = PRAYER_DEFS.slice(0, 5);
    var stats = {};
    for (var i = 0; i < fard.length; i++) {
      stats[fard[i].id] = { id: fard[i].id, label: fard[i].label, icon: fard[i].icon, onTime: 0, qada: 0, missed: 0, rate: 0, onTimeRate: 0 };
    }
    var weekdaySlots = 0, weekdayDone = 0, weekendSlots = 0, weekendDone = 0;
    var base = new Date();
    for (var offset = 0; offset < windowDays; offset++) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - offset);
      var dk = _todayKey(d);
      var dow = d.getDay();
      var isWeekend = (dow === 5 || dow === 6);
      var entry = log[dk] && log[dk].p ? log[dk].p : {};
      for (var pi = 0; pi < fard.length; pi++) {
        var pid = fard[pi].id;
        var val = entry[pid];
        if (isWeekend) weekendSlots++; else weekdaySlots++;
        if (val === true) {
          stats[pid].onTime++;
          if (isWeekend) weekendDone++; else weekdayDone++;
        } else if (val === 'qada') {
          stats[pid].qada++;
          if (isWeekend) weekendDone++; else weekdayDone++;
        } else {
          stats[pid].missed++;
        }
      }
    }
    var prayers = [];
    var sumDone = 0, sumOnTime = 0, totalSlots = windowDays * fard.length;
    var weakest = null, best = null;
    for (var j = 0; j < fard.length; j++) {
      var st = stats[fard[j].id];
      var completed = st.onTime + st.qada;
      st.rate = Math.round((completed / windowDays) * 100);
      st.onTimeRate = Math.round((st.onTime / windowDays) * 100);
      sumDone += completed;
      sumOnTime += st.onTime;
      prayers.push(st);
      if (!weakest || st.onTimeRate < weakest.onTimeRate || (st.onTimeRate === weakest.onTimeRate && st.rate < weakest.rate)) {
        weakest = st;
      }
      if (!best || st.onTimeRate > best.onTimeRate || (st.onTimeRate === best.onTimeRate && st.rate > best.rate)) {
        best = st;
      }
    }
    var overallRate = totalSlots ? Math.round((sumDone / totalSlots) * 100) : 0;
    var overallOnTimeRate = totalSlots ? Math.round((sumOnTime / totalSlots) * 100) : 0;
    var weekdayRate = weekdaySlots ? Math.round((weekdayDone / weekdaySlots) * 100) : 0;
    var weekendRate = weekendSlots ? Math.round((weekendDone / weekendSlots) * 100) : 0;

    var nudge = null;
    if (sumDone === 0) {
      nudge = {
        title: _tr('Start with one anchor prayer today'),
        desc: _tr('Log any prayer on Home to build your 7-day consistency rhythm.'),
        actionLabel: _tr('Go to Today'),
        onclick: "App.activateTab('today')"
      };
    } else if (weakest && weakest.onTimeRate < 80) {
      var notifOn = (typeof S !== 'undefined' && S && S.notificationsEnabled);
      nudge = {
        title: _tr(weakest.label) + ' ' + _tr('needs gentle focus') + ' (' + _fn(weakest.onTimeRate) + '% ' + _tr('on time') + ')',
        desc: notifOn
          ? _tr('Try pairing it with a calm post-salah dhikr or 1 Qada check-in.')
          : _tr('Enable quiet prayer reminders so this window is easier to catch on time.'),
        actionLabel: notifOn ? _tr('Open Prayer Times') : _tr('Enable Reminders'),
        onclick: notifOn ? "App.activateTab('timer')" : "App.toggleNotifications()"
      };
    } else {
      nudge = {
        title: _tr('Alhamdulillah — strong consistency across all 5 prayers'),
        desc: _tr('Keep your streak steady and use Rest Mode anytime you need a grace pause.'),
        actionLabel: _tr('View Quests'),
        onclick: "App.activateTab('quests')"
      };
    }

    return {
      days: windowDays,
      prayers: prayers,
      overallRate: overallRate,
      overallOnTimeRate: overallOnTimeRate,
      weekdayRate: weekdayRate,
      weekendRate: weekendRate,
      weakestPrayer: weakest,
      bestPrayer: best,
      nudge: nudge
    };
  }

  function _applyEstimatorFromDom() {
    var yEl = document.getElementById('qbEstYears');
    var mEl = document.getElementById('qbEstMonths');
    var dEl = document.getElementById('qbEstDays');
    var wEl = document.getElementById('qbIncludeWitr');
    var pEl = document.getElementById('qbDailyPace');
    estimateQadaBacklog({
      years: yEl ? Number(yEl.value) : 0,
      months: mEl ? Number(mEl.value) : 0,
      days: dEl ? Number(dEl.value) : 0,
      includeWitr: wEl ? !!wEl.checked : false,
      dailyPace: pEl ? Number(pEl.value) : 5
    });
  }

  function _applyManualCountsFromDom() {
    var counts = {};
    for (var i = 0; i < PRAYER_DEFS.length; i++) {
      var pid = PRAYER_DEFS[i].id;
      var inp = document.getElementById('qbInput_' + pid);
      if (inp) counts[pid] = Number(inp.value) || 0;
    }
    var wEl = document.getElementById('qbIncludeWitr');
    var pEl = document.getElementById('qbDailyPace');
    _setupOpen = false;
    updateQadaSettings({
      counts: counts,
      includeWitr: wEl ? !!wEl.checked : undefined,
      dailyPace: pEl ? Number(pEl.value) : undefined
    });
  }

  function _toggleSetup() {
    _setupOpen = !_setupOpen;
    renderQadaBacklogCard('qadaBacklogArea');
  }

  function _setConsistencyDays(d) {
    _consistencyDays = d === 30 ? 30 : 7;
    renderConsistencyCard('consistencyInsightsArea', _consistencyDays);
    renderConsistencyCard('progressConsistencyArea', _consistencyDays);
  }

  function renderQadaBacklogCard(containerId) {
    if (typeof document === 'undefined') return;
    var host = document.getElementById(containerId || 'qadaBacklogArea');
    if (!host) return;
    var sum = getQadaSummary();
    var showForm = _setupOpen || (sum.totalRemaining === 0 && sum.totalLogged === 0);

    var setupHtml = showForm ? (
      '<div class="iq-qb-setup">' +
        '<div class="iq-qb-setup-title">' + _esc(_tr('Estimate Missed Prayers')) + '</div>' +
        '<div class="iq-qb-est-row">' +
          '<label class="iq-qb-field"><span>' + _esc(_tr('Years')) + '</span><input id="qbEstYears" type="number" min="0" max="80" value="0" class="profile-input"></label>' +
          '<label class="iq-qb-field"><span>' + _esc(_tr('Months')) + '</span><input id="qbEstMonths" type="number" min="0" max="11" value="0" class="profile-input"></label>' +
          '<label class="iq-qb-field"><span>' + _esc(_tr('Days')) + '</span><input id="qbEstDays" type="number" min="0" max="30" value="0" class="profile-input"></label>' +
        '</div>' +
        '<div class="iq-qb-opts-row">' +
          '<label class="iq-qb-check"><input id="qbIncludeWitr" type="checkbox"' + (sum.includeWitr ? ' checked' : '') + ' onchange="window.updateQadaSettings({includeWitr:this.checked})"> <span>' + _esc(_tr('Include Witr (Hanafi)')) + '</span></label>' +
          '<label class="iq-qb-pace"><span>' + _esc(_tr('Daily pace')) + '</span><input id="qbDailyPace" type="number" min="1" max="30" value="' + sum.dailyPace + '" class="profile-input" onchange="window.updateQadaSettings({dailyPace:Number(this.value)})"></label>' +
        '</div>' +
        '<div class="iq-qb-setup-actions">' +
          '<button type="button" class="iq-btn-primary" onclick="window._applyQadaEstimator()">' + _esc(_tr('Calculate & Save')) + '</button>' +
        '</div>' +
        '<div class="iq-qb-setup-title" style="margin-top:12px;">' + _esc(_tr('Or Set Exact Counts')) + '</div>' +
        '<div class="iq-qb-manual-grid">' +
          sum.prayers.map(function(p) {
            return '<label class="iq-qb-field"><span>' + _esc(_tr(p.label)) + '</span><input id="qbInput_' + _esc(p.id) + '" type="number" min="0" max="99999" value="' + p.remaining + '" class="profile-input"></label>';
          }).join('') +
        '</div>' +
        '<div class="iq-qb-setup-actions">' +
          '<button type="button" class="iq-btn-secondary" onclick="window._applyQadaManualCounts()">' + _esc(_tr('Save Exact Counts')) + '</button>' +
        '</div>' +
      '</div>'
    ) : '';

    var rowsHtml = sum.prayers.map(function(p) {
      return '<div class="iq-qb-row">' +
        '<div class="iq-qb-row-info">' +
          '<span class="iq-qb-row-ico" aria-hidden="true">' + _ico(p.icon) + '</span>' +
          '<span class="iq-qb-row-name">' + _esc(_tr(p.label)) + '</span>' +
          '<span class="iq-qb-row-rem iq-tabular">' + _fn(p.remaining) + ' ' + _esc(_tr('left')) + '</span>' +
        '</div>' +
        '<div class="iq-qb-row-btns">' +
          '<button type="button" class="iq-qb-btn undo" aria-label="Undo 1 ' + _esc(p.label) + ' Qada" onclick="window.logQadaBacklog(\'' + _esc(p.id) + '\',-1)">-1</button>' +
          '<button type="button" class="iq-qb-btn add"' + (p.remaining <= 0 ? ' disabled' : '') + ' aria-label="Log 1 ' + _esc(p.label) + ' Qada made up" onclick="window.logQadaBacklog(\'' + _esc(p.id) + '\',1)">+1 ' + _esc(_tr('Made Up')) + '</button>' +
        '</div>' +
      '</div>';
    }).join('');

    var pacePct = Math.min(100, Math.round((sum.todayCount / sum.dailyPace) * 100));
    host.innerHTML =
      '<div class="iq-qc-card">' +
        '<div class="iq-qc-head">' +
          '<div class="iq-qc-title-wrap">' +
            '<span class="iq-qc-ico" aria-hidden="true">' + _ico('clock') + '</span>' +
            '<div>' +
              '<h3 class="iq-qc-title">' + _esc(_tr('Historical Qada Backlog')) + '</h3>' +
              '<div class="iq-qc-sub iq-tabular">' +
                (sum.totalRemaining > 0
                  ? _fn(sum.totalRemaining) + ' ' + _esc(_tr('remaining')) + ' · ' + _esc(_tr('Est.')) + ' ' + _esc(sum.estDateLabel) + ' (' + _fn(sum.dailyPace) + '/' + _esc(_tr('day')) + ')'
                  : _esc(_tr('No backlog remaining — track or estimate anytime'))) +
              '</div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="iq-text-btn" onclick="window._toggleQadaSetup()">' + _esc(_tr(showForm ? 'Close' : 'Edit')) + '</button>' +
        '</div>' +
        '<div class="iq-qb-pace-bar">' +
          '<div class="iq-qb-pace-meta iq-tabular"><span>' + _esc(_tr("Today's Qada Pace")) + ': ' + _fn(sum.todayCount) + ' / ' + _fn(sum.dailyPace) + '</span><span>' + _fn(sum.totalLogged) + ' ' + _esc(_tr('lifetime logged')) + '</span></div>' +
          '<div class="iq-hq-bar" aria-hidden="true"><div class="iq-hq-fill" style="width:' + pacePct + '%"></div></div>' +
        '</div>' +
        setupHtml +
        '<div class="iq-qb-rows">' + rowsHtml + '</div>' +
      '</div>';
  }

  function renderConsistencyCard(containerId, days) {
    if (typeof document === 'undefined') return;
    var host = document.getElementById(containerId || 'consistencyInsightsArea');
    if (!host) return;
    var d = days === 30 ? 30 : _consistencyDays;
    var c = computePrayerConsistency(d);

    var barsHtml = c.prayers.map(function(p) {
      var onPct = Math.round((p.onTime / c.days) * 100);
      var qPct = Math.round((p.qada / c.days) * 100);
      return '<div class="iq-ci-row">' +
        '<div class="iq-ci-lbl">' + _ico(p.icon) + ' <span>' + _esc(_tr(p.label)) + '</span></div>' +
        '<div class="iq-ci-track" role="img" aria-label="' + _esc(p.label) + ': ' + p.onTimeRate + '% on time, ' + p.rate + '% total">' +
          '<span class="iq-ci-seg ontime" style="width:' + onPct + '%"></span>' +
          '<span class="iq-ci-seg qada" style="width:' + qPct + '%"></span>' +
        '</div>' +
        '<div class="iq-ci-val iq-tabular">' + _fn(p.rate) + '%</div>' +
      '</div>';
    }).join('');

    host.innerHTML =
      '<div class="iq-qc-card">' +
        '<div class="iq-qc-head">' +
          '<div class="iq-qc-title-wrap">' +
            '<span class="iq-qc-ico" aria-hidden="true">' + _ico('bar-chart-3') + '</span>' +
            '<div>' +
              '<h3 class="iq-qc-title">' + _esc(_tr('Prayer Consistency Insights')) + '</h3>' +
              '<div class="iq-qc-sub iq-tabular">' + _fn(c.overallRate) + '% ' + _esc(_tr('completed')) + ' · ' + _fn(c.overallOnTimeRate) + '% ' + _esc(_tr('on time')) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="iq-ci-toggle" role="tablist" aria-label="' + _esc(_tr('Time range')) + '">' +
            '<button type="button" class="iq-ci-range' + (c.days === 7 ? ' active' : '') + '" role="tab" aria-selected="' + (c.days === 7 ? 'true' : 'false') + '" onclick="window._setConsistencyDays(7)">' + _fn(7) + 'd</button>' +
            '<button type="button" class="iq-ci-range' + (c.days === 30 ? ' active' : '') + '" role="tab" aria-selected="' + (c.days === 30 ? 'true' : 'false') + '" onclick="window._setConsistencyDays(30)">' + _fn(30) + 'd</button>' +
          '</div>' +
        '</div>' +
        '<div class="iq-ci-legend">' +
          '<span><i class="iq-ci-dot ontime"></i>' + _esc(_tr('On Time')) + '</span>' +
          '<span><i class="iq-ci-dot qada"></i>' + _esc(_tr('Qada')) + '</span>' +
          '<span class="iq-ci-split iq-tabular">' + _esc(_tr('Weekdays')) + ': ' + _fn(c.weekdayRate) + '% · ' + _esc(_tr('Fri–Sat')) + ': ' + _fn(c.weekendRate) + '%</span>' +
        '</div>' +
        '<div class="iq-ci-bars">' + barsHtml + '</div>' +
        (c.nudge ? (
          '<div class="iq-ci-nudge">' +
            '<div class="iq-ci-nudge-text">' +
              '<strong>' + _esc(c.nudge.title) + '</strong>' +
              '<span>' + _esc(c.nudge.desc) + '</span>' +
            '</div>' +
            '<button type="button" class="iq-btn-secondary iq-ci-nudge-btn" onclick="' + _esc(c.nudge.onclick) + '">' + _esc(c.nudge.actionLabel) + '</button>' +
          '</div>'
        ) : '') +
      '</div>';
  }

  function renderHomeQadaPill() {
    if (typeof document === 'undefined') return;
    var host = document.getElementById('homeQadaPill');
    if (!host) return;
    var sum = getQadaSummary();
    if (sum.totalRemaining <= 0) {
      host.style.display = 'none';
      host.innerHTML = '';
      return;
    }
    var nextPrayer = sum.prayers.find(function(p) { return p.remaining > 0; }) || sum.prayers[0];
    host.style.display = 'flex';
    host.innerHTML =
      '<div class="iq-home-qada-info">' +
        '<span class="iq-home-qada-ico" aria-hidden="true">' + _ico('clock') + '</span>' +
        '<span class="iq-home-qada-text iq-tabular"><strong>' + _fn(sum.totalRemaining) + '</strong> ' + _esc(_tr('Qada left')) + ' · ' + _fn(sum.todayCount) + '/' + _fn(sum.dailyPace) + ' ' + _esc(_tr('today')) + '</span>' +
      '</div>' +
      '<div class="iq-home-qada-actions">' +
        '<button type="button" class="iq-home-qada-btn primary" onclick="window.logQadaBacklog(\'' + _esc(nextPrayer.id) + '\',1)">+1 ' + _esc(_tr(nextPrayer.label)) + '</button>' +
        '<button type="button" class="iq-home-qada-btn" onclick="App.activateTab(\'timer\')">' + _esc(_tr('Planner')) + '</button>' +
      '</div>';
  }

  function renderAllQadaConsistency() {
    renderQadaBacklogCard('qadaBacklogArea');
    renderConsistencyCard('consistencyInsightsArea', _consistencyDays);
    renderConsistencyCard('progressConsistencyArea', _consistencyDays);
    renderHomeQadaPill();
  }

  window.QadaConsistency = {
    ensureQadaBacklog: ensureQadaBacklog,
    getQadaSummary: getQadaSummary,
    estimateQadaBacklog: estimateQadaBacklog,
    updateQadaSettings: updateQadaSettings,
    logQadaBacklog: logQadaBacklog,
    computePrayerConsistency: computePrayerConsistency,
    renderQadaBacklogCard: renderQadaBacklogCard,
    renderConsistencyCard: renderConsistencyCard,
    renderHomeQadaPill: renderHomeQadaPill,
    renderAllQadaConsistency: renderAllQadaConsistency
  };
  window.estimateQadaBacklog = estimateQadaBacklog;
  window.updateQadaSettings = updateQadaSettings;
  window.logQadaBacklog = logQadaBacklog;
  window.computePrayerConsistency = computePrayerConsistency;
  window.renderAllQadaConsistency = renderAllQadaConsistency;
  window._applyQadaEstimator = _applyEstimatorFromDom;
  window._applyQadaManualCounts = _applyManualCountsFromDom;
  window._toggleQadaSetup = _toggleSetup;
  window._setConsistencyDays = _setConsistencyDays;
})();
