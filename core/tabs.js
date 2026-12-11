(function() {
  var _activeCategoryId = null;
  var _navHistory = [];
  var _currentNav = { cat: 'ibadah', tab: 'today' };
  var _isNavigatingBack = false;

  function _escAttr(s){ return String(s).replace(/\\/g,'\\\\').replace(/"/g,'\\"'); }
  function _findByTabId(tabId){
    var esc = _escAttr(tabId);
    // Use escaped selector; fallback to manual scan if selector throws
    try { return document.querySelector('[data-tab="' + esc + '"]'); }
    catch(e){ var els=document.querySelectorAll('[data-tab]'); for(var i=0;i<els.length;i++) if(els[i].getAttribute('data-tab')===tabId) return els[i]; return null; }
  }

  function _pushTabState(catId, tabId) {
    if (tabId) {
      var hash = '#/' + encodeURIComponent(catId) + '/' + encodeURIComponent(tabId);
      history.pushState({ cat: catId, tab: tabId }, '', hash);
    }
  }

  function _findTabBtn(catId, tabId) {
    var group = window.TAB_GROUPS[catId] || [];
    var isCategorized = group.length > 0 && Array.isArray(group[0].tabs);
    if (isCategorized) {
      for (var i = 0; i < group.length; i++) {
        var found = group[i].tabs.find(function(t) { return t.id === tabId; });
        if (found) {
          return { catObj: group[i], tabBtn: _findByTabId(tabId) };
        }
      }
    }
    return { catObj: null, tabBtn: _findByTabId(tabId) };
  }

  function renderDateLine() {
    var el = document.getElementById('dateLine');
    if (!el) return;
    var fmtNum = function(n) { return (typeof window !== 'undefined' && typeof window.iqFormatNum === 'function') ? window.iqFormatNum(n) : String(n); };
    var d = new Date();
    var gMonth = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
    var g = fmtNum(d.getDate()) + ' ' + gMonth + ' ' + fmtNum(d.getFullYear());
    var h = '';
    try {
      var hd = window.getAdjustedHijri ? window.getAdjustedHijri(d) : (window.gregorianToHijri ? window.gregorianToHijri(d.getFullYear(), d.getMonth() + 1, d.getDate()) : null);
      if (hd && window.formatHijriLabel) {
        h = window.formatHijriLabel(hd);
      } else if (hd && window.HIJRI_MONTHS) {
        h = fmtNum(hd.day) + ' ' + window.HIJRI_MONTHS[(hd.month - 1) % 12] + ' ' + fmtNum(hd.year);
      }
    } catch (e) {}
    el.textContent = (h && h.trim()) ? (g + ' · ' + h) : g;
  }
  window.renderDateLine = renderDateLine;
    function _updateSegmentHeader(catId, subGroupLabel, tabId) {
    try {
      document.body.setAttribute('data-active-segment', catId);
      var activeTab = tabId || (window.S && window.S.lastSub) || 'today';
      document.body.setAttribute('data-active-tab', activeTab);
      var sph = document.getElementById('segmentPageHeader');
      var sphIcon = document.getElementById('sphIcon');
      var sphTitle = document.getElementById('sphTitle');
      var sphDesc = document.getElementById('sphDesc');
      var backBtn = document.getElementById('iqHeaderBackBtn');
      var menuBtn = document.getElementById('iqMenuBtn');
      if (backBtn && menuBtn) {
        var isHome = (catId === 'ibadah' && activeTab === 'today');
        backBtn.style.display = isHome ? 'none' : 'inline-flex';
        menuBtn.style.display = 'inline-flex';
      }
      if (sph && sphIcon && sphTitle && sphDesc) {
        if (catId === 'ibadah' && activeTab === 'today') {
          sph.style.display = 'none';
        } else {
          sph.style.display = 'flex';
          var tFn = typeof window.t === 'function' ? window.t : function(s){ return s; };
          var subLabelTx = subGroupLabel ? tFn(subGroupLabel) : '';
          var headerMap = {
            ibadah: {
              icon: window.iqIcon('home') || '🏠',
              title: subLabelTx ? (tFn('Daily') + ' › ' + subLabelTx) : tFn('Today & Worship'),
              desc: tFn('Daily prayers, Qibla direction, quests, and guided journeys')
            },
            worship: {
              icon: window.iqIcon('beads') || '📿',
              title: subLabelTx ? (tFn('Worship') + ' › ' + subLabelTx) : tFn('Worship & Habits'),
              desc: tFn("Qur'an, Adhkar, Sunnah devotions, Giving & Zakat, Health & Gratitude")
            },
            knowledge: {
              icon: window.iqIcon('book-open') || '📖',
              title: subLabelTx ? (tFn('Knowledge') + ' › ' + subLabelTx) : tFn('Islamic Knowledge'),
              desc: tFn("Tafsir, Hadith, Fiqh, Heart & Character, Seerah, and Sacred Names")
            },
            profile_main: {
              icon: window.iqIcon('user') || '👤',
              title: tFn('Account & Progress'),
              desc: tFn('Spiritual garden, streaks, trophies & personal progress')
            }
          };
          var cfg = headerMap[catId] || headerMap.ibadah;
          sphIcon.innerHTML = cfg.icon;
          sphTitle.textContent = cfg.title;
          sphDesc.textContent = cfg.desc;
        }
      }
      _renderSubtabsBar(catId, activeTab);
    } catch(e) {}
  }
  function _escHtml(v) {
    if (typeof window !== 'undefined' && typeof window.escapeHTML === 'function') return window.escapeHTML(v);
    return String(v == null ? '' : v).replace(/[&<>"']/g, function(ch) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
    });
  }
  function _renderSubtabsBar(catId, activeTab) {
    var bar = document.getElementById('iqSubtabsBar');
    if (!bar) return;
    if (catId === 'ibadah' && activeTab === 'today') {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    var groups = (typeof window !== 'undefined' && window.TAB_GROUPS && window.TAB_GROUPS[catId]) || [];
    if (!groups.length) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    var tFn = typeof window.t === 'function' ? window.t : function(s) { return s; };
    var iconFn = typeof window.iqIcon === 'function' ? window.iqIcon : function() { return ''; };
    var isGrouped = Array.isArray(groups[0].tabs);
    var activeGroup = null;
    if (isGrouped) {
      for (var i = 0; i < groups.length; i++) {
        if (groups[i].tabs.some(function(tb) { return tb.id === activeTab; })) {
          activeGroup = groups[i];
          break;
        }
      }
      if (!activeGroup) activeGroup = groups[0];
    }
    var html = '';
    if (isGrouped && groups.length > 1) {
      html += '<div class="iq-subgroups-row" role="tablist" aria-label="' + _escHtml(tFn('Topic groups')) + '">';
      for (var gi = 0; gi < groups.length; gi++) {
        var grp = groups[gi];
        var gActive = activeGroup && grp.id === activeGroup.id;
        html += '<button type="button" class="iq-subgroup-chip' + (gActive ? ' active' : '') + '" role="tab" aria-selected="' + (gActive ? 'true' : 'false') + '" onclick="window.selectCategory && window.selectCategory(\'' + _escHtml(grp.id) + '\')">' +
          '<span class="iq-subtab-ico" aria-hidden="true">' + iconFn(grp.icon || grp.id) + '</span>' +
          '<span>' + _escHtml(tFn(grp.label)) + '</span>' +
        '</button>';
      }
      html += '</div>';
    }
    var tabs = isGrouped ? (activeGroup ? activeGroup.tabs : []) : groups;
    if (tabs.length) {
      html += '<div class="iq-subtabs-row" role="tablist" aria-label="' + _escHtml(tFn('Subtabs')) + '">';
      for (var ti = 0; ti < tabs.length; ti++) {
        var tb = tabs[ti];
        var tActive = tb.id === activeTab;
        html += '<button type="button" class="iq-subtab-pill' + (tActive ? ' active' : '') + '" data-subtab="' + _escHtml(tb.id) + '" role="tab" aria-selected="' + (tActive ? 'true' : 'false') + '"' + (tActive ? ' aria-current="page"' : '') + ' onclick="App.activateTab(\'' + _escHtml(tb.id) + '\', this)">' +
          '<span class="iq-subtab-ico" aria-hidden="true">' + iconFn(tb.icon || tb.id) + '</span>' +
          '<span>' + _escHtml(tFn(tb.label)) + '</span>' +
        '</button>';
      }
      html += '</div>';
    }
    bar.innerHTML = html;
    bar.style.display = html ? 'flex' : 'none';
    var actEl = bar.querySelector && bar.querySelector('.iq-subtab-pill.active');
    if (actEl && typeof actEl.scrollIntoView === 'function') {
      try { actEl.scrollIntoView({ behavior: 'auto', block: 'nearest', inline: 'center' }); } catch (err) {}
    }
  }
  window._updateSegmentHeader = _updateSegmentHeader;

  function _firstTabForCategory(catId) {
    var group = (typeof window !== 'undefined' && window.TAB_GROUPS && window.TAB_GROUPS[catId]) || [];
    if (!group.length) return 'today';
    if (Array.isArray(group[0].tabs) && group[0].tabs.length) return group[0].tabs[0].id;
    return group[0].id || 'today';
  }

  var LEGACY_CAT_REMAP = {
    library: 'knowledge', names_main: 'knowledge', creed: 'knowledge',
    rewards: 'profile_main', growth: 'profile_main'
  };
  var LEGACY_TAB_REMAP = {
    finance: 'charity', zakatcalc: 'charity', gratitude: 'healthlog',
    rewards: 'profile', growth: 'progress'
  };

  function _syncNavButtons(catId, clickedBtn, selector) {
    var sel = selector || '.bnav-btn, .iq-rail-btn';
    document.querySelectorAll(sel).forEach(function(el) {
      var isMatch = el.getAttribute('data-cat') === catId || (!!clickedBtn && el === clickedBtn);
      el.classList.toggle('active', isMatch);
      el.setAttribute('aria-selected', isMatch ? 'true' : 'false');
      if (isMatch) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
  }

  function switchCategory(catId, btn) {
    catId = LEGACY_CAT_REMAP[catId] || catId;
    if (!window.TAB_GROUPS || !window.TAB_GROUPS[catId]) catId = 'ibadah';
    try { renderDateLine(); } catch (e) {}
    document.querySelectorAll('.tab-panel').forEach(function(p) { p.classList.remove('active'); });
    _syncNavButtons(catId, btn, '.bnav-btn, .iq-rail-btn');
    if (window.S) { window.S.lastCat = catId; window.saveState(); }
    var group = window.TAB_GROUPS[catId] || [];
    var hasMultipleGroups = group.length > 1 && Array.isArray(group[0].tabs);
    _activeCategoryId = (hasMultipleGroups || (group.length === 1 && Array.isArray(group[0].tabs))) ? group[0].id : null;
    var firstTab = _firstTabForCategory(catId);
    activateTab(firstTab);
    if (typeof window.syncIqDrawer === 'function') window.syncIqDrawer();
    var sc = document.querySelector('.app'); if (sc) sc.scrollTop = 0;
  }

  function selectCategory(catId) {
    _activeCategoryId = catId;
    var currentCat = (window.S && window.S.lastCat) || 'ibadah';
    var currentGroup = window.TAB_GROUPS[currentCat] || [];
    var cat = currentGroup.find(function(c) { return c.id === catId; });
    if (cat && Array.isArray(cat.tabs) && cat.tabs.length > 0) {
      activateTab(cat.tabs[0].id);
      _updateSegmentHeader(currentCat, cat.label, cat.tabs[0].id);
    } else {
      _updateSegmentHeader(currentCat, cat ? cat.label : null);
    }
    if (typeof window.syncIqDrawer === 'function') window.syncIqDrawer();
    var sc = document.querySelector('.app'); if (sc) sc.scrollTop = 0;
  }

  function drillDown(tabId, btn) {
    activateTab(tabId, btn);
  }

  function drillUp() {
    var currentCat = (window.S && window.S.lastCat) || 'ibadah';
    if (typeof window.openIqDrawer === 'function') {
      window.openIqDrawer(currentCat);
    }
  }

  function getSectionPanels(sectionName) {
    var sections = (typeof window !== 'undefined' && window.PANEL_SECTIONS) || {};
    return sections[sectionName] || null;
  }

  function findCategoryForTab(tabId) {
    if (tabId === 'gallery') return 'profile_main';
    if (typeof window === 'undefined' || !window.TAB_GROUPS) return null;
    var cats = Object.keys(window.TAB_GROUPS);
    for (var i = 0; i < cats.length; i++) {
      var cat = cats[i];
      var groups = window.TAB_GROUPS[cat];
      if (!Array.isArray(groups)) continue;
      for (var j = 0; j < groups.length; j++) {
        var item = groups[j];
        if (item.id === tabId) return cat;
        if (Array.isArray(item.tabs)) {
          for (var k = 0; k < item.tabs.length; k++) {
            if (item.tabs[k].id === tabId) return cat;
          }
        }
      }
    }
    return null;
  }

  function activateTab(tabId, btn) {
    tabId = LEGACY_TAB_REMAP[tabId] || tabId;
    if (tabId && typeof document !== 'undefined' && !document.getElementById('panel-' + tabId) && tabId !== 'today') {
      tabId = findCategoryForTab(tabId) ? tabId : 'today';
    }
    document.querySelectorAll('.iq-drawer-tab, .iq-rail-sub-btn').forEach(function(b) {
      var match = b.getAttribute('data-tab') === tabId;
      b.classList.toggle('active', match);
      b.setAttribute('aria-selected', match ? 'true' : 'false');
      if (match) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    if (btn && btn.classList) {
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
    }
    if (window.S) { window.S.lastSub = tabId; window.S.lastTab = tabId; window.saveState(); }
    document.body.setAttribute('data-active-tab', tabId);
    var currentCat = (window.S && window.S.lastCat) || 'ibadah';
    var ownerCat = findCategoryForTab(tabId);
    if (ownerCat && ownerCat !== currentCat) {
      currentCat = ownerCat;
      if (window.S) { window.S.lastCat = currentCat; window.saveState(); }
    }
    if (!_isNavigatingBack && _currentNav.tab && (_currentNav.tab !== tabId || _currentNav.cat !== currentCat)) {
      _navHistory.push({ cat: _currentNav.cat, tab: _currentNav.tab });
      if (_navHistory.length > 30) _navHistory.shift();
    }
    _currentNav = { cat: currentCat, tab: tabId };
    _syncNavButtons(currentCat);
    var catGroups = window.TAB_GROUPS[currentCat] || [];
    var activeGrp = null;
    if (Array.isArray(catGroups)) {
      for (var gi = 0; gi < catGroups.length; gi++) {
        if (catGroups[gi].tabs && catGroups[gi].tabs.some(function(tb) { return tb.id === tabId; })) {
          activeGrp = catGroups[gi];
          break;
        }
      }
    }
    _updateSegmentHeader(currentCat, activeGrp ? activeGrp.label : null, tabId);
    if (typeof window.syncIqDrawer === 'function') window.syncIqDrawer();
    if (!window._hashNavigating) {
      if (currentCat) _pushTabState(currentCat, tabId);
    }
    document.querySelectorAll('.tab-panel').forEach(function(p) { p.classList.remove('active'); });
    var panel = document.getElementById('panel-' + tabId);
    if (panel) panel.classList.add('active');
    var _lazyRender = {
      today:'renderToday', quests:'renderQ', journeys:'renderJourneys',
      profile:'renderProfile', trophies:'renderAch', progress:'renderProg', gallery:'renderComponentGallery',
      duas:'renderDuas', quran:'renderQuran', hadith:'renderHadith', sunnahs:'renderSunnahs', dhikr:'renderDhikr',
      stories:'renderStories', allah_names:'renderNames', scholars_names:'renderScholars',
      fasting:'renderFasting', charity:'renderCharity', memorization:'renderMemorization', healthlog:'renderHealthLog',
      morning:'renderMorning', evening:'renderEvening', sahaba:'renderSahaba', seerah:'renderSeerah',
      tafsir:'renderTafsir', aqeedah:'renderAqeedah', akhirah:'renderAkhirah', prophets:'renderProphets',
      women:'renderWomen', wudu:'renderWudu', fiqh:'renderFiqh', jannah:'renderJannah',
      jahannam:'renderJahannam', grave:'renderGrave', signs:'renderSigns', jumuah:'renderJumuah',
      salah:'renderSalah', situational:'renderSituationalDhikr', extradeeds:'renderExtraDeeds', volprayers:'renderVolPrayers',
      timer:'renderPrayerTimes', stats:'renderStats', goals:'renderPersonalGoals',
      virtues:'renderVirtues', 'vices-return':'renderVicesreturn', 'character-path':'renderCharacterpath',
      'worship-rulings':'renderWorshiprulings', 'wealth-oaths':'renderWealthoaths', 'family-life':'renderFamilylife',
      service:'renderService', community:'renderCommunity', wellness:'renderWellness'
    };
    if (tabId !== 'timer' && typeof window.stopPrayerTimer === 'function') {
      window.stopPrayerTimer();
    }
    function _runTabRenderers() {
      if (_lazyRender[tabId] && window[_lazyRender[tabId]]) {
        try { window[_lazyRender[tabId]](); } catch(e) { console.warn('Lazy render ' + tabId + ' failed:', e.message); }
      }
      if (tabId === 'charity') {
        if (typeof window.renderFinance === 'function') { try { window.renderFinance(); } catch(e) {} }
        if (typeof window.renderFinanceTab === 'function') { try { window.renderFinanceTab(); } catch(e) {} }
        if (typeof window.renderZakatCalc === 'function') { try { window.renderZakatCalc(); } catch(e) {} }
      }
      if (tabId === 'healthlog' && typeof window.renderGratitude === 'function') {
        try { window.renderGratitude(); } catch(e) {}
      }
      if (tabId === 'progress' && typeof window.renderGarden === 'function') {
        try { window.renderGarden(); } catch(e) {}
      }
    }
    _runTabRenderers();
    if (typeof window.ensurePoolsForTab === 'function') {
      window.ensurePoolsForTab(tabId).then(function(loaded) {
        if (loaded) {
          if (typeof window.registerNewPoolRenderers === 'function') window.registerNewPoolRenderers();
          _runTabRenderers();
        }
      }).catch(function() {});
    }
    if (tabId === 'hadith' && typeof HADITH_COLLECTIONS_DATA === 'undefined') {
      if (typeof window.ensureHadithLoaded === 'function') {
        window.ensureHadithLoaded().then(function() { if (window.renderHadith) window.renderHadith(); }).catch(function() {});
      }
    }
  }

  function switchTab(name) {
    if (window.S) window.S.lastTab = name;
    if (window.S) window.saveState();
    var content = document.getElementById('mainContent');
    if (content) { content.classList.add('fading'); setTimeout(function() { content.classList.remove('fading'); }, 60); }
    renderTab(name);
  }

  function renderTab(name) {
    var panelMap = {
      home: 'panel-today',
      quests: 'panel-quests',
      stats: 'panel-stats',
      growth: 'panel-progress',
      progress: 'panel-progress',
      profile: 'panel-profile'
    };
    document.querySelectorAll('.tab-panel').forEach(function(p) { p.classList.remove('active'); });
    var panelId = panelMap[name] || 'panel-today';
    var panel = document.getElementById(panelId);
    if (panel) panel.classList.add('active');
    if (name === 'home') {
      if (window.renderPrayers) window.renderPrayers();
      if (window.renderVol) window.renderVol();
      if (window.renderDeeds) window.renderDeeds();
      if (window.renderIqFeed) window.renderIqFeed();
      if (window.renderTopBar) window.renderTopBar();
    } else if (name === 'quests') {
      if (window.renderQ) window.renderQ();
      if (window.renderAch) window.renderAch();
    } else if (name === 'stats') {
      if (window.Dashboard && typeof window.Dashboard.renderInsights === 'function') window.Dashboard.renderInsights();
    } else if (name === 'growth' || name === 'progress') {
      if (window.renderProg) window.renderProg();
      if (window.renderGarden) window.renderGarden();
    } else if (name === 'profile') {
      if (window.renderProfile) window.renderProfile();
    }
    if (window.updateTopBar) window.updateTopBar();
  }

  function updateTopBar() {
    if (window.renderTopBar) window.renderTopBar();
  }

  function initBnavKeyboardNav() {
    var bnav = document.getElementById('bnav');
    if (!bnav) return;
    bnav.addEventListener('keydown', function(e) {
      var tabs = Array.from(bnav.querySelectorAll('.bnav-btn'));
      if (tabs.length === 0) return;
      var currentIndex = tabs.findIndex(function(tb) { return tb.classList.contains('active'); });
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        var nextIndex = (currentIndex + 1) % tabs.length;
        tabs[nextIndex].focus();
        tabs[nextIndex].click();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        var prevIndex = (currentIndex - 1 + tabs.length) % tabs.length;
        tabs[prevIndex].focus();
        tabs[prevIndex].click();
      } else if (e.key === 'Home') {
        e.preventDefault();
        tabs[0].focus();
        tabs[0].click();
      } else if (e.key === 'End') {
        e.preventDefault();
        tabs[tabs.length - 1].focus();
        tabs[tabs.length - 1].click();
      }
    });
  }

  function populateTier1Icons() {
    document.querySelectorAll('.bnav-btn, .iq-rail-btn').forEach(function(btn) {
      var span = btn.querySelector('.bnav-icon') || btn.querySelector('.iq-rail-icon');
      if (!span || span.childElementCount > 0) return;
      var cat = btn.getAttribute('data-cat');
      if (!cat) return;
      var icon = window.iqIcon(cat);
      if (icon) span.innerHTML = icon;
    });
    document.querySelectorAll('.iq-rail-sub-btn[data-icon]').forEach(function(btn) {
      var span = btn.querySelector('.iq-rail-sub-icon');
      if (!span || span.childElementCount > 0) return;
      var iconKey = btn.getAttribute('data-icon');
      if (!iconKey) return;
      var icon = window.iqIcon(iconKey);
      if (icon) span.innerHTML = icon;
    });
  }

  function goBackTab() {
    if (_navHistory.length > 0) {
      var prev = _navHistory.pop();
      _isNavigatingBack = true;
      window._hashNavigating = true;
      try {
        if (window.S && prev.cat) window.S.lastCat = prev.cat;
        activateTab(prev.tab);
      } finally {
        _isNavigatingBack = false;
        window._hashNavigating = false;
      }
      return true;
    }
    if (_currentNav.tab !== 'today' || _currentNav.cat !== 'ibadah') {
      _isNavigatingBack = true;
      window._hashNavigating = true;
      try {
        if (window.S) window.S.lastCat = 'ibadah';
        activateTab('today');
      } finally {
        _isNavigatingBack = false;
        window._hashNavigating = false;
      }
      return true;
    }
    return false;
  }

  window._pushTabState = _pushTabState;
  window._findTabBtn = _findTabBtn;
  window.switchCategory = switchCategory;
  window.selectCategory = selectCategory;
  window.getSectionPanels = getSectionPanels;
  window.activateTab = activateTab;
  window.goBackTab = goBackTab;
  window.drillDown = drillDown;
  window.drillUp = drillUp;
  window.switchTab = switchTab;
  window.renderTab = renderTab;
  window.initBnavKeyboardNav = initBnavKeyboardNav;
  window.populateTier1Icons = populateTier1Icons;

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('popstate', function(e) {
      if (e && e.state && e.state.tab) {
        _isNavigatingBack = true;
        window._hashNavigating = true;
        try {
          if (window.S && e.state.cat) window.S.lastCat = e.state.cat;
          activateTab(e.state.tab);
        } finally {
          _isNavigatingBack = false;
          window._hashNavigating = false;
        }
      } else {
        goBackTab();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function() {
    try { populateTier1Icons(); } catch(e) { console.error('bnav icons refill failed:', e); }
  });
})();