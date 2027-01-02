(function() {
  var _navHistory = [];
  var _currentNav = { cat: 'ibadah', tab: 'today' };
  var _isNavigatingBack = false;
  var _tabScrollMemory = {};

  var NESTED_BREADCRUMBS = {
    evening: { parentCat: 'worship', parentTab: 'morning', parentLabel: 'Dua & Adhkar', label: 'Evening Adhkar' },
    duas: { parentCat: 'worship', parentTab: 'morning', parentLabel: 'Dua & Adhkar', label: 'Daily Duas' },
    situational: { parentCat: 'worship', parentTab: 'morning', parentLabel: 'Dua & Adhkar', label: 'Situational Duas' },
    fasting: { parentCat: 'worship', parentTab: 'dhikr', parentLabel: 'Practice', label: 'Fasting' },
    charity: { parentCat: 'worship', parentTab: 'dhikr', parentLabel: 'Practice', label: 'Charity & Zakat' },
    memorization: { parentCat: 'worship', parentTab: 'dhikr', parentLabel: 'Practice', label: 'Hifz & SRS' }
  };

  function _updateBreadcrumbBar(tabId) {
    if (typeof document === 'undefined') return;
    var bar = document.getElementById('iqBreadcrumbBar');
    if (!bar) return;
    var meta = NESTED_BREADCRUMBS[tabId];
    if (!meta) {
      bar.hidden = true;
      bar.innerHTML = '';
      return;
    }
    var tr = function(s) { return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(s) : s; };
    var esc = function(s) { return (typeof window !== 'undefined' && typeof window.escapeHTML === 'function') ? window.escapeHTML(s) : String(s); };
    bar.hidden = false;
    bar.innerHTML =
      '<button type="button" class="iq-breadcrumb-back" onclick="App.activateTab(\'' + meta.parentTab + '\')">' +
        '<span class="iq-mirror-icon" aria-hidden="true">&lsaquo;</span> ' +
        '<span>' + esc(tr(meta.parentLabel)) + '</span>' +
      '</button>' +
      '<span class="iq-breadcrumb-sep" aria-hidden="true">/</span>' +
      '<span class="iq-breadcrumb-cur">' + esc(tr(meta.label)) + '</span>';
  }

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
    var group = (window.TAB_GROUPS && window.TAB_GROUPS[catId]) || [];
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
    timer: 'today',
    quests: 'journeys',
    profile: 'overview',
    progress: 'overview',
    goals: 'overview',
    rewards: 'trophies',
    finance: 'charity',
    zakatcalc: 'charity',
    gratitude: 'today',
    healthlog: 'today',
    jumuah: 'heart',
    wudu: 'heart',
    allah_names: 'heart',
    sunnahs: 'heart',
    virtues: 'heart',
    'vices-return': 'heart',
    'character-path': 'heart',
    'family-life': 'heart',
    community: 'heart',
    service: 'heart',
    wellness: 'heart',
    'worship-rulings': 'fiqh',
    'wealth-oaths': 'fiqh',
    aqeedah: 'fiqh',
    stories: 'seerah',
    akhirah: 'seerah',
    jannah: 'seerah',
    jahannam: 'seerah',
    grave: 'seerah',
    signs: 'seerah',
    prophets: 'seerah',
    sahaba: 'seerah',
    companions: 'seerah',
    women: 'seerah',
    scholars: 'seerah',
    scholars_names: 'seerah',
    names: 'heart',
    manners: 'heart',
    family: 'heart',
    health: 'heart',
    ummah: 'heart',
    character: 'heart',
    hajj: 'fiqh',
    qiyam: 'morning',
    wazaif: 'duas'
  };

  var SECTION_TO_CAT = {
    home: 'ibadah',
    quests: 'quests',
    worship: 'worship',
    knowledge: 'knowledge',
    profile: 'profile_main'
  };

  function _syncNavButtons(catId, clickedBtn, selector) {
    var sel = selector || '.bnav-btn, .iq-rail-btn';
    var activeBnav = null;
    document.querySelectorAll(sel).forEach(function(el) {
      var isMatch = el.getAttribute('data-cat') === catId || (!!clickedBtn && el === clickedBtn);
      el.classList.toggle('active', isMatch);
      if (el.getAttribute('role') === 'tab') {
        el.setAttribute('aria-selected', isMatch ? 'true' : 'false');
      }
      if (isMatch) {
        el.setAttribute('aria-current', 'page');
        if (el.classList && el.classList.contains('bnav-btn')) activeBnav = el;
      } else {
        el.removeAttribute('aria-current');
      }
    });
    if (activeBnav && typeof window !== 'undefined' && window.IQMotion && typeof window.IQMotion.syncNavIndicator === 'function') {
      var bnav = document.getElementById('bnav');
      if (bnav) window.IQMotion.syncNavIndicator(bnav, activeBnav);
    }
  }

  function switchCategory(catId, btn) {
    catId = LEGACY_CAT_REMAP[catId] || catId;
    if (!window.TAB_GROUPS || !window.TAB_GROUPS[catId]) catId = 'ibadah';
    try { renderDateLine(); } catch (e) {}
    document.querySelectorAll('.tab-panel').forEach(function(p) { p.classList.remove('active'); });
    _syncNavButtons(catId, btn, '.bnav-btn, .iq-rail-btn');
    if (window.S) { window.S.lastCat = catId; window.saveState(); }
    var firstTab = _firstTabForCategory(catId);
    activateTab(firstTab);
    var sc = document.querySelector('.app'); if (sc) sc.scrollTop = 0;
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) { window.scrollTo(0, 0); }
    }
  }

  function getSectionPanels(sectionName) {
    var sections = (typeof window !== 'undefined' && window.PANEL_SECTIONS) || {};
    return sections[sectionName] || null;
  }

  function findCategoryForTab(tabId) {
    if (typeof window !== 'undefined' && window.TAB_GROUPS) {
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
    }
    if (typeof window !== 'undefined' && window.PANEL_SECTIONS) {
      var secKeys = Object.keys(window.PANEL_SECTIONS);
      var targetPanel = 'panel-' + tabId;
      for (var si = 0; si < secKeys.length; si++) {
        var secKey = secKeys[si];
        var list = window.PANEL_SECTIONS[secKey];
        if (Array.isArray(list) && list.indexOf(targetPanel) !== -1) {
          return SECTION_TO_CAT[secKey] || secKey;
        }
      }
    }
    return null;
  }

  function activateTab(tabId, btn) {
    var rawTabId = tabId;
    tabId = LEGACY_TAB_REMAP[tabId] || tabId;
    var ownerCat = findCategoryForTab(tabId);
    if (!ownerCat && tabId && typeof document !== 'undefined' && !document.getElementById('panel-' + tabId) && tabId !== 'today') {
      tabId = 'today';
      ownerCat = 'ibadah';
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
    var currentCat = ownerCat || (window.S && window.S.lastCat) || 'ibadah';
    if (ownerCat && window.S && window.S.lastCat !== ownerCat) {
      window.S.lastCat = ownerCat;
      window.saveState();
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.setAttribute('data-active-segment', currentCat);
      document.body.setAttribute('data-active-tab', tabId);
    }
    if (!_isNavigatingBack && _currentNav.tab && (_currentNav.tab !== tabId || _currentNav.cat !== currentCat)) {
      if (typeof window !== 'undefined' && typeof window.scrollY === 'number') {
        _tabScrollMemory[_currentNav.tab] = window.scrollY;
      }
      _navHistory.push({ cat: _currentNav.cat, tab: _currentNav.tab });
      if (_navHistory.length > 30) _navHistory.shift();
    }
    _currentNav = { cat: currentCat, tab: tabId };
    _syncNavButtons(currentCat);
    _updateBreadcrumbBar(tabId);
    if (!window._hashNavigating) {
      if (currentCat) _pushTabState(currentCat, tabId);
    }
    document.querySelectorAll('.tab-panel').forEach(function(p) {
      p.classList.remove('active');
      p.classList.remove('iq-panel-enter');
    });
    var panel = (ownerCat === 'knowledge')
      ? (document.getElementById('panel-knowledge') || document.getElementById('panel-' + tabId))
      : document.getElementById('panel-' + tabId);
    if (panel) {
      panel.classList.add('active');
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function() { panel.classList.add('iq-panel-enter'); });
      } else {
        panel.classList.add('iq-panel-enter');
      }
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      var targetY = _isNavigatingBack && typeof _tabScrollMemory[tabId] === 'number' ? _tabScrollMemory[tabId] : 0;
      try { window.scrollTo({ top: targetY, behavior: 'auto' }); } catch (e) { window.scrollTo(0, targetY); }
    }
    if (ownerCat === 'knowledge') {
      window._knowledgeCat = tabId;
      window._knowledgeTopic = (rawTabId && rawTabId !== tabId) ? rawTabId : null;
    }
    var _lazyRender = {
      today:'renderToday', quests:'renderQ', journeys:'renderJourneys',
      overview:'renderOverview', settings:'renderSettings',
      profile:'renderProfile', trophies:'renderAch', progress:'renderProg',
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
    if (rawTabId !== 'timer' && typeof window.stopPrayerTimer === 'function') {
      window.stopPrayerTimer();
    }
    function _runTabRenderers() {
      if (ownerCat === 'knowledge' && typeof window.renderKnowledgeLibrary === 'function') {
        try { window.renderKnowledgeLibrary(tabId, rawTabId); } catch(e) { console.warn('Knowledge render ' + tabId + ' failed:', e.message); }
      } else if (_lazyRender[tabId] && window[_lazyRender[tabId]]) {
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
      if (tabId === 'trophies' && typeof window.renderAchievementShowcase === 'function') {
        try { window.renderAchievementShowcase(); } catch(e) {}
      }
      if (tabId === 'progress' && typeof window.renderGarden === 'function') {
        try { window.renderGarden(); } catch(e) {}
      }
    }
    _runTabRenderers();
    if (rawTabId === 'timer' && typeof window.openPrayerQiblaSheet === 'function') {
      try { window.openPrayerQiblaSheet(); } catch(e) { console.warn('openPrayerQiblaSheet failed:', e.message); }
    }
    if (typeof window.ensurePoolsForTab === 'function') {
      window.ensurePoolsForTab(rawTabId || tabId).then(function(loaded) {
        if (loaded) {
          if (typeof window.registerNewPoolRenderers === 'function') window.registerNewPoolRenderers();
          _runTabRenderers();
        }
      }).catch(function() {});
    }
    if ((tabId === 'hadith' || rawTabId === 'hadith') && typeof HADITH_COLLECTIONS_DATA === 'undefined') {
      if (typeof window.ensureHadithLoaded === 'function') {
        window.ensureHadithLoaded().then(function() {
          if (ownerCat === 'knowledge' && typeof window.renderKnowledgeLibrary === 'function') {
            window.renderKnowledgeLibrary(tabId, rawTabId);
          } else if (window.renderHadith) {
            window.renderHadith();
          }
        }).catch(function() {});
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
      quests: 'panel-journeys',
      stats: 'panel-stats',
      overview: 'panel-overview',
      growth: 'panel-overview',
      progress: 'panel-overview',
      profile: 'panel-overview'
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
    } else if (name === 'profile' || name === 'overview') {
      if (window.renderOverview) window.renderOverview();
      else if (window.renderProfile) window.renderProfile();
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
  window.getSectionPanels = getSectionPanels;
  window.findCategoryForTab = findCategoryForTab;
  window.activateTab = activateTab;
  window.goBackTab = goBackTab;
  window.switchTab = switchTab;
  window.renderTab = renderTab;
  window.updateTopBar = updateTopBar;
  window.initBnavKeyboardNav = initBnavKeyboardNav;
  window.populateTier1Icons = populateTier1Icons;

  function iqHandleBackGesture() {
    if (typeof document !== 'undefined') {
      var authOv = document.getElementById('authOverlay');
      if (authOv && authOv.style.display !== 'none' && !document.getElementById('authPinInput')) {
        if (typeof window.iqBackFromAuthToWelcome === 'function') window.iqBackFromAuthToWelcome();
        else if (window.Auth && typeof window.Auth.close === 'function') window.Auth.close();
        return true;
      }
      var introOv = document.getElementById('introOverlay');
      var setupView = document.getElementById('introSetupView');
      if (introOv && introOv.classList.contains('visible') && setupView && !setupView.hasAttribute('hidden')) {
        if (typeof window.iqBackToIntroMain === 'function') window.iqBackToIntroMain();
        return true;
      }
      var tourOv = document.getElementById('iqTourOverlay');
      if (tourOv && tourOv.classList && tourOv.classList.contains('is-open')) {
        if (typeof window.closeGuidedTour === 'function') window.closeGuidedTour(false);
        else { tourOv.classList.remove('is-open'); tourOv.style.display = 'none'; }
        return true;
      }
      for (var mi = 0; mi < ['confirmOverlay', 'iqPromptOverlay', 'iqAlertOverlay', 'amountModal', 'toastOverlay'].length; mi++) {
        var modId = ['confirmOverlay', 'iqPromptOverlay', 'iqAlertOverlay', 'amountModal', 'toastOverlay'][mi];
        var mod = document.getElementById(modId);
        if (mod && mod.style.display && mod.style.display !== 'none') {
          if (modId === 'toastOverlay' && (!mod.classList || !mod.classList.contains('iq-modal-open'))) continue;
          mod.style.display = 'none';
          return true;
        }
      }
      var infoOv = document.getElementById('iqCardInfoOverlay');
      if (infoOv) {
        var cBtn = infoOv.querySelector('.iq-info-close');
        if (cBtn) cBtn.click();
        else if (infoOv.parentNode) infoOv.parentNode.removeChild(infoOv);
        return true;
      }
      var notif = document.getElementById('iqNotifDrawer');
      if (notif && notif.classList.contains('open') && typeof window.closeNotifDrawer === 'function') {
        window.closeNotifDrawer();
        return true;
      }
      var ptapBd = document.getElementById('iqPrayerTapBackdrop');
      if (ptapBd && ptapBd.classList && ptapBd.classList.contains('show')) {
        if (typeof window.closePrayerTapSheet === 'function') window.closePrayerTapSheet();
        else ptapBd.classList.remove('show');
        return true;
      }
      var guideSh = document.getElementById('iqQuickGuideSheet');
      if (guideSh && guideSh.classList && guideSh.classList.contains('open')) {
        if (typeof window.closeQuickGuide === 'function') window.closeQuickGuide();
        else guideSh.classList.remove('open');
        return true;
      }
      for (var i = 0; i < ['iqPrayerSheet', 'iqChallengeSheet', 'iqMasjidSheet'].length; i++) {
        var sh = document.getElementById(['iqPrayerSheet', 'iqChallengeSheet', 'iqMasjidSheet'][i]);
        if (sh && sh.classList.contains('open') && typeof window.closeActiveSheet === 'function') {
          window.closeActiveSheet();
          return true;
        }
      }
    }
    if (typeof window.iqStepBackDua === 'function' && window.iqStepBackDua()) return true;
    var qPanel = typeof document !== 'undefined' ? document.getElementById('panel-quran') : null;
    if (qPanel && qPanel.classList.contains('active') && typeof window._isQuranSubViewOpen === 'function' && window._isQuranSubViewOpen()) {
      if (window.App && typeof window.App.quranBack === 'function') window.App.quranBack();
      return true;
    }
    var hPanel = typeof document !== 'undefined' ? document.getElementById('panel-hadith') : null;
    if (hPanel && hPanel.classList.contains('active') && typeof window._isHadithSubViewOpen === 'function' && window._isHadithSubViewOpen()) {
      if (window.App && typeof window.App.hadithBack === 'function') window.App.hadithBack();
      return true;
    }
    var kPanel = typeof document !== 'undefined' ? document.getElementById('panel-knowledge') : null;
    if (kPanel && kPanel.classList.contains('active') && window._knowledgeTopic && typeof window.closeKnowledgeTopic === 'function') {
      window.closeKnowledgeTopic();
      return true;
    }
    return false;
  }

  window.iqHandleBackGesture = iqHandleBackGesture;
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('popstate', function(e) {
      if (iqHandleBackGesture()) {
        window._iqBackHandledInPopstate = true;
        setTimeout(function() { window._iqBackHandledInPopstate = false; }, 0);
        return;
      }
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
      } else if (typeof location !== 'undefined' && location.hash && location.hash.indexOf('#/') === 0 && typeof window._parseHashAndNavigate === 'function' && window._parseHashAndNavigate()) {
        return;
      } else {
        goBackTab();
      }
    });
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('backbutton', function(e) {
      if (iqHandleBackGesture() || goBackTab()) {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function() {
    try { populateTier1Icons(); } catch(e) { console.error('bnav icons refill failed:', e); }
  });
})();
