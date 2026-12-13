// ═══════════════════════════════════════════════════════
// 40-DAY HABIT JOURNEYS — persistence, never reset
// ═══════════════════════════════════════════════════════
(function() {
  function journeyProgress(log, journey, startDate, endDate) {
    let completed = 0;
    for (const dk in log) {
      if (dk < startDate || dk > endDate) continue;
      if (log[dk] && log[dk][journey.kind] && log[dk][journey.kind][journey.key]) completed++;
    }
    return completed;
  }
  function journeyStart(state, id, dateStr) {
    const next = Object.assign({}, state, { journeys: Object.assign({}, state.journeys) });
    if (!next.journeys[id]) next.journeys[id] = dateStr;
    return next;
  }
  function gridHTML(completed, target) {
    let h = '<div class="journey-grid">';
    for (let i = 0; i < target; i++) {
      h += `<div class="journey-cell${i < completed ? ' filled' : ''}">${i < completed ? '✓' : ''}</div>`;
    }
    return h + '</div>';
  }
  function renderProgressRing(completed, target, color) {
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    const progress = Math.min(completed / target, 1);
    const offset = circumference * (1 - progress);
    const pct = Math.round(progress * 100);

    return `
      <div class="journey-ring-container">
        <svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="Progress: ${pct}%">
          <circle class="journey-ring-bg" cx="60" cy="60" r="${radius}"/>
          <circle class="journey-ring-progress" cx="60" cy="60" r="${radius}"
            stroke="${color}" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"/>
        </svg>
        <div class="journey-ring-text">${pct}%</div>
      </div>
    `;
  }
  function calculateStreak(log, journey, startDate) {
    let streak = 0;
    let currentDate = today();
    
    while (currentDate >= startDate) {
      const dayLog = log[currentDate];
      if (dayLog && dayLog[journey.kind] && dayLog[journey.kind][journey.key]) {
        streak++;
      } else {
        break;
      }
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 1);
      currentDate = today(d);
    }
    return streak;
  }
  function _jt(s) { return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(s) : s; }
  function _jn(n) { return (typeof window !== 'undefined' && typeof window.iqFormatNum === 'function') ? window.iqFormatNum(n) : String(n); }
  function journeyCard(j, t) {
    const start = S.journeys ? S.journeys[j.id] : undefined;
    const head = `<div class="journey-head"><span class="journey-icon">${iqIcon(j.icon || j.key)}</span>
      <div><div class="journey-name">${_jt(j.name)}</div><div class="journey-desc">${_jt(j.desc)}</div></div></div>`;
    if (!start) {
      return `<div class="journey-card">${head}
        <button type="button" class="iq-pill-btn journey-start" onclick="App.joinJourney('${j.id}')">${_jt('Begin')} ${_jn(j.target)}-${_jt('Day Journey')}</button></div>`;
    }
    const completed = journeyProgress(S.log, j, start, t);
    checkJourneyMilestone(j, completed);
    const done = completed >= j.target;
    const summary = done
      ? _jt('Alhamdulillah, journey complete') + ' ' + iqIcon('sparkles')
      : `${_jt('Day')} ${_jn(completed)} / ${_jn(j.target)} — ${_jt('at your own pace, no rush.')}`;
    const streak = calculateStreak(S.log, j, start);
    const streakText = streak > 0 ? `<div class="journey-streak">${iqIcon('flame')} ${_jn(streak)} ${_jt('day streak')}</div>` : '';
    return `<div class="journey-card">${head}
      <div class="journey-summary">${summary}</div>${streakText}${gridHTML(completed, j.target)}</div>`;
  }
  function checkJourneyMilestone(journey, completed) {
    const milestones = [0.25, 0.5, 0.75].map(p => Math.round(journey.target * p)).filter(m => m < journey.target);
    if (!S.journeyStats) S.journeyStats = {};
    if (!S.journeyStats.milestones) S.journeyStats.milestones = {};
    if (!S.journeyStats.milestones[journey.id]) S.journeyStats.milestones[journey.id] = [];
    const seen = S.journeyStats.milestones[journey.id];
    for (const m of milestones) {
      if (completed >= m && !seen.includes(m)) {
        seen.push(m);
        toast(iqIcon('target'), `Journey Milestone: ${m} days complete!`);
        saveState();
        return true;
      }
    }
    if (completed >= journey.target && !seen.includes(journey.target)) {
      seen.push(journey.target);
      toast(iqIcon('sparkles'), 'Journey Complete! Alhamdulillah!', false, 3000);
      saveState();
      return true;
    }
    return false;
  }
  function checkTierUnlocking() {
    if (!S.journeyStats) return;
    const completed = S.journeyStats.completed || [];
    const unlocked = S.journeyStats.unlockedTiers || ['7day'];
    
    const counts = { '7day': 0, '21day': 0, '40day': 0, '90day': 0 };
    completed.forEach(id => {
      const journey = JOURNEYS.find(j => j.id === id);
      if (journey && counts.hasOwnProperty(journey.tier)) {
        counts[journey.tier]++;
      }
    });
    
    const unlockOrder = ['7day', '21day', '40day', '90day', '365day'];
    for (let i = 0; i < unlockOrder.length - 1; i++) {
      const currentTier = unlockOrder[i];
      const nextTier = unlockOrder[i + 1];
      if (counts[currentTier] >= 3 && !unlocked.includes(nextTier)) {
        unlocked.push(nextTier);
        toast(iqIcon('lock'), `New journeys unlocked: ${nextTier}!`);
      }
    }
    
    S.journeyStats.unlockedTiers = unlocked;
    saveState();
  }
  function getAvailableJourneys() {
    const unlockedTiers = S.journeyStats?.unlockedTiers || ['7day'];
    return JOURNEYS.filter(j => unlockedTiers.includes(j.tier));
  }
  function renderJourneyDashboard() {
    const analytics = getJourneyAnalytics();
    return `
      <div class="journey-dashboard">
        <div class="section-title">${iqIcon('bar-chart-3')} ${_jt('Journey Statistics')}</div>
        <div class="journey-stats-grid">
          <div class="journey-stat-item">
            <div class="journey-stat-num iq-tabular">${_jn(analytics.totalCompleted)}</div>
            <div class="journey-stat-label">${_jt('Completed')}</div>
          </div>
          <div class="journey-stat-item">
            <div class="journey-stat-num iq-tabular">${_jn(analytics.activeJourneys)}</div>
            <div class="journey-stat-label">${_jt('Active')}</div>
          </div>
          <div class="journey-stat-item">
            <div class="journey-stat-num iq-tabular">${_jn(analytics.bestStreak)}</div>
            <div class="journey-stat-label">${_jt('Best Streak')}</div>
          </div>
          <div class="journey-stat-item">
            <div class="journey-stat-num iq-tabular">${_jn(analytics.history.length)}</div>
            <div class="journey-stat-label">${_jt('Total Attempts')}</div>
          </div>
        </div>
      </div>
    `;
  }
  let activeMapTab = 'quests';

  function _mapEsc(s) {
    return (typeof escapeHTML === 'function') ? escapeHTML(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderMapHeroCard() {
    const sObj = (typeof S === 'object' && S) ? S : {};
    const curLv = Math.max(1, Number(sObj.lv) || 1);
    const curXp = Math.max(0, Number(sObj.xp) || 0);
    const curFloor = (typeof xpFor === 'function') ? xpFor(curLv) : 0;
    const nextTarget = (typeof xpFor === 'function') ? xpFor(curLv + 1) : 100;
    const span = Math.max(1, nextTarget - curFloor);
    const pct = Math.min(100, Math.max(4, Math.round(((curXp - curFloor) / span) * 100)));
    const rankName = (typeof lvTitle === 'function') ? lvTitle(curLv) : ('Level ' + curLv);
    const nextRankName = (typeof lvTitle === 'function') ? lvTitle(curLv + 1) : ('Level ' + (curLv + 1));
    const streak = Math.max(0, Number(sObj.cs) || 0);
    const subText = streak > 0
      ? `${_jn(streak)} ${_jt('day streak')} · ${_jt('Alhamdulillah — steady consistency')}`
      : _jt('Alhamdulillah — steady consistency');

    return `<article class="iq-map-hero-card">
      <img class="iq-hero-banner" src="assets/stitch/hero-garden-map.jpg" alt="" decoding="async">
      <div class="iq-map-hero-body">
        <div class="iq-map-hero-top">
          <div style="min-width:0;">
            <div class="iq-map-hero-eyebrow iq-tabular">${_mapEsc(_jt('Level'))} ${_jn(curLv)} &middot; ${_mapEsc(_jt('Next:'))} ${_mapEsc(_jt(nextRankName))}</div>
            <h1 class="iq-map-hero-title">${_mapEsc(_jt(rankName))}</h1>
            <p class="iq-map-hero-sub">${_mapEsc(subText)}</p>
          </div>
          <span class="iq-map-xp-pill iq-tabular">${_jn(curXp)}/${_jn(nextTarget)}</span>
        </div>
        <div class="iq-map-progress" aria-hidden="true"><span style="width:${pct}%"></span></div>
      </div>
    </article>`;
  }

  function renderMapTabs() {
    const tabs = [
      { id: 'quests', label: _jt('Quests') },
      { id: 'stations', label: _jt('Stations') },
      { id: 'seasonal', label: _jt('Seasonal') },
      { id: 'ranks', label: _jt('Ranks') }
    ];
    return `<div role="tablist" aria-label="${_mapEsc(_jt('Journey views'))}" class="iq-single-switcher">
      ${tabs.map(tb => {
        const active = activeMapTab === tb.id;
        return `<button type="button" role="tab" aria-selected="${active ? 'true' : 'false'}" class="iq-single-switcher-tab${active ? ' is-active' : ''}" onclick="window._switchMapTab('${tb.id}')">${_mapEsc(tb.label)}</button>`;
      }).join('')}
    </div>`;
  }

  function renderSeasonalPanel() {
    const cues = (typeof window !== 'undefined' && typeof window.getWorshipDayCues === 'function')
      ? window.getWorshipDayCues(new Date())
      : null;
    const hijriTxt = (cues && cues.hijriText) ? cues.hijriText : '';
    const activeCueTitle = (cues && cues.fastCue)
      ? cues.fastCue
      : ((cues && cues.isFriday) ? _jt("Jumu'ah Mubarak") : _jt('Preparing the Heart for Ramadan'));
    const activeCueSub = (cues && cues.fastCue)
      ? _jt('Recommended voluntary fast day — extra spiritual barakah and XP.')
      : _jt('Consistent daily prayers, dhikr, and Quran build lasting tranquility.');

    return `<section class="iq-map-panel" role="tabpanel">
      <div class="iq-map-panel-head">
        <h2 class="iq-map-panel-title">${_mapEsc(_jt('Hijri Seasons'))}</h2>
        ${hijriTxt ? `<span class="iq-map-panel-meta iq-tabular">${_mapEsc(hijriTxt)}</span>` : ''}
      </div>
      <div class="iq-map-station is-sky">
        <span class="iq-map-station-ico">${iqIcon('moon')}</span>
        <div class="iq-map-station-info">
          <div class="iq-map-station-eyebrow">${_mapEsc(_jt('Active Season'))}${hijriTxt ? ' &middot; ' + _mapEsc(hijriTxt) : ''}</div>
          <div class="iq-map-station-title">${_mapEsc(activeCueTitle)}</div>
          <p class="iq-map-station-desc">${_mapEsc(activeCueSub)}</p>
        </div>
      </div>
      <div class="iq-map-station" role="button" tabindex="0" onclick="App.activateTab('fasting')">
        <span class="iq-map-station-ico">${iqIcon('sparkles')}</span>
        <div class="iq-map-station-info">
          <div class="iq-map-station-title">${_mapEsc(_jt('Ramadan & Sunnah Fasting'))}</div>
          <p class="iq-map-station-desc">${_mapEsc(_jt('Mon & Thu, White Days, Taraweeh & Laylat al-Qadr tracking'))}</p>
        </div>
        <span class="iq-map-station-xp iq-tabular">${_mapEsc(_jt('Open'))}</span>
      </div>
      <div class="iq-map-station" role="button" tabindex="0" onclick="App.activateTab('jumuah')">
        <span class="iq-map-station-ico">${iqIcon('mosque')}</span>
        <div class="iq-map-station-info">
          <div class="iq-map-station-title">${_mapEsc(_jt("Jumu'ah Checklist"))}</div>
          <p class="iq-map-station-desc">${_mapEsc(_jt('Surah Al-Kahf, early arrival, ghusl, and Salawat reminders'))}</p>
        </div>
        <span class="iq-map-station-xp iq-tabular">${_mapEsc(_jt('Weekly'))}</span>
      </div>
    </section>`;
  }

  function renderRankLadderPanel() {
    const sObj = (typeof S === 'object' && S) ? S : {};
    const curLv = Math.max(1, Number(sObj.lv) || 1);
    const lvList = (typeof LEVELS !== 'undefined' && Array.isArray(LEVELS) && LEVELS.length) ? LEVELS : [
      { m: 1, t: 'New Seeker' }, { m: 5, t: 'Whispered Dua' }, { m: 10, t: 'Calm Spirit' },
      { m: 15, t: 'Stillness in Prayer' }, { m: 20, t: 'Steady Pace' }, { m: 30, t: 'Grounded Habit' }
    ];
    let currentIdx = lvList.findIndex(item => curLv <= item.m);
    if (currentIdx === -1) currentIdx = lvList.length - 1;
    const minIdx = Math.max(0, currentIdx - 2);
    const maxIdx = Math.min(lvList.length - 1, currentIdx + 5);
    const visibleTiers = lvList.slice(minIdx, maxIdx + 1);

    const rowsHtml = visibleTiers.map(tier => {
      const idx = lvList.indexOf(tier);
      const isCurrent = idx === currentIdx;
      const isPassed = idx < currentIdx;
      const prevM = idx > 0 ? (lvList[idx - 1].m + 1) : 1;
      const rangeLbl = prevM === tier.m
        ? `${_jt('Level')} ${_jn(tier.m)}`
        : `${_jt('Levels')} ${_jn(prevM)} – ${_jn(tier.m)}`;
      const cls = isCurrent ? ' is-gold' : (isPassed ? ' is-emerald' : '');
      const badgeIcon = isCurrent ? iqIcon('star') : (isPassed ? iqIcon('check') : iqIcon('lock'));
      const rightLabel = isCurrent
        ? `${_jt('Lv')} ${_jn(curLv)}`
        : (isPassed ? _jt('Passed') : `${_jn((typeof xpFor === 'function') ? xpFor(prevM) : prevM * 100)} ${_jt('XP')}`);
      return `<div class="iq-map-station${cls}">
        <span class="iq-map-station-ico">${badgeIcon}</span>
        <div class="iq-map-station-info">
          <div class="iq-map-station-eyebrow">${_mapEsc(rangeLbl)}${isCurrent ? ' (' + _mapEsc(_jt('Current')) + ')' : ''}</div>
          <div class="iq-map-station-title">${_mapEsc(_jt(tier.t))}</div>
        </div>
        <span class="iq-map-station-xp iq-tabular">${_mapEsc(rightLabel)}</span>
      </div>`;
    }).join('');

    return `<section class="iq-map-panel" role="tabpanel">
      <div class="iq-map-panel-head">
        <h2 class="iq-map-panel-title">${_mapEsc(_jt('Rank Progression'))}</h2>
        <span class="iq-map-panel-meta iq-tabular">${_mapEsc(_jt('Level'))} ${_jn(curLv)} / ${_jn(100)}</span>
      </div>
      <div class="iq-map-stations-list">${rowsHtml}</div>
    </section>`;
  }

  function renderJourneys() {
    try {
      const el = document.getElementById('journeyArea');
      if (!el) return;
      const t = today();
      const defs = getAvailableJourneys();
      const analytics = getJourneyAnalytics();
      let panelHtml = '';

      const questArea = document.getElementById('questArea');
      if (activeMapTab === 'quests') {
        panelHtml = '';
        if (questArea) questArea.style.display = 'block';
        if (typeof window.renderQ === 'function' && questArea && !questArea.innerHTML.trim()) {
          window.renderQ();
        }
      } else {
        if (questArea) questArea.style.display = 'none';
        if (activeMapTab === 'seasonal') {
          panelHtml = renderSeasonalPanel();
        } else if (activeMapTab === 'ranks') {
          panelHtml = renderRankLadderPanel();
        } else {
          panelHtml =
            `<div class="iq-map-panel-head">
              <h2 class="iq-map-panel-title">${iqIcon('sprout')} ${_mapEsc(_jt('Spiritual Stations'))}</h2>
              <span class="iq-map-panel-meta iq-tabular">${_jn(analytics.activeJourneys)}/${_jn(defs.length)} ${_mapEsc(_jt('Active'))}</span>
            </div>` +
            renderJourneyDashboard() +
            renderJourneyInsights() +
            `<div class="journey-intro">${_jt('Choose a journey and go at your own pace. A missed day is not a reset — every day you return, your grid keeps growing.')}</div>` +
            defs.map(j => journeyCard(j, t)).join('');
        }
      }

      el.innerHTML = renderMapHeroCard() + renderMapTabs() + panelHtml;
    } catch (e) { console.warn('Render Journeys failed:', e.message); }
  }
  function joinJourney(id) {
    try {
      if (S.journeys[id]) return;
      Object.assign(S, journeyStart(S, id, today()));
      saveState();
      renderJourneys();
    } catch (e) { console.warn('Join journey failed:', e.message); }
  }
  function renderJourneyInsights() {
    const activeJourneys = Object.keys(S.journeys || {});
    if (activeJourneys.length === 0) return '';
    
    const insights = activeJourneys.map(id => {
      const journey = JOURNEYS.find(j => j.id === id);
      if (!journey) return null;
      
      const startDate = S.journeys[id];
      const completed = journeyProgress(S.log, journey, startDate, today());
      const remaining = journey.target - completed;
      const daysSinceStart = Math.max(1, Math.ceil((Date.now() - new Date(startDate).getTime()) / 86400000));
      const pace = Math.round((completed / daysSinceStart) * 100);
      
      return `
        <div class="journey-insight-card">
          <div class="journey-insight-icon">${iqIcon(journey.icon || journey.key)}</div>
          <div class="journey-insight-info">
            <div class="journey-insight-name">${_jt(journey.name)}</div>
            <div class="journey-insight-progress">${remaining > 0 ? `${_jn(remaining)} ${_jt('days remaining')}` : _jt('Complete!')}</div>
            <div class="journey-insight-pace iq-tabular">${_jn(pace)}% ${_jt('daily pace')}</div>
          </div>
        </div>
      `;
    }).filter(Boolean);
    
    if (insights.length === 0) return '';
    
    return `
      <div class="journey-insights">
        <div class="section-title">${iqIcon('trending-up')} ${_jt('Active Journey Progress')}</div>
        ${insights.join('')}
      </div>
    `;
  }
  function getJourneyAnalytics() {
    const stats = S.journeyStats || {};
    return {
      totalCompleted: stats.totalCompleted || 0,
      activeJourneys: Object.keys(S.journeys || {}).length,
      bestStreak: Math.max(...Object.values(stats.bestStreaks || {}), 0),
      history: stats.history || []
    };
  }
  function autoTrackJourneyProgress() {
    const t = today();
    const defs = (typeof JOURNEYS !== 'undefined') ? JOURNEYS : [];
    
    defs.forEach(j => {
      if (!S.journeys[j.id]) return;
      
      const dayLog = S.log[t];
      if (!dayLog) return;
      
      const completed = dayLog[j.kind] && dayLog[j.kind][j.key];
      if (!completed) return;
      
      if (!S.journeyStats) S.journeyStats = {};
      if (!S.journeyStats.lastTracked) S.journeyStats.lastTracked = {};
      if (S.journeyStats.lastTracked[j.id] === t) return;
      
      if (!S.journeyStats.currentStreaks) S.journeyStats.currentStreaks = {};
      
      const previousDate = S.journeyStats.lastTracked[j.id];
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayKey = today(yesterday);
      const currentStreak = previousDate === yesterdayKey ? (S.journeyStats.currentStreaks[j.id] || 0) : 0;
      S.journeyStats.currentStreaks[j.id] = currentStreak + 1;
      S.journeyStats.lastTracked[j.id] = t;
      
      if (typeof window.grantDailyXp === 'function') window.grantDailyXp(15, 'journey|' + j.id + '|' + t);

      if (!S.journeyStats.bestStreaks) S.journeyStats.bestStreaks = {};
      if (S.journeyStats.currentStreaks[j.id] > (S.journeyStats.bestStreaks[j.id] || 0)) {
        S.journeyStats.bestStreaks[j.id] = S.journeyStats.currentStreaks[j.id];
      }
      
      const completedDays = journeyProgress(S.log, j, S.journeys[j.id], t);
      checkJourneyMilestone(j, completedDays);
      if (completedDays >= j.target) {
        recordJourneyCompletion(j.id, S.journeys[j.id], t, completedDays, j.target);
      }
      
      saveState();
    });
  }
  function recordJourneyCompletion(id, startDate, endDate, completedDays, target) {
    if (!S.journeyStats) S.journeyStats = { completed: [], currentStreaks: {}, bestStreaks: {}, totalCompleted: 0, unlockedTiers: ['7day'], history: [] };
    if (!S.journeyStats.completed) S.journeyStats.completed = [];
    if (S.journeyStats.completed.includes(id)) return;
    S.journeyStats.completed.push(id);
    S.journeyStats.totalCompleted++;
    S.journeyStats.history.push({ id, startDate, endDate, completedDays, target });
    saveState();
    checkTierUnlocking();
  }
  window.journeyProgress = journeyProgress;
  window.journeyStart = journeyStart;
  window.gridHTML = gridHTML;
  window.renderProgressRing = renderProgressRing;
  window.renderJourneys = renderJourneys;
  window.joinJourney = joinJourney;
  window.checkJourneyMilestone = checkJourneyMilestone;
  window.getJourneyAnalytics = getJourneyAnalytics;
  window.recordJourneyCompletion = recordJourneyCompletion;
  window.autoTrackJourneyProgress = autoTrackJourneyProgress;
  window.getAvailableJourneys = getAvailableJourneys;
  window.checkTierUnlocking = checkTierUnlocking;
  window._switchMapTab = function(tab) {
    activeMapTab = (tab === 'stations' || tab === 'seasonal' || tab === 'ranks') ? tab : 'quests';
    renderJourneys();
  };
})();
