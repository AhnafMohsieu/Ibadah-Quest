(function() {
  // Pull all content renderers from window into local scope so renderStatic() and
  // renderToday() can call them as bare names without window. prefix.
  const { renderSunnahs, renderDhikr, renderSituationalDhikr, renderDuas, renderStories, renderNames, renderGratitude, renderFasting, renderCharity, renderMemorization, renderMorning, renderEvening, renderSahaba, renderSeerah, renderTafsir, renderAkhirah, renderProphets, renderWomen, renderWudu, renderScholars, renderCommunity, renderFiqh, renderAqeedah, renderJumuah, renderJannah, renderJahannam, renderGrave, renderSigns, renderPrayers, renderVol, renderDeeds, renderTimer, renderPrayerTimes, renderVirtues, renderVicesreturn, renderCharacterpath, renderWorshiprulings, renderWealthoaths, renderFamilylife, renderService, renderWellness } = window;
  // Lucide removed — no-op stub
  function refreshLucideIcons() {}

  // -------------------------------------------------------
  // DIRTY FLAGS — selective panel re-rendering
  // -------------------------------------------------------
  const dirtyPanels = new Set();
  function markDirty(panel) { dirtyPanels.add(panel); }
  function clearDirty() { dirtyPanels.clear(); }

  // Panel name → render function mapping
  const PANEL_RENDERERS = {
    topbar: renderTopBar,
    lv: renderLv,
    str: renderStr,
    today: renderToday,
    quests: renderQ,
    achievements: renderAch,
    progress: renderProg,
    profile: renderProfile,
    overview: renderOverview,
    settings: renderSettings,
    stats: renderStats,
    timer: renderTimer,
    prayertimes: renderPrayerTimes,
    garden: () => window.renderGarden && window.renderGarden(),
    muhasabah: () => window.renderMuhasabahEntry && window.renderMuhasabahEntry(),
    journeys: () => window.renderJourneys && window.renderJourneys(),
    achievementshowcase: () => window.renderAchievementShowcase && window.renderAchievementShowcase(),
    autotrack: () => window.autoTrackJourneyProgress && window.autoTrackJourneyProgress(),
  };

  // -------------------------------------------------------
  // DYNAMIC CONTENT RENDERING
  // -------------------------------------------------------
  const safe = (fn, name) => { try { fn(); } catch(e) { console.warn('Static ' + name + ' failed:', e.message); } };
  function _escD(s) {
    return (typeof window !== 'undefined' && typeof window.escapeHTML === 'function')
      ? window.escapeHTML(s)
      : String(s == null ? '' : s);
  }
  function _fmtN(v) {
    return (typeof window.iqFormatNum === 'function') ? window.iqFormatNum(v) : String(v == null ? '' : v);
  }
  function _tr(k, fallback) {
    if (typeof window.t === 'function') {
      const out = window.t(k);
      if (out && out !== k) return out;
    }
    return fallback || k;
  }

  // Static renderers grouped by tab ID
  // Only the active tab's renderer fires on boot; _lazyRender in activateTab handles the rest.
  var TAB_STATIC_RENDERERS = {
    today: function() {},
    quran: function() { if (typeof window.renderQuran === 'function') safe(window.renderQuran,'Quran'); },
    morning: function() { safe(renderMorning,'Morning'); },
    evening: function() { safe(renderEvening,'Evening'); },
    dhikr: function() { safe(renderDhikr,'Dhikr'); },
    situational: function() { safe(renderSituationalDhikr,'SituationalDhikr'); },
    duas: function() { safe(renderDuas,'Duas'); },
    hadith: function() { if (typeof window.renderHadith === 'function') safe(window.renderHadith,'Hadith'); },
    sunnahs: function() { safe(renderSunnahs,'Sunnahs'); },
    wudu: function() { safe(renderWudu,'Wudu'); },
    jumuah: function() { safe(renderJumuah,'Jumuah'); },
    fasting: function() { safe(renderFasting,'Fasting'); },
    memorization: function() { safe(renderMemorization,'Memorization'); },
    charity: function() {
      safe(renderCharity,'Charity');
      safe(function() { window.renderFinanceTab && window.renderFinanceTab(); },'FinanceTab');
      safe(function() { window.renderZakatCalc && window.renderZakatCalc(); },'ZakatCalc');
    },
    healthlog: function() {
      safe(function() { window.renderHealthLog && window.renderHealthLog(); },'HealthLog');
      safe(renderGratitude,'Gratitude');
    },
    tafsir: function() { safe(renderTafsir,'Tafsir'); },
    aqeedah: function() { safe(renderAqeedah,'Aqeedah'); },
    fiqh: function() { safe(renderFiqh,'Fiqh'); },
    seerah: function() { safe(renderSeerah,'Seerah'); },
    stories: function() { safe(renderStories,'Stories'); },
    akhirah: function() { safe(renderAkhirah,'Akhirah'); },
    jannah: function() { safe(renderJannah,'Jannah'); },
    jahannam: function() { safe(renderJahannam,'Jahannam'); },
    grave: function() { safe(renderGrave,'Grave'); },
    signs: function() { safe(renderSigns,'Signs'); },
    allah_names: function() { safe(renderNames,'Names'); },
    prophets: function() { safe(renderProphets,'Prophets'); },
    sahaba: function() { safe(renderSahaba,'Sahaba'); },
    women: function() { safe(renderWomen,'Women'); },
    scholars_names: function() { safe(renderScholars,'Scholars'); },
    virtues: function() { safe(renderVirtues,'Virtues'); },
    'vices-return': function() { safe(renderVicesreturn,'Vicesreturn'); },
    'character-path': function() { safe(renderCharacterpath,'Characterpath'); },
    'worship-rulings': function() { safe(renderWorshiprulings,'Worshiprulings'); },
    'wealth-oaths': function() { safe(renderWealthoaths,'Wealthoaths'); },
    'family-life': function() { safe(renderFamilylife,'Familylife'); },
    community: function() { safe(renderCommunity,'Community'); },
    service: function() { safe(renderService,'Service'); },
    wellness: function() { safe(renderWellness,'Wellness'); }
  };

  function renderDynamic() {
    if (dirtyPanels.size === 0) return;

    const pageScroll = window.scrollY;
    const volArea = document.getElementById('volArea');
    const deedArea = document.getElementById('deedArea');
    const questArea = document.getElementById('questArea');
    
    const volScroll = volArea ? volArea.scrollTop : 0;
    const deedScroll = deedArea ? deedArea.scrollTop : 0;
    const questScroll = questArea ? questArea.scrollTop : 0;

    const renderSafe = (fn, name) => { try { fn(); } catch(e) { console.warn('Render ' + name + ' failed:', e.message); } };
    for (const panel of dirtyPanels) {
      const fn = PANEL_RENDERERS[panel];
      if (fn) renderSafe(fn, panel);
    }
    clearDirty();

    if (volArea) volArea.scrollTop = volScroll;
    if (deedArea) deedArea.scrollTop = deedScroll;
    if (questArea) questArea.scrollTop = questScroll;
    if (typeof window.scrollTo === 'function') window.scrollTo(0, pageScroll);
    refreshLucideIcons();
  }

  function renderStatic() {
    var activeTab = (window.S && window.S.lastSub) || 'today';
    var fn = TAB_STATIC_RENDERERS[activeTab];
    if (fn) fn();
  }

  const LAZY_HIDDEN_PANELS = {
    achievements: 'panel-trophies',
    achievementshowcase: 'panel-trophies'
  };

  function _shouldDeferHiddenPanel(panel) {
    var panelId = LAZY_HIDDEN_PANELS[panel];
    if (!panelId || typeof document === 'undefined') return false;
    var el = document.getElementById(panelId);
    return !!(el && el.classList && !el.classList.contains('active'));
  }

  function renderAll() {
    document.body.classList.remove('loading');
    for (const panel of Object.keys(PANEL_RENDERERS)) {
      if (_shouldDeferHiddenPanel(panel)) continue;
      dirtyPanels.add(panel);
    }
    renderDynamic();
    renderStatic();
  }

  // Panels rendered exclusively by deferred feature scripts (health, personal
  // goals, spiritual-growth, combos, journeys, seasonal, etc.). At init-time
  // their `window.* && window.*()` guards hit a not-yet-loaded renderer and
  // render nothing, so the post-defer hook must re-render these. The direct
  // panels (topbar/lv/today/...) are already correct after init's renderAll() —
  // re-rendering them a second time is pure waste (boot double-render).
  const DEFERRED_PANELS = [
    'garden', 'muhasabah', 'journeys', 'achievementshowcase', 'autotrack'
  ];
  function renderDeferred() {
    for (const panel of DEFERRED_PANELS) {
      if (_shouldDeferHiddenPanel(panel)) continue;
      dirtyPanels.add(panel);
    }
    return renderDynamic();
  }
  function renderToday() { const s=(fn,n)=>{try{fn();}catch(e){console.warn('Today render '+n+' failed:',e.message);}}; s(renderPrayers,'prayers'); s(renderHomeQuests,'homeQuests'); s(function(){ if (typeof window.renderHomeQadaPill === 'function') window.renderHomeQadaPill(); },'homeQada'); s(renderVol,'vol'); s(renderDeeds,'deeds'); s(function(){ if (typeof window.renderIqFeed === 'function') window.renderIqFeed(); },'iqFeed'); }

  function renderLv() {
    const cres = document.getElementById('headerCrescent');
    if (cres) cres.innerHTML = iqIcon('moon');
    const decoL = document.getElementById('decoLeft');
    if (decoL) decoL.innerHTML = iqIcon('star');
    const decoR = document.getElementById('decoRight');
    if (decoR) decoR.innerHTML = iqIcon('star');
    const lv = document.getElementById('lvNum');
    const title = document.getElementById('lvTitle');
    const bar = document.getElementById('xpBar');
    const label = document.getElementById('xpLabel');
    const prefix = document.getElementById('lvPrefix');
    if (!lv || !title || !bar || !label) return;
    const xp = S.xp || 0;
    const maxLv = (typeof MAX_LEVEL === 'number' ? MAX_LEVEL : 999);
    const cur = xpFor(S.lv), nxt = xpFor(S.lv + 1);
    const prog = xp - cur, need = (nxt - cur) || 1;
    const rem = Math.max(0, nxt - xp);
    if (prefix) prefix.textContent = _tr('Level', 'Level');
    if (typeof window !== 'undefined' && window.IQMotion) window.IQMotion.rollNumber(lv, _fmtN(S.lv));
    else lv.textContent = _fmtN(S.lv);
    title.textContent = _tr(lvTitle(S.lv), lvTitle(S.lv));
    bar.style.width = (S.lv >= maxLv ? 100 : Math.min(100, (prog / need) * 100)) + '%';
    label.textContent = (S.lv >= maxLv)
      ? (_fmtN(xp) + ' XP · ' + _tr('Max Level', 'Max Level'))
      : (_fmtN(prog) + ' / ' + _fmtN(need) + ' XP · ' + _fmtN(rem) + ' ' + _tr('to Lv', 'to Lv') + ' ' + _fmtN(S.lv + 1));
  }
  function renderStr() {
    const fire = document.getElementById('streakFire');
    if (fire) {
      fire.innerHTML = typeof iqIcon === 'function' ? iqIcon('flame') : '🔥';
    }
    const days = document.getElementById('strDays');
    const best = document.getElementById('bestStr');
    const msg = document.getElementById('strMsg');
    if (!days || !best || !msg) return;
    const curStreak = S.cs || 0;
    const barEl = days.closest ? days.closest('.streak-bar') : null;
    if (barEl && barEl.classList) barEl.classList.toggle('is-zero', curStreak === 0);
    days.textContent = _fmtN(curStreak) + ' ' + _tr('Day Streak', 'Day Streak');
    best.textContent = _fmtN(S.bs || 0);
    if (typeof document !== 'undefined' && typeof document.querySelector === 'function') {
      const bestLbl = document.querySelector('.streak-best .best-label');
      if (bestLbl) bestLbl.textContent = _tr('Best', 'Best');
    }
    const rawMsg = (STREAK_MSGS.find(x => curStreak >= x.m) || { t: 'Legendary!' }).t;
    msg.textContent = _tr(rawMsg, rawMsg);
  }

  // ── Quests ──
  function _questIcon(desc) {
    const t = String(desc || '').toLowerCase();
    if (t.includes('pray') || t.includes('prayer')) return iqIcon('mosque');
    if (t.includes('quran') || t.includes('kahf')) return iqIcon('book-open');
    if (t.includes('charity')) return iqIcon('hand-heart');
    if (t.includes('fast')) return iqIcon('moon');
    if (t.includes('deed')) return iqIcon('star');
    if (t.includes('streak') || t.includes('day')) return iqIcon('flame');
    if (t.includes('dhikr') || t.includes('adhkar') || t.includes('istighfar')) return iqIcon('beads');
    if (t.includes('memorize')) return iqIcon('brain');
    return iqIcon('target');
  }

  function renderHomeQuests() {
    const host = document.getElementById('homeQuestArea');
    if (!host || typeof S === 'undefined' || !S) return;
    const daily = Array.isArray(S.dq) ? S.dq : [];
    if (!daily.length) {
      host.innerHTML = '';
      return;
    }
    const doneCount = daily.filter(q => q.done).length;
    const pct = Math.round((doneCount / daily.length) * 100);
    const rows = daily.map(q => {
      const d = !!q.done;
      const icon = _questIcon(q.d);
      const qPct = d ? 100 : 10;
      return `<button type="button" class="iq-hq-item${d ? ' done' : ''}" onclick="App.toggleQuest('${_escD(q.id)}','daily',${Number(q.xp) || 0})" aria-pressed="${d ? 'true' : 'false'}">
        <div class="iq-hq-item-top">
          <span class="iq-hq-check" aria-hidden="true">${d ? iqIcon('check') : icon}</span>
          <span class="iq-hq-label">${_escD(_tr(q.d, q.d))}</span>
          <span class="iq-hq-xp iq-tabular">+${_fmtN(q.xp)} XP</span>
        </div>
        <div class="iq-hq-item-bar" aria-hidden="true"><span class="iq-hq-item-fill" style="width:${qPct}%"></span></div>
      </button>`;
    }).join('');
    host.innerHTML = `
      <div class="iq-home-quests-card">
        <div class="iq-hq-head">
          <div class="iq-hq-title-wrap">
            <span class="iq-hq-ico" aria-hidden="true">${iqIcon('scroll')}</span>
            <h2 class="iq-hq-title">${_escD(_tr('Daily Quests', 'Daily Quests'))}</h2>
            <span class="iq-num-pill iq-tabular">${_fmtN(doneCount)} / ${_fmtN(daily.length)}</span>
          </div>
        </div>
        <div class="iq-hq-bar" aria-hidden="true"><div class="iq-hq-fill" style="width:${pct}%"></div></div>
        <div class="iq-hq-list">${rows}</div>
      </div>`;
  }

  function renderQ() {
    renderHomeQuests();
    const questArea = document.getElementById('questArea');
    if (!questArea) return;
    const openStates = Array.from(questArea.querySelectorAll('details.cat-details')).map(d => d.open);

    const renderQuestRow = (q, type) => {
      const d = !!q.done;
      const icon = _questIcon(q.d);
      return `<button type="button" class="iq-quest-card-row${d ? ' is-done' : ''}" onclick="App.toggleQuest('${q.id}','${type}',${q.xp})">
        <span class="iq-quest-card-icon">${d ? iqIcon('check') : icon}</span>
        <span class="iq-quest-card-info">
          <span class="iq-quest-card-title">${_escD(_tr(q.d, q.d))}</span>
        </span>
        <span class="iq-quest-xp-pill iq-tabular">+${_fmtN(q.xp)} XP</span>
      </button>`;
    };

    const renderQuestGroup = (title, quests, type, isOpen) => {
      if (!quests || quests.length === 0) return '';
      const total = quests.length;
      const completed = quests.filter(q => q.done).length;
      return `<details class="cat-details"${isOpen ? ' open' : ''}><summary><div style="display:flex;justify-content:space-between;align-items:center;flex:1;"><span>${title}</span><span class="iq-num-pill iq-tabular">${_fmtN(completed)} / ${_fmtN(total)}</span></div></summary><div class="iq-quest-card-list" style="padding:0 12px 12px;margin-top:8px;">${quests.map(q => renderQuestRow(q, type)).join('')}</div></details>`;
    };

    const wq = Array.isArray(S.wq) ? S.wq : [];
    const wDone = wq.filter(q => q.done).length;
    let h = `
      <div class="iq-quest-section-head">
        <h2 class="iq-worship-section-title">${_escD(_tr('Weekly Quests', 'Weekly Quests'))}</h2>
        <span class="iq-num-pill iq-tabular">${_fmtN(wDone)} / ${_fmtN(wq.length)}</span>
      </div>
      <div class="iq-quest-card-list">${wq.map(q => renderQuestRow(q, 'weekly')).join('')}</div>`;
    h += renderQuestGroup(iqIcon('calendar-days') + ' ' + _escD(_tr('Monthly Quests', 'Monthly Quests')), S.mq, 'monthly', !!openStates[0]);
    h += renderQuestGroup(iqIcon('calendar-check') + ' ' + _escD(_tr('Yearly Quests', 'Yearly Quests')), S.yq, 'yearly', !!openStates[1]);
    h += renderQuestGroup(iqIcon('star') + ' ' + _escD(_tr('Lifetime Quests', 'Lifetime Quests')), S.lq, 'lifetime', !!openStates[2]);
    h += `<div style="text-align:center;margin-top:16px;color:var(--text2);">${_escD(_tr('Total quests completed', 'Total quests completed'))}: <strong class="iq-tabular" style="color:var(--sc-primary, #005F34)">${_fmtN(S.tq || 0)}</strong></div>`;

    questArea.innerHTML = h;
  }

  // ── Achievements ──
  let _achFilter = 'all';
  function setAchFilter(f) {
    _achFilter = f || 'all';
    renderAch();
  }
  window.setAchFilter = setAchFilter;

  function getBadgesSwitcherHtml(activeTab) {
    const tabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'trophies', label: 'Badges' },
      { id: 'stats', label: 'Analytics' },
      { id: 'settings', label: 'Settings' }
    ];
    return `<div class="iq-single-switcher" role="tablist" aria-label="${_escD(_tr('Badges and Progress', 'Badges and Progress'))}">` +
      tabs.map(function(tb) {
        const active = tb.id === activeTab;
        return `<button type="button" role="tab" aria-selected="${active ? 'true' : 'false'}" class="iq-single-switcher-tab${active ? ' is-active' : ''}" data-action="switch-tab" data-tab="${tb.id}">${_escD(_tr(tb.label, tb.label))}</button>`;
      }).join('') +
    '</div>';
  }

  function renderBadgesHeaderAndStreakHtml() {
    const cnt = Object.keys(S.ua || {}).length;
    const total = ACHS.length;
    const curLv = S.lv || 1;
    const curStreak = S.cs || 0;
    const graceOn = !!S.graceMode;
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const checkSvg = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    const rhythmCells = [];
    for (let offset = 6; offset >= 0; offset--) {
      const dObj = new Date();
      dObj.setDate(dObj.getDate() - offset);
      const dk = (typeof today === 'function') ? today(dObj) : dObj.toISOString().slice(0, 10);
      const dLog = (S.log && S.log[dk]) || null;
      const pCount = dLog && dLog.p ? Object.values(dLog.p).filter(Boolean).length : 0;
      const complete = pCount >= 5;
      const partial = pCount > 0 && pCount < 5;
      const isTodayCell = offset === 0;
      const cls = 'iq-rhythm-day' + (complete ? ' complete' : (partial ? ' partial' : '')) + (isTodayCell ? ' today' : '');
      const marker = complete ? checkSvg : (partial ? `<span class="iq-rhythm-count iq-tabular">${_fmtN(pCount)}</span>` : '');
      rhythmCells.push(`<div class="${cls}" title="${_escD(dk)}: ${pCount}/5"><span class="iq-rhythm-dot" aria-hidden="true">${marker}</span><span class="iq-rhythm-lbl">${dayLetters[dObj.getDay()]}</span></div>`);
    }

    return `<div class="iq-badges-stitch-head iq-practice-page-head">
      <div style="min-width:0;">
        <h1 class="iq-today-title">${_escD(_tr('Progress & Badges', 'Progress & Badges'))}</h1>
        <p class="iq-today-meta iq-tabular">${iqIcon('trophy')} <span>${_escD(_tr('Level', 'Level'))} ${_fmtN(curLv)} &middot; ${_fmtN(cnt)} ${_escD(_tr('of', 'of'))} ${_fmtN(total)} ${_escD(_tr('medals unlocked', 'medals unlocked'))}</span></p>
      </div>
      ${graceOn ? `<span class="iq-practice-xp-pill">${_escD(_tr('Grace Active', 'Grace Active'))}</span>` : ''}
    </div>
    <section class="iq-badges-streak-card" aria-label="${_escD(_tr('Weekly Streak', 'Weekly Streak'))}">
      <div class="iq-badges-streak-top">
        <span class="iq-badges-streak-title iq-tabular">${_fmtN(curStreak)}-${_escD(_tr('Day Streak', 'Day Streak'))}</span>
        <button type="button" class="iq-grace-pill${graceOn ? ' is-active' : ''}" onclick="window.toggleGraceMode && window.toggleGraceMode()" aria-pressed="${graceOn ? 'true' : 'false'}" title="${_escD(_tr('Grace Mode: keeps your streak safe on exempt days', 'Grace Mode: keeps your streak safe on exempt days'))}">
          ${iqIcon('shield')}
          <span>${_escD(_tr('Grace Mode', 'Grace Mode'))}</span>
        </button>
      </div>
      <div class="iq-rhythm-strip">${rhythmCells.join('')}</div>
    </section>`;
  }

  function renderAch() {
  const cnt = Object.keys(S.ua).length;
  const total = ACHS.length;
  const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;
  const hasArt = typeof window.renderAchievementBadge === 'function';
  const hasIcon = typeof window.renderAchievementIcon === 'function';

  const swHtml = getBadgesSwitcherHtml('trophies');
  const swEl = document.getElementById('trophiesSwitcherArea');
  let h = '';
  if (swEl) {
    swEl.innerHTML = swHtml;
  } else {
    h += swHtml;
  }

  h += '<div class="ach-header ach-header--bleed">';
  h += '<img class="iq-hero-banner" src="assets/stitch/hero-badges-treasury.jpg" alt="" decoding="async">';
  h += '<div class="iq-worship-hero-scrim" aria-hidden="true"></div>';
  h += '<div class="ach-header-body">';
  h += `<div class="section-title">${hasIcon ? window.renderAchievementIcon('achievements') : iqIcon('trophy')} ${_escD(_tr('Trophy Cabinet', 'Trophy Cabinet'))}</div>`;
  h += `<div class="ach-progress"><span class="ach-progress-bar" style="width:${pct}%"></span></div>`;
  h += `<div class="ach-progress-text iq-tabular">${_fmtN(cnt)} / ${_fmtN(total)} ${_escD(_tr('Unlocked', 'Unlocked'))} (${_fmtN(pct)}%)</div>`;
  h += '<div class="ach-filters" role="group" aria-label="Filter trophies">';
  const filters = [
    { key: 'all', label: _tr('All', 'All') + ' (' + _fmtN(total) + ')' },
    { key: 'unlocked', label: _tr('Unlocked', 'Unlocked') + ' (' + _fmtN(cnt) + ')' },
    { key: 'locked', label: _tr('Locked', 'Locked') + ' (' + _fmtN(Math.max(0, total - cnt)) + ')' }
  ];
  filters.forEach(fl => {
    h += `<button type="button" class="ach-filter-btn${_achFilter === fl.key ? ' active' : ''}" onclick="window.setAchFilter('${fl.key}')">${_escD(fl.label)}</button>`;
  });
  h += '</div>';
  h += '</div>';
  h += '</div>';

  const visibleAchs = ACHS.filter(a => {
    const u = !!S.ua[a.id];
    if (_achFilter === 'unlocked') return u;
    if (_achFilter === 'locked') return !u;
    return true;
  });

  h += '<div class="ach-grid">';
  h += visibleAchs.map(a => {
    const u = !!S.ua[a.id];
    const tierIcon = a.tier === 'jannah' ? iqIcon('kaaba') : a.tier === 'mythic' ? iqIcon('crown') : a.tier === 'legendary' ? iqIcon('award') : a.tier === 'diamond' ? iqIcon('gem') : a.tier === 'platinum' ? iqIcon('gem') : a.tier === 'gold' ? iqIcon('trophy') : a.tier === 'silver' ? iqIcon('medal') : iqIcon('star');
    const badgeVisual = hasArt
      ? window.renderAchievementBadge(a, { unlocked: u, size: 'md' })
      : `<div class="ach-icon">${u ? (iqIcon(a.icon || a.id || a.name) || tierIcon) : iqIcon('lock')}</div>`;
    return `<div class="ach-card${u ? ' unlocked' : ' locked'} tier-${_escD(a.tier)}" ${u ? `onclick="window.featureAchievement && window.featureAchievement('${_escD(a.id)}')" role="button" tabindex="0" title="${_escD(_tr('Tap to feature in showcase', 'Tap to feature in showcase'))}"` : ''}>
      <div class="ach-badge-wrap">${badgeVisual}</div>
      <div class="ach-name">${_escD(_tr(a.name, a.name))}</div>
      <div class="ach-desc">${_escD(_tr(a.desc, a.desc))}</div>
      <div class="ach-card-footer">
        <span class="ach-rarity-tag tier-${_escD(a.tier)}">${_escD(_tr(a.tier, a.tier))}</span>
        <span class="ach-status-tag">${_escD(u ? _tr('Unlocked', 'Unlocked') : _tr('Locked', 'Locked'))}</span>
      </div>
    </div>`;
  }).join('');
  h += '</div>';

  if (cnt === 0 && _achFilter === 'unlocked') {
    h += `<div class="ach-empty">${_escD(_tr('No trophies yet. Start completing deeds to earn your first!', 'No trophies yet. Start completing deeds to earn your first!'))}</div>`;
  } else if (visibleAchs.length === 0) {
    h += `<div class="ach-empty">${_escD(_tr('All trophies in this view are complete!', 'All trophies in this view are complete!'))}</div>`;
  }

  var aEl = document.getElementById('achArea');
  if (aEl) aEl.innerHTML = h;
  if (typeof window.renderAchievementShowcase === 'function') window.renderAchievementShowcase();
}

  // ── Progress / Calendar ──
  function renderProg() {
    const now = new Date();
    const tk = today();
    const calY = window.calViewYear, calM = window.calViewMonth;
    const vY = (calY == null ? now.getFullYear() : calY);
    const vM = (calM == null ? now.getMonth() : calM);
    const dim = new Date(vY, vM + 1, 0).getDate();
    const fd = new Date(vY, vM, 1).getDay();
    const loc = (typeof I18N !== 'undefined' && I18N.lang) ? I18N.lang : 'en';
    const gMonthName = new Date(vY, vM, 1).toLocaleString(loc, { month: 'long' });
    const isCurrentMonth = calY === now.getFullYear() && calM === now.getMonth();

    let cal = '<div class="cal-header">';
    cal += '<div class="cal-nav"><button type="button" aria-label="Previous month" onclick="App.calPrevMonth()"><span class="iq-mirror-icon">◀</span></button></div>';
    cal += '<div class="cal-header-info">';
    cal += `<h3>${gMonthName} ${_fmtN(vY)}</h3>`;
    const hMonth = (typeof window.HIJRI_MONTHS_AR !== 'undefined' && window.HIJRI_MONTHS_AR[window.calViewHijriM - 1]) || '';
    cal += `<div class="cal-hijri-title">${hMonth} ${_fmtN(window.calViewHijriY || '')} ${_escD(_tr('AH', 'AH'))}</div>`;
    cal += '</div>';
    cal += '<div class="cal-nav">';
    if (!isCurrentMonth) cal += '<button type="button" class="cal-today-btn" onclick="App.calGoToday()">' + _escD(_tr('Today', 'Today')) + '</button> ';
    cal += '<button type="button" aria-label="Next month" onclick="App.calNextMonth()"><span class="iq-mirror-icon">▶</span></button>';
    cal += '</div></div>';

    cal += '<div class="cal-grid">';
    for (let i = 0; i < 7; i++) {
      const wEn = (typeof window.WEEKDAYS_EN !== 'undefined' && window.WEEKDAYS_EN[i]) || ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][i];
      const wAr = (typeof window.WEEKDAYS_AR !== 'undefined' && window.WEEKDAYS_AR[i]) || '';
      const wRom = (typeof window.WEEKDAYS_ROM !== 'undefined' && window.WEEKDAYS_ROM[i]) || '';
      cal += `<div class="cal-weekday">${_escD(_tr(wEn, wEn))}<br><span class="cal-weekday ar">${wAr}</span><br><span class="cal-weekday rom">${wRom}</span></div>`;
    }

    for (let i = 0; i < fd; i++) cal += '<div class="cal-day empty"></div>';

    for (let d = 1; d <= dim; d++) {
      const dk = today(new Date(window.calViewYear, window.calViewMonth, d));
      const log = S.log[dk];
      const cnt = log ? Object.values(log.p || {}).filter(v => v).length : 0;
      let cls = cnt >= 5 ? 'good' : (cnt > 0 ? 'ok' : (dk < tk && log ? 'bad' : ''));
      if (dk === tk) cls += ' now';

      const h = (typeof gregorianToHijri === "function") ? gregorianToHijri(window.calViewYear, window.calViewMonth + 1, d) : ((typeof window !== "undefined" && typeof window.gregorianToHijri === "function") ? window.gregorianToHijri(window.calViewYear, window.calViewMonth + 1, d) : { day: d, month: 1, year: 1448 });
      const hDay = (h && h.day) || d;

      cal += `<div class="cal-day ${cls}"><span class="g-date iq-tabular">${_fmtN(d)}</span><span class="h-date iq-tabular">${_fmtN(hDay)}</span></div>`;
    }
    cal += '</div>';

    cal += '<div class="cal-legend">';
    cal += `<div class="cal-legend-item"><div class="cal-legend-dot" style="background:var(--green);"></div>${_escD(_tr('5 prayers', '5 prayers'))}</div>`;
    cal += `<div class="cal-legend-item"><div class="cal-legend-dot" style="background:var(--orange);"></div>${_escD(_tr('Some prayers', 'Some prayers'))}</div>`;
    cal += `<div class="cal-legend-item"><div class="cal-legend-dot" style="background:var(--red);"></div>${_escD(_tr('Missed', 'Missed'))}</div>`;
    cal += `<div class="cal-legend-item"><div class="cal-legend-dot" style="background:var(--accent);"></div>${_escD(_tr('Today', 'Today'))}</div>`;
    cal += '</div>';

    const calEl = document.getElementById('calArea');
    if (calEl) calEl.innerHTML = cal;
    const statEl = document.getElementById('statArea');
    if (statEl) statEl.innerHTML = '';
    if (typeof window.renderGarden === 'function') window.renderGarden();
    if (typeof window.renderConsistencyCard === 'function') window.renderConsistencyCard('progressConsistencyArea');
  }

  function renderGardenCalendarSummaryHtml() {
    const now = new Date();
    const vY = (window.calViewYear == null ? now.getFullYear() : window.calViewYear);
    const vM = (window.calViewMonth == null ? now.getMonth() : window.calViewMonth);
    const dim = new Date(vY, vM + 1, 0).getDate();
    let perfectDays = 0;
    for (let d = 1; d <= dim; d++) {
      const dk = (typeof today === 'function') ? today(new Date(vY, vM, d)) : `${vY}-${String(vM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const log = S.log && S.log[dk];
      const cnt = log && log.p ? Object.values(log.p).filter(Boolean).length : 0;
      if (cnt >= 5) perfectDays++;
    }
    return `<section class="iq-overview-garden-card" aria-label="${_escD(_tr('Spiritual Garden & Monthly Calendar', 'Spiritual Garden & Monthly Calendar'))}">
      <div class="iq-worship-section-head" style="margin-bottom:0;">
        <h2 class="iq-worship-section-title">${iqIcon('sprout')} ${_escD(_tr('Spiritual Garden & Monthly Calendar', 'Spiritual Garden & Monthly Calendar'))}</h2>
        <span class="iq-know-emerald-pill iq-tabular">${_fmtN(perfectDays)}/${_fmtN(dim)} ${_escD(_tr('days', 'days'))}</span>
      </div>
    </section>`;
  }

  function renderWorshipModulesHtml() {
    const isModOn = (typeof window.isWorshipModuleEnabled === 'function')
      ? window.isWorshipModuleEnabled
      : function(k) { return !S.enabledModules || S.enabledModules[k] !== false; };
    const modules = [
      { key: 'fasting', icon: 'moon', title: 'Fasting', desc: 'Sunnah & Ramadan fasts tracker in Practice' }
    ];
    const activeCount = modules.filter(m => !!isModOn(m.key)).length;
    return `<section class="iq-overview-modules-card" aria-label="${_escD(_tr('Customize Worship Modules', 'Customize Worship Modules'))}">
      <div class="iq-worship-section-head iq-modules-head">
        <div>
          <h2 class="iq-worship-section-title">${iqIcon('sliders')} ${_escD(_tr('Customize Worship Modules', 'Customize Worship Modules'))}</h2>
          <p class="iq-modules-sub">${_escD(_tr('Show or hide optional trackers in your Practice tab.', 'Show or hide optional trackers in your Practice tab.'))}</p>
        </div>
        <span class="iq-modules-count iq-tabular">${_fmtN(activeCount)}/${_fmtN(modules.length)} ${_escD(_tr('active', 'active'))}</span>
      </div>
      <div class="iq-overview-modules-grid">
        ${modules.map(m => {
          const enabled = !!isModOn(m.key);
          return `<button type="button" class="iq-module-toggle-card${enabled ? ' is-active' : ''}" role="switch" aria-checked="${enabled ? 'true' : 'false'}" data-action="toggle-worship-module" data-module="${m.key}">
            <span class="iq-module-toggle-ico">${iqIcon(m.icon)}</span>
            <span class="iq-module-toggle-info">
              <span class="iq-module-toggle-title">${_escD(_tr(m.title, m.title))}</span>
              <span class="iq-module-toggle-sub">${_escD(_tr(m.desc, m.desc))}</span>
            </span>
            <span class="iq-module-switch" aria-hidden="true"><span class="iq-module-switch-thumb"></span></span>
          </button>`;
        }).join('')}
      </div>
    </section>`;
  }

  function renderSettingsHubHtml() {
    const esc = _escD;
    const avatar = esc(S.avatar || '');
    const joinDate = S.joinDate ? new Date(S.joinDate).toLocaleDateString('en', { month: 'long', year: 'numeric' }) : null;
    const curLang = (S && S.lang) || 'en';
    const curTheme = (S && S.theme) || 'light';
    const curNum = (S && S.numerals) || 'auto';
    const curBnTerm = (S && S.bnTermMode) || 'namaz';
    const curScale = (S && typeof S.scriptScale === 'number') ? S.scriptScale : 1;
    const curHijriOff = (S && typeof S.hijriOffset === 'number') ? S.hijriOffset : 0;
    const notifPrefs = (S && S.notificationSettings) || { prayers: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, quietStart: '22:30', quietEnd: '04:30', quietEnabled: true };
    const cloudStatus = (typeof window !== 'undefined' && window.CloudSync && typeof window.CloudSync.getStatus === 'function')
      ? window.CloudSync.getStatus()
      : null;
    const cloudEmail = cloudStatus && cloudStatus.user && cloudStatus.user.email ? cloudStatus.user.email : null;
    const displayIdentity = cloudEmail || (currentUser === 'default' ? _tr('Guest', 'Guest') : currentUser);
    const prayerCfg = (typeof window.getPrayerSettings === 'function') ? window.getPrayerSettings() : null;
    const prayerSummary = prayerCfg
      ? `${prayerCfg.label || _tr('Default Location', 'Default Location')} · ${prayerCfg.asrSchool === 'hanafi' ? _tr('Hanafi', 'Hanafi') : _tr('Standard', 'Standard')}`
      : _tr('Location, calculation method & Qibla', 'Location, calculation method & Qibla');

    let h = `<div class="section-title">${iqIcon('settings')} ${esc(_tr('Settings & Account Hub', 'Settings & Account Hub'))}</div>`;

    h += `<div class="profile-identity">
      <div class="profile-avatar-wrap" role="button" tabindex="0" aria-label="${esc(_tr('Change avatar', 'Change avatar'))}" onclick="App.toggleAvatarPicker()">
        <span class="profile-avatar">${avatar || iqIcon('user')}</span>
      </div>
      <div class="profile-info">
        <h2 class="profile-name">${esc(displayIdentity)}</h2>
        <div class="profile-level iq-tabular">${esc(_tr('Level', 'Level'))} ${_fmtN(S.lv)} &middot; ${esc(_tr(lvTitle(S.lv), lvTitle(S.lv)))}</div>
        ${joinDate ? `<div class="profile-join">${esc(_tr('Member since', 'Member since'))} ${esc(joinDate)}</div>` : ''}
      </div>
    </div>`;

    h += '<div class="profile-stats">';
    h += `<div class="stat-card"><div class="stat-num iq-tabular">${_fmtN(S.xp)}</div><div class="stat-label">${esc(_tr('Total XP', 'Total XP'))}</div></div>`;
    h += `<div class="stat-card"><div class="stat-num iq-tabular">${_fmtN(S.tp)}</div><div class="stat-label">${esc(_tr('Prayers', 'Prayers'))}</div></div>`;
    h += `<div class="stat-card"><div class="stat-num iq-tabular">${_fmtN(S.cs)}</div><div class="stat-label">${esc(_tr('Streak', 'Streak'))}</div></div>`;
    const achIconHtml = typeof window.renderAchievementIcon === 'function' ? window.renderAchievementIcon('achievements') : iqIcon('trophy');
    h += `<div class="stat-card"><div class="stat-icon">${achIconHtml}</div><div class="stat-num iq-tabular">${_fmtN(Object.keys(S.ua || {}).length)}</div><div class="stat-label">${esc(_tr('Achievements', 'Achievements'))}</div></div>`;
    h += '</div>';

    h += '<div class="profile-settings">';

    // 1. Language, Glossary & Numerals (collapsible dropdown)
    const langSummary = (curLang === 'bn' ? 'বাংলা' : curLang === 'ar' ? 'العربية' : 'English')
      + ' · ' + (curNum === 'western' ? '0–9' : curNum === 'bangla' ? '০–৯' : curNum === 'arabic' ? '٠–٩' : _tr('Auto', 'Auto'));
    h += '<details class="iq-setting-row iq-setting-dropdown">';
    h += `<summary class="iq-setting-dropdown-head"><span class="iq-setting-dropdown-title">${iqIcon('globe')} ${esc(_tr('Language & Script', 'Language & Script'))}</span><span class="iq-setting-dropdown-meta">${esc(langSummary)} <span class="iq-setting-chevron" aria-hidden="true">▾</span></span></summary>`;
    h += '<div class="iq-setting-dropdown-body">';
    h += '<div class="iq-seg-group" role="group" aria-label="Language">';
    h += `<button type="button" class="iq-seg-btn${curLang === 'en' ? ' active' : ''}" onclick="App.iqSetLanguage && App.iqSetLanguage('en')">English</button>`;
    h += `<button type="button" class="iq-seg-btn${curLang === 'bn' ? ' active' : ''}" onclick="App.iqSetLanguage && App.iqSetLanguage('bn')">বাংলা (Bangla)</button>`;
    h += `<button type="button" class="iq-seg-btn${curLang === 'ar' ? ' active' : ''}" onclick="App.iqSetLanguage && App.iqSetLanguage('ar')">العربية (Arabic)</button>`;
    h += '</div>';
    h += `<div class="iq-setting-label" style="margin-top:12px;"><span>${esc(_tr('Bangla Glossary Terms', 'Bangla Glossary Terms'))}</span></div>`;
    h += '<div class="iq-seg-group" role="group" aria-label="Bangla glossary preference">';
    h += `<button type="button" class="iq-seg-btn${curBnTerm === 'namaz' ? ' active' : ''}" onclick="App.iqSetBnTermMode && App.iqSetBnTermMode('namaz')">নামাজ &middot; রোজা (Familiar)</button>`;
    h += `<button type="button" class="iq-seg-btn${curBnTerm === 'salat' ? ' active' : ''}" onclick="App.iqSetBnTermMode && App.iqSetBnTermMode('salat')">সালাত &middot; সিয়াম (Classical)</button>`;
    h += '</div>';
    h += `<div class="iq-setting-label" style="margin-top:12px;"><span>${esc(_tr('Numeral Digits', 'Numeral Digits'))}</span></div>`;
    h += '<div class="iq-seg-group" role="group" aria-label="Digit numerals">';
    [['auto', _tr('Auto', 'Auto')], ['western', '0–9'], ['bangla', '০–৯'], ['arabic', '٠–٩']].forEach(([m, lbl]) => {
      h += `<button type="button" class="iq-seg-btn${curNum === m ? ' active' : ''}" onclick="App.iqSetNumerals && App.iqSetNumerals('${m}')">${esc(lbl)}</button>`;
    });
    h += '</div></div></details>';

    // 2. Theme, Seasonal Accent, Typography Scale & Calm Audio (collapsible dropdown)
    const themeSummary = _tr(curTheme === 'night' ? 'OLED Night' : curTheme.charAt(0).toUpperCase() + curTheme.slice(1), curTheme === 'night' ? 'OLED Night' : curTheme.charAt(0).toUpperCase() + curTheme.slice(1))
      + ' · ' + _fmtN(Math.round(curScale * 100)) + '%';
    h += '<details class="iq-setting-row iq-setting-dropdown">';
    h += `<summary class="iq-setting-dropdown-head"><span class="iq-setting-dropdown-title">${iqIcon('moon')} ${esc(_tr('Theme & Appearance', 'Theme & Appearance'))}</span><span class="iq-setting-dropdown-meta">${esc(themeSummary)} <span class="iq-setting-chevron" aria-hidden="true">▾</span></span></summary>`;
    h += '<div class="iq-setting-dropdown-body">';
    h += '<div class="iq-seg-group" role="group" aria-label="Theme mode">';
    [['light', _tr('Light', 'Light')], ['dark', _tr('Dark', 'Dark')], ['night', _tr('OLED Night', 'OLED Night')], ['system', _tr('System', 'System')]].forEach(([m, lbl]) => {
      h += `<button type="button" class="iq-seg-btn${curTheme === m ? ' active' : ''}" onclick="App.iqSetTheme && App.iqSetTheme('${m}')">${esc(lbl)}</button>`;
    });
    h += '</div>';
    h += '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;flex-wrap:wrap;">';
    h += `<span style="font-size:0.84rem;font-weight:600;color:var(--text);">${esc(_tr('Seasonal Gold Accent Overlay', 'Seasonal Gold Accent Overlay'))}</span>`;
    h += `<button type="button" class="iq-btn-secondary" onclick="App.iqSetSeasonalAccent && App.iqSetSeasonalAccent(${!S.seasonalAccent})">${esc(_tr(S.seasonalAccent ? 'On' : 'Off', S.seasonalAccent ? 'On' : 'Off'))}</button>`;
    h += '</div>';
    h += `<div class="iq-setting-label" style="margin-top:12px;"><span>${esc(_tr('Script & UI Text Scale', 'Script & UI Text Scale'))}</span><span class="iq-tabular">${_fmtN(Math.round(curScale * 100))}%</span></div>`;
    h += '<div class="iq-seg-group" role="group" aria-label="Text scale">';
    [0.9, 1, 1.15, 1.3].forEach((sc) => {
      h += `<button type="button" class="iq-seg-btn${Math.abs(curScale - sc) < 0.04 ? ' active' : ''}" onclick="App.iqSetScriptScale && App.iqSetScriptScale(${sc})">${_fmtN(Math.round(sc * 100))}%</button>`;
    });
    h += '</div>';
    h += '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;flex-wrap:wrap;">';
    h += `<span style="font-size:0.84rem;font-weight:600;color:var(--text);">${esc(_tr('UI Sound Chimes (Calm default: Off)', 'UI Sound Chimes (Calm default: Off)'))}</span>`;
    h += `<button type="button" class="iq-btn-secondary" onclick="App.iqSetSoundEnabled && App.iqSetSoundEnabled(${!S.soundEnabled})">${esc(_tr(S.soundEnabled ? 'Sound On' : 'Muted', S.soundEnabled ? 'Sound On' : 'Muted'))}</button>`;
    h += '</div>';
    h += `<div class="iq-setting-label" style="margin-top:12px;"><span>${esc(_tr('Hijri Crescent Sighting Adjustment', 'Hijri Crescent Sighting Adjustment'))}</span></div>`;
    h += '<div class="iq-seg-group" role="group" aria-label="Hijri offset">';
    [-2, -1, 0, 1, 2].forEach((off) => {
      h += `<button type="button" class="iq-seg-btn${curHijriOff === off ? ' active' : ''}" onclick="App.iqSetHijriOffset && App.iqSetHijriOffset(${off})"><bdi dir="ltr">${off > 0 ? '+' + off : String(off)}d</bdi></button>`;
    });
    h += '</div>';
    h += `<div class="iq-setting-label" style="margin-top:14px;"><span>${esc(_tr('Quran Reading Preferences', 'Quran Reading Preferences'))}</span></div>`;
    if (typeof window._renderQuranSanctuaryBar === 'function' && typeof window._getQuranPrefs === 'function') {
      h += window._renderQuranSanctuaryBar(window._getQuranPrefs());
    }
    h += '</div></details>';

    // 3. Prayer Calculation Settings & Grace Mode
    const isPaused = !!(prayerCfg && prayerCfg.paused);
    h += '<div class="iq-setting-row">';
    h += `<div class="iq-setting-label"><span>${iqIcon('compass')} ${esc(_tr('Prayer Calculation Settings', 'Prayer Calculation Settings'))}</span></div>`;
    h += `<div class="iq-setting-sub">${esc(prayerSummary)}</div>`;
    h += '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">';
    h += `<button type="button" class="iq-btn-secondary" onclick="App.openPrayerQiblaSheet && App.openPrayerQiblaSheet()">${iqIcon('sliders')} ${esc(_tr('Configure Prayer & Qibla', 'Configure Prayer & Qibla'))}</button>`;
    h += `<button type="button" class="iq-btn-secondary${isPaused ? ' active' : ''}" onclick="App.togglePrayerPause && App.togglePrayerPause()" aria-pressed="${isPaused ? 'true' : 'false'}" title="${esc(_tr('Rest or travel grace pause (nothing personal is stored)', 'Rest or travel grace pause (nothing personal is stored)'))}">${iqIcon('shield')} ${esc(isPaused ? _tr('Rest Mode Active', 'Rest Mode Active') : _tr('Grace Mode', 'Grace Mode'))}</button>`;
    h += '</div></div>';

    // 4. Notifications & Quiet Hours
    h += '<div class="iq-setting-row">';
    h += `<div class="iq-setting-label"><span>${iqIcon('bell')} ${esc(_tr('Prayer Reminders & Quiet Hours', 'Prayer Reminders & Quiet Hours'))}</span></div>`;
    h += `<div class="iq-setting-sub">${esc(_tr('Calm, opt-in browser & native local reminders. Respects Quiet Hours', 'Calm, opt-in browser & native local reminders. Respects Quiet Hours'))} (<bdi dir="ltr">${esc(notifPrefs.quietStart || '22:30')}–${esc(notifPrefs.quietEnd || '04:30')}</bdi>).</div>`;
    h += '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">';
    h += '<button type="button" class="iq-btn-secondary" onclick="App.toggleNotifications()">' + (S.notificationsEnabled ? iqIcon('bell-off') + ' ' + esc(_tr('Disable Reminders', 'Disable Reminders')) : iqIcon('bell') + ' ' + esc(_tr('Enable Reminders', 'Enable Reminders'))) + '</button>';
    h += '<button type="button" class="iq-btn-secondary" onclick="App.testNotification && App.testNotification()">' + esc(_tr('Send Test Notification', 'Send Test Notification')) + '</button>';
    h += '</div>';
    h += '<div class="iq-seg-group" role="group" aria-label="Prayer notification toggles">';
    ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach((pid) => {
      const enabled = !(notifPrefs.prayers && notifPrefs.prayers[pid] === false);
      const pName = pid.charAt(0).toUpperCase() + pid.slice(1);
      h += `<button type="button" class="iq-seg-btn${enabled ? ' active' : ''}" onclick="App.updateNotifSetting && App.updateNotifSetting('${pid}', ${!enabled})">${esc(_tr(pName, pName))} ${enabled ? '✓' : esc(_tr('Off', 'Off'))}</button>`;
    });
    h += '</div></div>';

    // 5. Privacy & Backup Export/Import
    const isPinProtected = (function() {
      try {
        const c = JSON.parse(localStorage.getItem('iq_sec_' + currentUser) || '{}');
        return !!c.hasPin;
      } catch (e) { return false; }
    })();

    h += '<div class="iq-privacy-card">';
    h += `<div style="font-weight:700;color:var(--text);margin-bottom:4px;">${iqIcon('shield')} ${esc(_tr('Privacy & Backup', 'Privacy & Backup'))}</div>`;
    h += `<p style="margin-bottom:10px;">${esc(_tr('Your worship logs, Rest Mode days (no reason recorded), journals, and streaks are stored securely in your private online Supabase account. Zero analytics SDKs, zero ad trackers.', 'Your worship logs, Rest Mode days (no reason recorded), journals, and streaks are stored securely in your private online Supabase account. Zero analytics SDKs, zero ad trackers.'))}</p>`;
    h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;">';
    h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="App.exportData()">' + iqIcon('download') + ' ' + esc(_tr('Export JSON', 'Export JSON')) + '</button>';
    h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="App.exportCSVData && App.exportCSVData()">' + iqIcon('download') + ' ' + esc(_tr('Export CSV', 'Export CSV')) + '</button>';
    h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="App.importData()">' + iqIcon('upload') + ' ' + esc(_tr('Restore JSON', 'Restore JSON')) + '</button>';
    if (!(typeof window !== 'undefined' && window.NativeBridge && typeof window.NativeBridge.isCapacitorNative === 'function' && window.NativeBridge.isCapacitorNative())) {
      h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="App.promptPwaInstall && App.promptPwaInstall()">' + iqIcon('download') + ' ' + esc(_tr('Get Mobile App', 'Get Mobile App')) + '</button>';
    } else {
      h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="window.NativeBridge.checkForAppUpdate && window.NativeBridge.checkForAppUpdate({manual:true})">' + iqIcon('refresh-cw') + ' ' + esc(_tr('Check for Updates', 'Check for Updates')) + '</button>';
    }
    h += '</div></div>';

    // 6. Account, Cloud Sync & App PIN Lock
    const syncLabel = !cloudStatus ? _tr('Online Required', 'Online Required')
      : cloudStatus.syncState === 'synced' ? _tr('Online · Saved', 'Online · Saved')
      : cloudStatus.syncState === 'syncing' ? _tr('Saving…', 'Saving…')
      : cloudStatus.syncState === 'pending' ? _tr('Saving…', 'Saving…')
      : cloudStatus.syncState === 'reconnecting' ? _tr('Reconnecting…', 'Reconnecting…')
      : cloudStatus.syncState === 'offline' ? _tr('Reconnecting (Pending sync)', 'Reconnecting (Pending sync)')
      : _tr('Sign In Required', 'Sign In Required');
    const syncBg = cloudStatus && cloudStatus.syncState === 'synced'
      ? 'var(--green-bg);color:var(--green);font-weight:700;'
      : 'var(--accent-bg);color:var(--accent-dark);font-weight:600;';

    h += '<div class="iq-setting-row">';
    h += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;gap:8px;flex-wrap:wrap;">';
    h += `<span style="font-weight:700;color:var(--text);">${iqIcon('shield')} ${esc(_tr('Account', 'Account'))}: ${esc(displayIdentity)}</span>`;
    h += '<span id="profileCloudBadge" style="font-size:var(--fs-xs);padding:3px 10px;border-radius:12px;background:' + syncBg + '">' + esc(syncLabel) + '</span>';
    h += '</div>';
    h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;">';
    if (cloudStatus && cloudStatus.user) {
      h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="App.syncNow && App.syncNow()">' + iqIcon('refresh-cw') + ' ' + esc(_tr('Sync Now', 'Sync Now')) + '</button>';
    }
    h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="App.openSecuritySettings()">' + iqIcon('shield') + ' ' + esc(_tr(isPinProtected ? 'Change PIN' : 'Set PIN', isPinProtected ? 'Change PIN' : 'Set PIN')) + '</button>';
    if (isPinProtected) {
      h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="App.lockApp()">' + iqIcon('lock') + ' ' + esc(_tr('Lock Now', 'Lock Now')) + '</button>';
    }
    h += '</div></div>';
    h += '<button type="button" class="iq-btn-secondary" style="width:100%;margin-bottom:12px;color:var(--accent-dark);" onclick="App.logout()">' + iqIcon('log-out') + ' ' + esc(_tr(cloudEmail ? 'Sign Out' : 'Sign In / Switch Account', cloudEmail ? 'Sign Out' : 'Sign In / Switch Account')) + '</button>';
    h += '</div>';

    // 7. Support & Donation (bKash — Stitch Courtyard Card)
    const activeAmt = (typeof window._iqDonateAmount === 'number' && window._iqDonateAmount >= 10) ? window._iqDonateAmount : 10;
    h += '<section class="iq-donate-card" aria-label="' + esc(_tr('Support Ibadah Quest', 'Support Ibadah Quest')) + '">';
    h += '<div class="iq-donate-banner">';
    h += '<div class="iq-donate-logo-wrap"><img class="iq-donate-logo" src="assets/icons/bkash-logo.png" alt="bKash" width="42" height="42" decoding="async"></div>';
    h += '<div class="iq-donate-banner-copy">';
    h += `<div class="iq-donate-kicker">${esc(_tr('Sadaqah Jariyah', 'Sadaqah Jariyah'))}</div>`;
    h += `<div class="iq-donate-title">${esc(_tr('Support Ibadah Quest', 'Support Ibadah Quest'))}</div>`;
    h += `<div class="iq-donate-sub">${esc(_tr('Keep this sanctuary free, private & ad-free', 'Keep this sanctuary free, private & ad-free'))}</div>`;
    h += '</div></div>';
    h += '<div class="iq-donate-body">';
    h += '<div class="iq-donate-amounts" role="group" aria-label="' + esc(_tr('Choose donation amount', 'Choose donation amount')) + '">';
    [10, 20, 50, 100, 200].forEach((amt) => {
      h += `<button type="button" class="iq-donate-chip${activeAmt === amt ? ' active' : ''}" data-donate-amt="${amt}" onclick="window.iqSelectDonateAmount && window.iqSelectDonateAmount(${amt})"><bdi dir="ltr">৳${amt}</bdi></button>`;
    });
    h += '</div>';
    h += `<div class="iq-donate-custom-row"><span class="iq-donate-currency" aria-hidden="true">৳</span><input type="number" id="iqDonateCustomInput" class="iq-donate-custom-input iq-tabular" min="10" step="1" inputmode="numeric" value="${activeAmt}" placeholder="${esc(_tr('Custom amount (min 10)', 'Custom amount (min 10)'))}" aria-label="${esc(_tr('Enter custom donation amount in taka', 'Enter custom donation amount in taka'))}" oninput="window.iqSelectDonateAmount && window.iqSelectDonateAmount(this.value, true)"><span class="iq-donate-custom-hint" aria-hidden="true">${esc(_tr('Min ৳10', 'Min ৳10'))}</span></div>`;
    h += `<button type="button" class="iq-donate-cta" id="iqDonateOpenBtn" onclick="window.iqOpenDonateSheet && window.iqOpenDonateSheet()"><span id="iqDonateCtaLabel">${esc(_tr('Donate', 'Donate'))} ৳${activeAmt} ${esc(_tr('via bKash', 'via bKash'))}</span><span aria-hidden="true">&rarr;</span></button>`;
    h += `<div class="iq-donate-foot">${esc(_tr('100% voluntary · Zero ads', '100% voluntary · Zero ads'))}</div>`;
    h += '</div></section>';

    // 8. Design Gallery, Attributions & Support
    h += '<div class="iq-attribution-card">';
    h += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap;gap:6px;">';
    h += `<span style="font-weight:700;color:var(--text);">${iqIcon('info')} ${esc(_tr('Sources, Design System & Support', 'Sources, Design System & Support'))}</span>`;
    h += '</div>';
    h += '<p style="font-size:0.8rem;margin-bottom:10px;">Quran Uthmani (Tanzil/KFGQPC), Indo-Pak &amp; Bangla <em>Taisirul Quran</em> (Quran.com API), English <em>Saheeh International</em>, Prayer math (<code dir="ltr">adhan</code> MIT), UI fonts (SIL OFL 1.1). <em>Scholarly accuracy review recommended prior to store binary submission.</em></p>';
    h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;margin-bottom:10px;align-items:stretch;">';
    h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="App.openContentErrorModal && App.openContentErrorModal(\'General\')">' + iqIcon('alert-triangle') + ' ' + esc(_tr('Report Content Error', 'Report Content Error')) + '</button>';
    h += '<button type="button" class="iq-btn-secondary" style="border-radius:var(--radius-sm);" onclick="App.openChangelogModal && App.openChangelogModal()">' + iqIcon('book-open') + ' ' + esc(_tr("What's New", "What's New")) + '</button>';
    h += '<a href="privacy.html" target="_blank" rel="noopener noreferrer" class="iq-btn-secondary" style="border-radius:var(--radius-sm);text-decoration:none;">' + iqIcon('shield') + ' ' + esc(_tr('Privacy Policy', 'Privacy Policy')) + '</a>';
    h += '<span class="iq-num-pill" style="display:inline-flex;align-items:center;justify-content:center;border-radius:var(--radius-sm);padding:8px 10px;font-weight:700;">v2.2 · Noor &amp; Rhythm</span>';
    h += '</div></div>';

    h += `<div class="danger-zone"><h3 style="color:var(--red)">${iqIcon('alert-triangle')} ${esc(_tr('Danger Zone', 'Danger Zone'))}</h3><p style="font-size:0.8rem;color:var(--text2);margin-bottom:10px;">${esc(_tr('Reset clears this profile; Delete All wipes every local key and offline database on this device.', 'Reset clears this profile; Delete All wipes every local key and offline database on this device.'))}</p><div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="danger-btn" style="flex:1 1 160px;" onclick="App.resetAll()">${iqIcon('trash')} ${esc(_tr('Reset Profile', 'Reset Profile'))}</button><button type="button" class="danger-btn" style="flex:1 1 160px;" onclick="App.deleteAllUserData && App.deleteAllUserData()">${iqIcon('trash')} ${esc(_tr('Delete All Data', 'Delete All Data'))}</button></div></div>`;

    return h;
  }

  function renderSettings() {
    const settingsPanelEl = document.getElementById('settingsArea');
    if (!settingsPanelEl) return;
    settingsPanelEl.innerHTML =
      getBadgesSwitcherHtml('settings') +
      `<div class="iq-badges-stitch-head">
        <div style="min-width:0;">
          <h1 class="iq-today-title">${_escD(_tr('Settings & Account', 'Settings & Account'))}</h1>
          <p class="iq-today-meta">${_escD(_tr('Personalize themes, language, reminders, and cloud backup', 'Personalize themes, language, reminders, and cloud backup'))}</p>
        </div>
      </div>` +
      renderWorshipModulesHtml() +
      renderSettingsHubHtml();
  }

  function renderOverview() {
    const el = document.getElementById('overviewArea');
    const legacySettingsEl = document.getElementById('overviewSettingsArea');
    const dedicatedSettingsEl = document.getElementById('settingsArea');
    const topHtml =
      getBadgesSwitcherHtml('overview') +
      renderBadgesHeaderAndStreakHtml() +
      renderGardenCalendarSummaryHtml();
    const bottomHtml =
      renderWorshipModulesHtml() +
      renderSettingsHubHtml();
    if (dedicatedSettingsEl) {
      if (el) el.innerHTML = topHtml;
      renderSettings();
    } else if (legacySettingsEl) {
      if (el) el.innerHTML = topHtml;
      legacySettingsEl.innerHTML = bottomHtml;
    } else if (el) {
      el.innerHTML = topHtml + bottomHtml;
    }
    if (typeof renderProg === 'function') renderProg();
  }

  // ── Profile (legacy alias / fallback) ──
  function renderProfile() {
    const profileEl = document.getElementById('profileArea');
    if (!profileEl) {
      renderOverview();
      return;
    }
    profileEl.innerHTML = renderSettingsHubHtml();
  }

  // ── Stats ──
  function renderStats() {
    const stats = [
      { icon: iqIcon('mosque'), value: _fmtN(S.tp || 0), label: _tr('Prayers', 'Prayers') },
      { icon: iqIcon('calendar'), value: _fmtN(S.pd || 0), label: _tr('Perfect Days', 'Perfect Days') },
      { icon: iqIcon('clipboard'), value: _fmtN(S.tq || 0), label: _tr('Quests Done', 'Quests Done') }
    ];

    const statsArea = document.getElementById('statsArea');
    if (!statsArea) return;

    const curLv = S.lv || 1;
    const curXp = S.xp || 0;
    const nextTarget = typeof xpFor === 'function' ? xpFor(curLv + 1) : 282;
    const remXp = Math.max(0, nextTarget - curXp);
    const goals = (S.dailyChallengeGoals && typeof S.dailyChallengeGoals === 'object') ? S.dailyChallengeGoals : { dhikr: 500, quranMinutes: 20 };
    const qGoalWeek = (Number(goals.quranMinutes) || 20) * 7;
    const dGoalWeek = (Number(goals.dhikr) || 500) * 7;
    let prayersWeek = 0;
    let quranWeek = 0;
    let dhikrWeek = 0;
    for (let offset = 6; offset >= 0; offset--) {
      const dObj = new Date();
      dObj.setDate(dObj.getDate() - offset);
      const dk = (typeof today === 'function') ? today(dObj) : dObj.toISOString().slice(0, 10);
      const dLog = (S.log && S.log[dk]) || null;
      if (dLog && dLog.p) prayersWeek += Object.values(dLog.p).filter(Boolean).length;
      if (dLog) quranWeek += Math.max(0, Number(dLog.q) || 0);
      const dDhikr = (S.dhikrStats && S.dhikrStats.daily && S.dhikrStats.daily[dk]) || {};
      dhikrWeek += Object.values(dDhikr).reduce((acc, n) => acc + (Number(n) || 0), 0);
    }
    const pPct = Math.min(100, Math.round((prayersWeek / 35) * 100));
    const qPct = Math.min(100, Math.round((quranWeek / Math.max(1, qGoalWeek)) * 100));
    const dPct = Math.min(100, Math.round((dhikrWeek / Math.max(1, dGoalWeek)) * 100));
    const avgPct = Math.round((pPct + qPct + dPct) / 3);

    statsArea.innerHTML =
      getBadgesSwitcherHtml('stats') +
      `<div class="iq-analytics-stitch-head">
        <div style="min-width:0;">
          <h1 class="iq-today-title">${_escD(_tr('Analytics', 'Analytics'))}</h1>
          <p class="iq-today-meta">${_escD(_tr('30-day consistency & worship pace', '30-day consistency & worship pace'))}</p>
        </div>
        <span class="iq-analytics-avg-pill iq-tabular">${_fmtN(avgPct)}% ${_escD(_tr('Avg', 'Avg'))}</span>
      </div>` +
      `<div class="iq-analytics-kpi-grid">
        <div class="iq-analytics-kpi-card">
          <span class="iq-analytics-kpi-lbl">${_escD(_tr('Best Streak', 'Best Streak'))}</span>
          <span class="iq-analytics-kpi-val iq-tabular">${_fmtN(S.bs || 0)} ${_escD(_tr('Days', 'Days'))}</span>
          <span class="iq-analytics-kpi-sub iq-tabular">${_fmtN(S.cs || 0)}d ${_escD(_tr('current', 'current'))}</span>
        </div>
        <div class="iq-analytics-kpi-card">
          <span class="iq-analytics-kpi-lbl">${_escD(_tr('Total Hasanat', 'Total Hasanat'))}</span>
          <span class="iq-analytics-kpi-val iq-tabular">${_fmtN(curXp)} XP</span>
          <span class="iq-analytics-kpi-sub is-sky iq-tabular">${_fmtN(remXp)} XP ${_escD(_tr('to', 'to'))} ${_escD(_tr('Lv', 'Lv'))} ${_fmtN(curLv + 1)}</span>
        </div>
      </div>` +
      `<section class="iq-analytics-breakdown-card" aria-label="${_escD(_tr('Weekly Breakdown', 'Weekly Breakdown'))}">
        <div class="iq-worship-section-head">
          <h2 class="iq-worship-section-title">${_escD(_tr('Weekly Breakdown', 'Weekly Breakdown'))}</h2>
          <span class="iq-worship-section-meta">${_escD(_tr('This Week', 'This Week'))}</span>
        </div>
        <div class="iq-analytics-bar-row">
          <div class="iq-analytics-bar-top"><span>${_escD(_tr('5 Daily Prayers', '5 Daily Prayers'))}</span><span class="iq-tabular">${_fmtN(prayersWeek)} / ${_fmtN(35)} (${_fmtN(pPct)}%)</span></div>
          <div class="iq-analytics-bar-track"><div class="iq-analytics-bar-fill" style="width:${pPct}%"></div></div>
        </div>
        <div class="iq-analytics-bar-row">
          <div class="iq-analytics-bar-top"><span>${_escD(_tr('Quran Reading', 'Quran Reading'))}</span><span class="iq-tabular">${_fmtN(quranWeek)} / ${_fmtN(qGoalWeek)}m (${_fmtN(qPct)}%)</span></div>
          <div class="iq-analytics-bar-track"><div class="iq-analytics-bar-fill is-sky" style="width:${qPct}%"></div></div>
        </div>
        <div class="iq-analytics-bar-row">
          <div class="iq-analytics-bar-top"><span>${_escD(_tr('Dhikr & Adhkar', 'Dhikr & Adhkar'))}</span><span class="iq-tabular">${_fmtN(dhikrWeek)} / ${_fmtN(dGoalWeek)} (${_fmtN(dPct)}%)</span></div>
          <div class="iq-analytics-bar-track"><div class="iq-analytics-bar-fill is-gold" style="width:${dPct}%"></div></div>
        </div>
      </section>` +
      `<div class="prog-stats">` +
        stats.map(s => `<div class="stat-card"><div class="stat-icon">${s.icon}</div><div class="stat-num iq-tabular">${s.value}</div><div class="stat-label">${_escD(s.label)}</div></div>`).join('') +
      `</div>` +
      `<div id="analyticsDashboardArea"></div>`;

    if (typeof window.renderConsistencyCard === 'function') {
      window.renderConsistencyCard('analyticsConsistencyArea');
    }

    if (window.Dashboard && typeof Dashboard.renderInsights === 'function') {
      Dashboard.renderInsights();
      var trendEl = document.getElementById('statsArea');
      if (trendEl) {
        var weeklyHTML = '<div id="weeklyCompare" class="insights-charts"></div>';
        trendEl.insertAdjacentHTML('beforeend', weeklyHTML);
        if (window.renderWeeklyCompare) window.renderWeeklyCompare();

        var smartHTML = '<div id="smartInsights" class="insights-charts"></div>';
        trendEl.insertAdjacentHTML('beforeend', smartHTML);
        if (window.renderSmartInsights) window.renderSmartInsights();
      }
    } else {
      if (window._loadAnalytics) {
        window._loadAnalytics().then(function() {
          if (window.Dashboard && typeof Dashboard.renderInsights === 'function') {
            renderStats();
          } else {
            var dashEl = document.getElementById('analyticsDashboardArea') || statsArea;
            dashEl.innerHTML = '<div style="text-align:center;padding:32px;color:var(--text2);">' + _escD(_tr('Analytics unavailable', 'Analytics unavailable')) + '</div>';
          }
        }).catch(function() {
          var dashEl = document.getElementById('analyticsDashboardArea') || statsArea;
          dashEl.innerHTML = '<div style="text-align:center;padding:32px;color:var(--text2);">' + _escD(_tr('Failed to load analytics', 'Failed to load analytics')) + '</div>';
        });
      }
    }
  }

  function renderSyncBadge(statusOverride) {
    const el = document.getElementById('tbSyncBadge');
    if (!el) return;
    const status = statusOverride || (typeof window !== 'undefined' && window.CloudSync && typeof window.CloudSync.getStatus === 'function' ? window.CloudSync.getStatus() : null);
    const rawState = status && status.syncState ? status.syncState : 'signed_out';
    let label = _tr('Sign in', 'Sign in');
    let title = _tr('Sign in to sync your progress', 'Sign in to sync your progress');
    if (rawState === 'synced') {
      label = _tr('Saved', 'Saved');
      title = _tr('Online · Saved to cloud', 'Online · Saved to cloud');
    } else if (rawState === 'syncing' || rawState === 'pending') {
      label = _tr('Saving…', 'Saving…');
      title = _tr('Saving changes to cloud…', 'Saving changes to cloud…');
    } else if (rawState === 'reconnecting') {
      label = _tr('Syncing…', 'Syncing…');
      title = _tr('Reconnecting to cloud…', 'Reconnecting to cloud…');
    } else if (rawState === 'offline') {
      label = _tr('Offline', 'Offline');
      title = _tr('Connection lost. Changes will sync automatically.', 'Connection lost. Changes will sync automatically.');
    } else if (rawState === 'error') {
      label = _tr('Retry sync', 'Retry sync');
      title = (status && status.lastError) ? status.lastError : _tr('Sync failed. Tap to retry.', 'Sync failed. Tap to retry.');
    }
    el.setAttribute('data-sync', rawState);
    el.title = title;
    el.setAttribute('aria-label', title);
    const lblEl = el.querySelector ? el.querySelector('.tb-sync-label') : null;
    if (lblEl) lblEl.textContent = label;
  }

  function handleSyncBadgeClick() {
    const status = (typeof window !== 'undefined' && window.CloudSync && typeof window.CloudSync.getStatus === 'function')
      ? window.CloudSync.getStatus()
      : null;
    if (!status || !status.user) {
      if (typeof window !== 'undefined' && window.Auth && typeof window.Auth.show === 'function') {
        window.Auth.show('login');
      } else if (typeof window !== 'undefined' && window.App && typeof window.App.activateTab === 'function') {
        window.App.activateTab('profile');
      }
      return;
    }
    if (typeof window !== 'undefined' && window.App && typeof window.App.syncNow === 'function') {
      window.App.syncNow();
    }
  }

  function renderTopBar() {
    const lv = document.getElementById('tbLevel');
    const title = document.getElementById('tbTitle');
    const xp = document.getElementById('tbXP');
    const streak = document.getElementById('tbStreak');
    const menuLbl = document.getElementById('iqMenuBtnLabel');
    if (menuLbl) menuLbl.textContent = _tr('All Sections', 'All Sections');
    const curLv = S.lv || 1;
    const curXp = S.xp || 0;
    const maxLv = (typeof MAX_LEVEL === 'number' ? MAX_LEVEL : 999);
    const curFloor = typeof xpFor === 'function' ? xpFor(curLv) : 0;
    const nextTarget = typeof xpFor === 'function' ? xpFor(curLv + 1) : 282;
    const progXp = Math.max(0, curXp - curFloor);
    const remXp = Math.max(0, nextTarget - curXp);
    const span = Math.max(1, nextTarget - curFloor);
    const pct = curLv >= maxLv ? 100 : Math.min(100, Math.max(0, Math.round((progXp / span) * 100)));
    const curStreak = S.cs || 0;
    if (lv) lv.textContent = `${_tr('Lv', 'Lv')} ${_fmtN(curLv)}`;
    if (title) title.textContent = _tr(lvTitle(curLv), lvTitle(curLv));
    const crestNum = document.getElementById('iqTbCrestNum');
    if (crestNum) crestNum.textContent = _fmtN(curLv);
    const crestFill = document.getElementById('iqTbXpFill');
    if (crestFill) crestFill.style.width = pct + '%';
    if (xp) {
      const zapImg = typeof iqIcon === 'function' ? iqIcon('zap') : '⚡';
      const escFn = (typeof window !== 'undefined' && typeof window.escapeHTML === 'function')
        ? window.escapeHTML
        : function(v) { return String(v == null ? '' : v); };
      const xpRatioText = curLv >= maxLv
        ? (_fmtN(curXp) + ' XP')
        : (_fmtN(progXp) + '/' + _fmtN(span) + ' XP');
      const nextShort = curLv >= maxLv
        ? _tr('Max Level', 'Max Level')
        : (_fmtN(remXp) + ' ' + _tr('to', 'to') + ' ' + _tr('Lv', 'Lv') + ' ' + _fmtN(curLv + 1));
      const xpSummary = `${_tr('Level', 'Level')} ${_fmtN(curLv)} · ${_fmtN(curXp)} XP · ${_fmtN(remXp)} XP ${_tr('needed for', 'needed for')} ${_tr('Level', 'Lv')} ${_fmtN(curLv + 1)}`;
      xp.title = xpSummary;
      xp.setAttribute('aria-label', xpSummary);
      const existingMain = xp.querySelector ? xp.querySelector('.tb-xp-main bdi') : null;
      const existingNext = xp.querySelector ? xp.querySelector('.tb-xp-next bdi') : null;
      const existingFill = xp.querySelector ? xp.querySelector('.tb-xp-fill') : null;
      if (existingMain && existingNext && existingFill && typeof window !== 'undefined' && window.IQMotion) {
        window.IQMotion.rollNumber(existingMain, xpRatioText);
        window.IQMotion.rollNumber(existingNext, nextShort);
        window.IQMotion.animateBar(existingFill, pct);
      } else {
        xp.innerHTML = zapImg +
          '<span class="tb-xp-meta">' +
            '<span class="tb-xp-main"><bdi dir="ltr">' + escFn(xpRatioText) + '</bdi></span>' +
            '<span class="tb-xp-next"><bdi dir="ltr">' + escFn(nextShort) + '</bdi></span>' +
          '</span>' +
          '<span class="tb-xp-bar" aria-hidden="true"><span class="tb-xp-fill" style="width:' + pct + '%"></span></span>';
      }
    }
    if (streak) {
      const flameSvg =
        '<span class="iq-streak-flame' + (curStreak > 0 ? ' is-lit' : ' is-idle') + '" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" xmlns="http://www.w3.org/2000/svg">' +
            '<path d="M12.6 2.3c.3 2.5-1.1 4.1-2.5 5.4-1.5 1.4-3.1 3-3.1 5.8 0 3.4 2.5 6.2 5.9 6.2 3.6 0 6.1-2.7 6.1-6.2 0-2.6-1.3-4.9-3.1-6.7-.2 1.2-.8 2.1-1.6 2.6.2-2.4-.5-5-1.7-7.1z" fill="#EA580C"/>' +
            '<path d="M12.4 10.6c-.9 1.1-1.9 2.2-1.9 3.9 0 1.7 1.1 3 2.6 3 1.6 0 2.7-1.2 2.7-2.9 0-1.5-.8-2.8-1.9-3.9-.2.8-.6 1.3-1.1 1.6.1-.6 0-1.2-.4-1.7z" fill="#F59E0B"/>' +
          '</svg>' +
        '</span>';
      if (streak.classList) streak.classList.toggle('is-zero', curStreak === 0);
      const streakSummary = `${_tr('Consistency streak', 'Consistency streak')}: ${_fmtN(curStreak)} ${_tr('days', 'days')}`;
      streak.title = streakSummary;
      streak.setAttribute('aria-label', streakSummary);
      const streakText = _fmtN(curStreak) + 'd';
      const existingStreakSpan = streak.querySelector ? streak.querySelector('.iq-streak-val') : null;
      if (existingStreakSpan && typeof window !== 'undefined' && window.IQMotion) {
        const flameWrap = streak.querySelector('.iq-streak-flame');
        if (flameWrap && flameWrap.classList) {
          flameWrap.classList.toggle('is-lit', curStreak > 0);
          flameWrap.classList.toggle('is-idle', curStreak === 0);
        }
        window.IQMotion.rollNumber(existingStreakSpan, streakText);
      } else {
        streak.innerHTML = flameSvg + '<span class="iq-streak-val"><bdi dir="ltr">' + streakText + '</bdi></span>';
      }
    }
    const railLv = document.getElementById('iqRailLevel');
    if (railLv) railLv.textContent = _tr('Lv', 'Lv') + ' ' + _fmtN(curLv);
    const railStreak = document.getElementById('iqRailStreak');
    if (railStreak) railStreak.textContent = _fmtN(curStreak) + 'd';
    if (typeof window.renderIqFeed === 'function') {
      try { window.renderIqFeed(); } catch (e) {}
    }
    renderSyncBadge();
  }

  // -------------------------------------------------------
  // SCREEN READER & ACCESSIBILITY
  // -------------------------------------------------------

  function announceToScreenReader(message) {
    const el = document.getElementById('srAnnounce');
    if (el) {
      el.textContent = '';
      setTimeout(() => { el.textContent = message; }, 100);
    }
  }

  function _spawnXpFloat(amount) {
    if (!amount || amount <= 0 || typeof document === 'undefined' || !document.body) return;
    try {
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const xpBtn = document.getElementById('tbXP');
      if (xpBtn && xpBtn.classList) {
        xpBtn.classList.remove('iq-xp-pulse');
        void xpBtn.offsetWidth;
        xpBtn.classList.add('iq-xp-pulse');
        setTimeout(() => { try { xpBtn.classList.remove('iq-xp-pulse'); } catch (e) {} }, 650);
      }
      const badge = document.createElement('div');
      badge.className = 'iq-xp-float iq-tabular';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = '+' + _fmtN(amount) + ' XP';
      document.body.appendChild(badge);
      setTimeout(() => { try { badge.remove(); } catch (e) {} }, 950);
    } catch (e) {}
  }

  const _origGrantDailyXp = window.grantDailyXp;
  const _origGrantCappedDailyXp = window.grantCappedDailyXp;
  const _origLevelUpToast = window.levelUpToast;

  if (typeof _origGrantDailyXp === 'function') {
    window.grantDailyXp = function(amount, key) {
      const result = _origGrantDailyXp(amount, key);
      if (result) {
        announceToScreenReader('+' + amount + ' XP earned');
        _spawnXpFloat(amount);
      }
      return result;
    };
  }
  if (typeof _origGrantCappedDailyXp === 'function') {
    window.grantCappedDailyXp = function(amount, key, cap) {
      const result = _origGrantCappedDailyXp(amount, key, cap);
      if (result) {
        announceToScreenReader('+' + amount + ' XP earned');
        _spawnXpFloat(amount);
      }
      return result;
    };
  }
  if (typeof _origLevelUpToast === 'function') {
    window.levelUpToast = function(lv, title) {
      announceToScreenReader('Level up! You are now level ' + lv + ', ' + title);
      return _origLevelUpToast(lv, title);
    };
  }

  // -------------------------------------------------------
  // WINDOW EXPORTS
  // -------------------------------------------------------

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('iq:cloud-status', function(e) {
      try { renderSyncBadge(e && e.detail); } catch (err) {}
      if (typeof S !== 'undefined' && S) {
        if (S.lastTab === 'profile') {
          try { renderProfile(); } catch (err) {}
        } else if (S.lastTab === 'settings') {
          try { renderSettings(); } catch (err) {}
        } else if (S.lastTab === 'overview' || S.lastTab === 'profile_main') {
          try { renderOverview(); } catch (err) {}
        }
      }
    });
  }

  window._spawnXpFloat = _spawnXpFloat;
  window.renderDynamic = renderDynamic;
  window.renderStatic = renderStatic;
  window.toggleGraceMode = function() {
    if (typeof S !== 'object' || !S) return;
    S.graceMode = !S.graceMode;
    if (typeof saveState === 'function') saveState();
    if (typeof toast === 'function') {
      toast(iqIcon('shield'), S.graceMode
        ? _tr('Grace Mode enabled: keeps your streak safe on exempt days', 'Grace Mode enabled: keeps your streak safe on exempt days')
        : _tr('Grace Mode paused', 'Grace Mode paused'));
    }
    renderAch();
    renderOverview();
  };
  window._iqDonateAmount = 10;
  window.iqSelectDonateAmount = function(amt, fromInput) {
    var raw = String(amt == null ? '' : amt).replace(/[^\d]/g, '');
    var n = raw ? Math.max(10, Math.round(Number(raw))) : 10;
    window._iqDonateAmount = n;
    document.querySelectorAll('.iq-donate-chip').forEach(function(btn) {
      btn.classList.toggle('active', raw !== '' && Number(btn.getAttribute('data-donate-amt')) === n);
    });
    var cardInput = document.getElementById('iqDonateCustomInput');
    if (cardInput && !fromInput) cardInput.value = String(n);
    var shInput = document.getElementById('iqDonateSheetInput');
    if (shInput && !fromInput) shInput.value = String(n);
    var lbl = document.getElementById('iqDonateCtaLabel');
    if (lbl) lbl.textContent = _tr('Donate', 'Donate') + ' ৳' + n + ' ' + _tr('via bKash', 'via bKash');
    var shAmt = document.getElementById('iqDonateSheetAmt');
    if (shAmt) shAmt.textContent = '৳' + n;
  };
  window.iqCopyBkash = function(silent) {
    var num = '01724486662';
    var okMsg = _tr('bKash number copied: 01724486662 (Send Money)', 'bKash number copied: 01724486662 (Send Money)');
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = num;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!silent && typeof toast === 'function') toast(iqIcon(ok ? 'check' : 'info'), ok ? okMsg : num);
      } catch (e) {
        if (!silent && typeof toast === 'function') toast(iqIcon('info'), num);
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(num).then(function() {
        if (!silent && typeof toast === 'function') toast(iqIcon('check'), okMsg);
      }).catch(fallback);
    } else {
      fallback();
    }
  };
  window.iqLaunchBkashApp = function() {
    window.iqCopyBkash(true);
    var amt = window._iqDonateAmount || 100;
    var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    var isAndroid = /Android/i.test(ua);
    var isIOS = /iPhone|iPad|iPod/i.test(ua);
    if (typeof toast === 'function') {
      toast(iqIcon('check'), _tr('Number copied! Paste 01724486662 in bKash & send', 'Number copied! Paste 01724486662 in bKash & send') + ' ৳' + amt, false, 3200);
    }
    try {
      if (isAndroid) {
        window.location.href = 'intent://#Intent;package=com.bKash.customerapp;S.browser_fallback_url=' + encodeURIComponent('https://play.google.com/store/apps/details?id=com.bKash.customerapp') + ';end';
      } else if (isIOS) {
        window.location.href = 'bkash://';
      } else {
        window.open('https://www.bkash.com/', '_blank', 'noopener,noreferrer');
      }
    } catch (e) {}
  };
  window.iqDialBkashUssd = function() {
    window.iqCopyBkash(true);
    if (typeof toast === 'function') {
      toast(iqIcon('check'), _tr('Number copied! Select Send Money → 01724486662', 'Number copied! Select Send Money → 01724486662'), false, 3200);
    }
    try { window.location.href = 'tel:*247%23'; } catch (e) {}
  };
  window.iqCloseDonateSheet = function() {
    var ov = document.getElementById('iqDonateSheet');
    if (ov) ov.remove();
  };
  window.iqOpenDonateSheet = function() {
    var esc = _escD;
    window.iqCloseDonateSheet();
    var amt = window._iqDonateAmount || 100;
    var ov = document.createElement('div');
    ov.id = 'iqDonateSheet';
    ov.className = 'iq-donate-sheet-backdrop';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', _tr('Donate via bKash', 'Donate via bKash'));
    ov.innerHTML =
      '<div class="iq-donate-sheet">' +
        '<div class="iq-donate-sheet-head">' +
          '<div class="iq-donate-sheet-brand">' +
            '<img src="assets/icons/bkash-logo.png" alt="bKash" width="38" height="38" class="iq-donate-logo">' +
            '<div><strong>' + esc(_tr('Donate via bKash', 'Donate via bKash')) + '</strong><span>' + esc(_tr('Personal · Send Money', 'Personal · Send Money')) + '</span></div>' +
          '</div>' +
          '<button type="button" class="iq-donate-sheet-close" aria-label="' + esc(_tr('Close', 'Close')) + '" onclick="window.iqCloseDonateSheet()">&times;</button>' +
        '</div>' +
        '<div class="iq-donate-sheet-amt-box">' +
          '<span class="iq-donate-sheet-amt-lbl">' + esc(_tr('Amount', 'Amount')) + '</span>' +
          '<strong class="iq-donate-sheet-amt-val iq-tabular" id="iqDonateSheetAmt" dir="ltr">৳' + amt + '</strong>' +
        '</div>' +
        '<div class="iq-donate-amounts" role="group">' +
          [10, 20, 50, 100, 200].map(function(a) {
            return '<button type="button" class="iq-donate-chip' + (amt === a ? ' active' : '') + '" data-donate-amt="' + a + '" onclick="window.iqSelectDonateAmount(' + a + ')"><bdi dir="ltr">৳' + a + '</bdi></button>';
          }).join('') +
        '</div>' +
        '<div class="iq-donate-custom-row"><span class="iq-donate-currency" aria-hidden="true">৳</span><input type="number" id="iqDonateSheetInput" class="iq-donate-custom-input iq-tabular" min="10" step="1" inputmode="numeric" value="' + amt + '" placeholder="' + esc(_tr('Custom amount (min 10)', 'Custom amount (min 10)')) + '" aria-label="' + esc(_tr('Enter custom donation amount in taka', 'Enter custom donation amount in taka')) + '" oninput="window.iqSelectDonateAmount(this.value, true)"></div>' +
        '<div class="iq-donate-recipient">' +
          '<div><small>' + esc(_tr('Recipient (auto-copied on launch)', 'Recipient (auto-copied on launch)')) + '</small><strong dir="ltr" class="iq-tabular">01724486662</strong></div>' +
          '<button type="button" class="iq-donate-copy-pill" onclick="window.iqCopyBkash(false)">' + esc(_tr('Copy', 'Copy')) + '</button>' +
        '</div>' +
        '<div class="iq-donate-sheet-actions">' +
          '<button type="button" class="iq-donate-launch-btn" onclick="window.iqLaunchBkashApp()">' + esc(_tr('Open bKash App', 'Open bKash App')) + ' &rarr;</button>' +
          '<button type="button" class="iq-donate-ussd-btn" onclick="window.iqDialBkashUssd()">' + esc(_tr('Dial *247# (No App Needed)', 'Dial *247# (No App Needed)')) + '</button>' +
        '</div>' +
        '<div class="iq-donate-sheet-note">' + esc(_tr('JazakAllah Khair — 1. Tap above  2. Choose Send Money  3. Paste number & send.', 'JazakAllah Khair — 1. Tap above  2. Choose Send Money  3. Paste number & send.')) + '</div>' +
      '</div>';
    ov.addEventListener('click', function(e) { if (e.target === ov) window.iqCloseDonateSheet(); });
    document.body.appendChild(ov);
  };
  window.iqMaybeShowWeeklySadaqahPrompt = function() {
    var KEY = 'iq_sadaqah_prompt_at';
    var WEEK_MS = 7 * 24 * 60 * 60 * 1000;
    try {
      var last = Number(localStorage.getItem(KEY) || 0);
      if (last && (Date.now() - last) < WEEK_MS) return false;
      if (typeof window === 'undefined' || !window.App) return false;
      var rootEl = document.documentElement;
      if (rootEl && rootEl.classList && (rootEl.classList.contains('iq-boot-welcome') || rootEl.classList.contains('iq-overlay-open'))) return false;
      var intro = document.getElementById('introOverlay');
      if (intro && (intro.classList.contains('visible') || (intro.style.display && intro.style.display !== 'none'))) return false;
      var auth = document.getElementById('authOverlay');
      if (auth && (auth.classList.contains('show') || (auth.style.display && auth.style.display !== 'none'))) return false;
      var tour = document.getElementById('iqTourOverlay');
      if (tour && tour.style.display && tour.style.display !== 'none') return false;
      if (document.getElementById('iqDonateSheet') || document.getElementById('iqSadaqahPrompt')) return false;
      localStorage.setItem(KEY, String(Date.now()));
    } catch (e) { return false; }
    var esc = _escD;
    var ov = document.createElement('div');
    ov.id = 'iqSadaqahPrompt';
    ov.className = 'iq-donate-sheet-backdrop';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', _tr('Weekly Sadaqah Jariyah Reminder', 'Weekly Sadaqah Jariyah Reminder'));
    ov.innerHTML =
      '<div class="iq-donate-sheet iq-sadaqah-prompt">' +
        '<div class="iq-donate-sheet-head">' +
          '<div class="iq-donate-sheet-brand">' +
            '<img src="assets/icons/bkash-logo.png" alt="bKash" width="38" height="38" class="iq-donate-logo">' +
            '<div><strong>' + esc(_tr('Sadaqah Jariyah', 'Sadaqah Jariyah')) + '</strong><span>' + esc(_tr('Weekly gentle reminder', 'Weekly gentle reminder')) + '</span></div>' +
          '</div>' +
          '<button type="button" class="iq-donate-sheet-close" aria-label="' + esc(_tr('Close', 'Close')) + '" onclick="var el=document.getElementById(\'iqSadaqahPrompt\');if(el)el.remove();">&times;</button>' +
        '</div>' +
        '<p class="iq-sadaqah-hadith">' + esc(_tr('“Charity does not decrease wealth.” — Prophet Muhammad ﷺ (Sahih Muslim)', '“Charity does not decrease wealth.” — Prophet Muhammad ﷺ (Sahih Muslim)')) + '</p>' +
        '<p class="iq-sadaqah-msg">' + esc(_tr('Have you shared any Sadaqah this week? Even ৳10 helps keep Ibadah Quest free & ad-free for everyone.', 'Have you shared any Sadaqah this week? Even ৳10 helps keep Ibadah Quest free & ad-free for everyone.')) + '</p>' +
        '<div class="iq-donate-sheet-actions">' +
          '<button type="button" class="iq-donate-cta" onclick="var el=document.getElementById(\'iqSadaqahPrompt\');if(el)el.remove();window.iqOpenDonateSheet && window.iqOpenDonateSheet();">' + esc(_tr('Give Sadaqah via bKash', 'Give Sadaqah via bKash')) + ' &rarr;</button>' +
          '<button type="button" class="iq-donate-ussd-btn" onclick="var el=document.getElementById(\'iqSadaqahPrompt\');if(el)el.remove();">' + esc(_tr('Maybe Next Week', 'Maybe Next Week')) + '</button>' +
        '</div>' +
      '</div>';
    ov.addEventListener('click', function(e) { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov);
    return true;
  };
  if (typeof window !== 'undefined' && typeof setTimeout === 'function') {
    setTimeout(function() {
      try { if (window.iqMaybeShowWeeklySadaqahPrompt) window.iqMaybeShowWeeklySadaqahPrompt(); } catch (e) {}
    }, 6000);
  }
  window.getBadgesSwitcherHtml = getBadgesSwitcherHtml;
  window.renderOverview = renderOverview;
  window.renderSettings = renderSettings;
  window.renderAll = renderAll;
  window.renderDeferred = renderDeferred;
  window.markDirty = markDirty;
  window.clearDirty = clearDirty;
  window.renderToday = renderToday;
  window.renderLv = renderLv;
  window.renderStr = renderStr;
  window.renderTopBar = renderTopBar;
  window.renderSyncBadge = renderSyncBadge;
  window.handleSyncBadgeClick = handleSyncBadgeClick;
  window.renderQ = renderQ;
  window.renderAch = renderAch;
  window.renderProg = renderProg;
  window.renderProfile = renderProfile;
  window.renderStats = renderStats;
  window.announceToScreenReader = announceToScreenReader;
})();
