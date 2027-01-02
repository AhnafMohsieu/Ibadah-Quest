/* core/actions.js — App boot orchestration, hash routing, delegation & window.App facade */
(function() {
  'use strict';

  function _dialogs() { return window.Dialogs || {}; }
  function _settings() { return window.Settings || {}; }
  function _transfer() { return window.DataTransfer || {}; }
  function _infoModals() { return window.InfoModals || {}; }

  const NEW_POOL_TITLES = {
    zakatrules:    iqIcon('wallet') + ' Zakat — Purifying Your Wealth',
    salahrules:    iqIcon('mosque') + ' Salah — The Pillar of Prayer',
    sawmrules:     iqIcon('moon') + ' Sawm — The Fast of Ramadan',
    hajjrules:     iqIcon('mosque') + ' Hajj — The Sacred Pilgrimage',
    purification:  iqIcon('droplets') + ' Purification (Taharah)',
    trade:         iqIcon('handshake') + ' Islamic Trade & Commerce',
    inheritance:   iqIcon('scroll') + ' Laws of Inheritance (Mirath)',
    oaths:         iqIcon('hand-heart') + ' Oaths & Vows in Islam',
    sufism:        iqIcon('heart') + ' Sufism & Spiritual Paths',
    tazkiyah:      iqIcon('sparkles') + ' Tazkiyah — Soul Purification',
    fear:          iqIcon('alert-triangle') + ' Fear of Allah (Khawf)',
    hope:          iqIcon('heart') + ' Hope in Allah (Raja)',
    loveofallah:   iqIcon('heart') + ' Love of Allah',
    contentment:   iqIcon('heart') + ' Contentment (Qana\'ah)',
    reflection:    iqIcon('pencil') + ' Reflection & Contemplation',
    mentalhealth:  iqIcon('brain') + ' Mental Health in Islam',
    brotherhood:   iqIcon('handshake') + ' Brotherhood in Islam',
    sisterhood:    iqIcon('flower') + ' Sisterhood in Islam',
    orphans2:      iqIcon('heart') + ' Care for Orphans',
    elderly:       iqIcon('user') + ' Respecting the Elderly',
    disabled:      iqIcon('heart') + ' Inclusion & Disability',
    antiracism:    iqIcon('globe') + ' Anti-Racism in Islam',
    poverty:       iqIcon('heart') + ' Poverty & Social Justice',
    volunteering:  iqIcon('heart') + ' Volunteering in Islam'
  };
  window.NEW_POOL_TITLES = NEW_POOL_TITLES;

  function registerNewPoolRenderers() {
    if (typeof NEW_POOLS === 'undefined' || !NEW_POOLS) return;
    window.NEW_POOLS = NEW_POOLS;
    Object.keys(NEW_POOLS).forEach(function(k) {
      window['render' + k] = function() {
        const title = NEW_POOL_TITLES[k] || (iqIcon('sparkles') + ' ' + k.charAt(0).toUpperCase() + k.slice(1));
        if (typeof window.poolRender === 'function') window.poolRender(k + 'Area', title, NEW_POOLS[k], k + 'Idx');
      };
    });
  }
  window.registerNewPoolRenderers = registerNewPoolRenderers;
  registerNewPoolRenderers();

  function _escAttr(s) { return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"'); }
  function _findBnavByCat(cat) {
    var esc = _escAttr(cat);
    try { return document.querySelector('.bnav-btn[data-cat="' + esc + '"]'); }
    catch (e) {
      var els = document.querySelectorAll('.bnav-btn');
      for (var i = 0; i < els.length; i++) if (els[i].getAttribute('data-cat') === cat) return els[i];
      return null;
    }
  }

  function _parseHashAndNavigate() {
    const hash = location.hash;
    if (hash && hash.startsWith('#/')) {
      const parts = hash.slice(2).split('/');
      if (parts.length === 2) {
        const cat = decodeURIComponent(parts[0] || '');
        const tab = decodeURIComponent(parts[1] || '');
        if (window.TAB_GROUPS && window.TAB_GROUPS[cat]) {
          window._hashNavigating = true;
          window.switchCategory(cat, _findBnavByCat(cat));
          window.activateTab(tab, null);
          window._hashNavigating = false;
          return true;
        }
      }
    }
    return false;
  }

  function _initHashRouting() {
    window._parseHashAndNavigate = _parseHashAndNavigate;
    if (typeof window.addEventListener !== 'function') return;
    window.addEventListener('hashchange', function() {
      if (window._hashNavigating) return;
      _parseHashAndNavigate();
    });
    window.addEventListener('popstate', function(e) {
      if (window._iqBackHandledInPopstate) return;
      if (e.state && e.state.cat && e.state.tab) {
        window._hashNavigating = true;
        window.switchCategory(e.state.cat, _findBnavByCat(e.state.cat));
        window.activateTab(e.state.tab, null);
        window._hashNavigating = false;
      }
    });
  }

  function _setFrontOverlayLock(locked) {
    try {
      var root = typeof document !== 'undefined' && document.documentElement;
      if (!root || !root.classList) return;
      root.classList.remove('iq-boot-welcome');
      root.classList.toggle('iq-overlay-open', !!locked);
    } catch (e) {}
  }

  function initApp() {
    const overlay = document.getElementById('introOverlay');
    var mirrorSeen = false;
    try { mirrorSeen = localStorage.getItem('iq_intro_seen') === '1'; } catch (e) {}
    const introSeen = (S ? !!S.introSeen : false) || mirrorSeen;
    var isGuest = false;
    try { isGuest = localStorage.getItem('iq_guest_mode') === '1'; } catch (e) {}
    const needsAuthLogin = !isGuest && !!(window.CloudSync && typeof window.CloudSync.getCachedUser === 'function' && !window.CloudSync.getCachedUser());
    const pendingAuthOpen = !!window.__iqPendingAuthOpen;
    if (pendingAuthOpen) window.__iqPendingAuthOpen = false;
    let _bootOverlayActive = false;
    if (overlay) {
      if (pendingAuthOpen && window.Auth && typeof window.Auth.show === 'function') {
        overlay.classList.remove('visible');
        overlay.style.display = 'none';
        overlay.style.opacity = '0';
        overlay.style.pointerEvents = 'none';
        window.Auth.show('login');
        _bootOverlayActive = true;
      } else if (!introSeen || needsAuthLogin) {
        if (typeof _transfer().showWelcomeOverlay === 'function') {
          _transfer().showWelcomeOverlay();
        } else {
          overlay.style.display = 'flex';
          overlay.style.opacity = '1';
          overlay.style.pointerEvents = 'auto';
          overlay.classList.add('visible');
        }
        _bootOverlayActive = true;
      } else {
        overlay.classList.remove('visible');
        overlay.style.display = 'none';
        overlay.style.opacity = '0';
        overlay.style.pointerEvents = 'none';
      }
    }
    if (window.Auth && typeof window.Auth.checkStartupAuth === 'function') {
      if (window.Auth.checkStartupAuth() === false) _bootOverlayActive = true;
    } else if (window.Auth && typeof window.Auth.isLocked === 'function' && window.Auth.isLocked()) {
      window.Auth.show('unlock');
      _bootOverlayActive = true;
    }
    _setFrontOverlayLock(_bootOverlayActive);
    if (typeof _settings().iqApplyTheme === 'function') _settings().iqApplyTheme();
    try { if (typeof window.iqSyncLangDir === 'function') window.iqSyncLangDir(); } catch (e) {}

    const t = today();
    if (S.lad !== t) {
      window._iqPrevLad = S.lad;
      S.lad = t;
      if (S.ab && S.ab.exp < t) S.ab = null;
      if (typeof window.recalc === 'function') window.recalc();
      saveState();
    }
    try { if (typeof window.syncSeason === 'function') window.syncSeason(t); } catch (e) { console.warn('seasonal sync failed:', e); }
    if (S.log && Object.keys(S.log).length > 400) compactLogs();
    if (typeof window.genDQ === 'function') window.genDQ();
    if (typeof window.genWQ === 'function') window.genWQ();
    if (typeof window.genMQ === 'function') window.genMQ();
    if (typeof window.genYQ === 'function') window.genYQ();
    if (typeof window.genLQ === 'function') window.genLQ();
    if (typeof window.refreshContent === 'function') window.refreshContent();
    if (typeof window.recalc === 'function') window.recalc();
    if (typeof window.checkQ === 'function') window.checkQ();
    if (typeof window.compactStorage === 'function') window.compactStorage();
    S.lv = lvFrom(S.xp);
    saveState();
    (window.initCalView || (typeof initCalView === 'function' ? initCalView : function() {}))();
    (window.renderAll || (typeof renderAll === 'function' ? renderAll : function() {}))();
    if (window.renderDailyContent) window.renderDailyContent();

    const modalQueue = [];
    if (window.showWeeklySummary) modalQueue.push(window.showWeeklySummary);
    if (window.showDailySummary) modalQueue.push(window.showDailySummary);
    if (typeof _dialogs().runModalQueue === 'function') {
      _dialogs().runModalQueue(modalQueue, 10000);
    }

    try {
      const prevHashNav = window._hashNavigating;
      if (_bootOverlayActive) window._hashNavigating = true;
      try {
        if (!_parseHashAndNavigate()) {
          const LEGACY_CAT_MAP = { library: 'knowledge', names_main: 'knowledge', creed: 'knowledge', rewards: 'profile_main', growth: 'profile_main' };
          const LEGACY_TAB_MAP = { finance: 'charity', zakatcalc: 'charity', gratitude: 'healthlog', rewards: 'profile', growth: 'progress' };
          const savedCat = S ? (LEGACY_CAT_MAP[S.lastCat] || S.lastCat) : null;
          const savedSub = S ? (LEGACY_TAB_MAP[S.lastSub] || S.lastSub) : null;
          const activeCat = (savedCat && window.TAB_GROUPS && window.TAB_GROUPS[savedCat]) ? savedCat : 'ibadah';
          window.switchCategory(activeCat, _findBnavByCat(activeCat));
          if (savedSub) {
            window.activateTab(savedSub, null);
          }
        }
      } finally {
        if (_bootOverlayActive) window._hashNavigating = prevHashNav;
      }
    } catch (e) { console.warn('Initial nav render failed:', e); }
  }

  function finishInit() {
    if (typeof _settings().iqApplyTheme === 'function') _settings().iqApplyTheme();
    try { initApp(); } catch (e) { console.error('Step 3 initApp failed:', e); }
    try { if (window.initSearch) window.initSearch(); } catch (e) { console.error('Step 3b initSearch failed:', e); }
    try { if (window.initFAB) window.initFAB(); } catch (e) { console.error('Step 3c initFAB failed:', e); }
    try { if (window.initPullRefresh) window.initPullRefresh(); } catch (e) { console.error('Step 3d initPullRefresh failed:', e); }
    try {
      if (window.requestNotificationPermission) window.requestNotificationPermission();
      if (S.notificationsEnabled && window.scheduleNotifications) window.scheduleNotifications();
    } catch (e) { console.error('Step 3e notifications init failed:', e); }
    try {
      document.addEventListener('click', (e) => {
        const sr = document.getElementById('globalSearchResults');
        if (sr && !e.target.closest('.global-search-wrap')) sr.classList.remove('show');
      });
    } catch (e) { console.error('Step 6 clickOutside failed:', e); }
    try { if (window.initBnavKeyboardNav) window.initBnavKeyboardNav(); } catch (e) { console.error('Step 8c bnav keyboard nav failed:', e); }
    try { if (window.populateTier1Icons) window.populateTier1Icons(); } catch (e) { console.error('Step 8b bnav icons failed:', e); }
    try { if (typeof _dialogs().initModalKeyboardHandlers === 'function') _dialogs().initModalKeyboardHandlers(); } catch (e) { console.error('Step 9 modal keyboard handlers failed:', e); }
    try { _initHashRouting(); } catch (e) { console.error('Step 10b hash routing init failed:', e); }

    // Quota-failure banner: show on 'iq:quota', wire dismiss (re-arms the flag),
    // and cover a quota failure that happened before init finished.
    try {
      window.showStorageBanner = function() {
        var b = document.getElementById('storageBanner');
        if (b) b.style.display = 'flex';
      };
      function dismissStorageBanner() {
        var b = document.getElementById('storageBanner');
        if (b) b.style.display = 'none';
        try { window.__iqQuotaFailed = false; } catch (err) {} // re-arm
      }
      if (typeof window.addEventListener === 'function') {
        window.addEventListener('iq:quota', function() { window.showStorageBanner(); });
      }
      var sbClose = document.getElementById('storageBannerClose');
      if (sbClose) sbClose.addEventListener('click', dismissStorageBanner);
      if (window.__iqQuotaFailed) window.showStorageBanner();
    } catch (e) { console.error('Step 10d storage banner init failed:', e); }

    // Deferred feature scripts execute after init()/renderAll(), so re-render
    // ONLY deferred panels once DOMContentLoaded fires.
    try {
      var postDeferHook = function() {
        try { if (window.renderDeferred) window.renderDeferred(); } catch (e) { console.error('Post-defer re-render failed:', e); }
        try { if (window.renderIqFeed) window.renderIqFeed(); } catch (e) {}
        try { if (window.renderDailyContent) window.renderDailyContent(); } catch (e) {}
        try { if (window.renderAchievementShowcase) window.renderAchievementShowcase(); } catch (e) {}
        try { if (window.autoTrackJourneyProgress) window.autoTrackJourneyProgress(); } catch (e) { console.error('Post-defer journey tracking failed:', e); }
        try { if (typeof window.syncSeason === 'function') window.syncSeason(today()); } catch (e) { console.error('Post-defer seasonal sync failed:', e); }
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', postDeferHook);
      } else {
        postDeferHook();
      }
    } catch (e) { console.error('Step 10c post-defer re-render hook failed:', e); }

    try {
      document.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && (e.target.matches('.card-item, .vol-card, .card-info-btn') || e.target.matches('.ach-card, .quest-row, .deed-card, [role="button"][tabindex="0"]'))) {
          e.preventDefault();
          e.target.click();
        }
      });
    } catch (e) { console.error('Step 11 card keyboard nav failed:', e); }

    function appAction(name) {
      return function() {
        var fn = window[name];
        if (typeof fn === 'function') return fn.apply(window, arguments);
        console.warn('[App] ' + name + ' called but feature not loaded');
        return undefined;
      };
    }

    var dialogs = _dialogs();
    var settings = _settings();
    var transfer = _transfer();
    var infoModals = _infoModals();

    window.App = {
      toggleP: window.toggleP, togglePrayerQada: window.togglePrayerQada, togglePrayerSegment: appAction('togglePrayerSegment'), advanceQadaPenalty: appAction('advanceQadaPenalty'), togglePrayerPause: appAction('togglePrayerPause'), toggleV: window.toggleV, toggleD: window.toggleD,
      detail: (id) => infoModals.openCardInfoModal && infoModals.openCardInfoModal('detail', id),
      tip: (id) => infoModals.openCardInfoModal && infoModals.openCardInfoModal('tip', id),
      toggleQuest: window.toggleQuest, addGratitude: window.addGratitude, toggleFasting: window.toggleFasting, setCharityGoals: window.setCharityGoals,
      grantDailyXp: window.grantDailyXp, grantCappedDailyXp: window.grantCappedDailyXp,
      logWater: appAction('logWater'),
      logSleep: appAction('logSleep'),
      logExercise: appAction('logExercise'),
      toggleMeal: appAction('toggleMeal'),
      addMemorization: window.addMemorization, markHifzReviewed: window.markHifzReviewed, toggleMorning: window.toggleMorning, toggleEvening: window.toggleEvening,
      ensureQuranBanglaLoaded: window.ensureQuranBanglaLoaded, ensureQuranIndoPakLoaded: window.ensureQuranIndoPakLoaded,
      setTafsirEdition: appAction('setTafsirEdition'),
      switchUser: transfer.switchUser, logout: transfer.logout, resetAll: transfer.resetAll,
      exportData: transfer.exportData, exportCSVData: transfer.exportCSVData, importData: transfer.importData, deleteAllUserData: transfer.deleteAllUserData,
      toggleBookmark: settings.toggleBookmark, isBookmarked: settings.isBookmarked,
      toggleVolCat: appAction('toggleVolCat'), toggleDeedCat: appAction('toggleDeedCat'),
      iqSetTheme: settings.iqSetTheme, iqSetSeasonalAccent: settings.iqSetSeasonalAccent, iqSetScriptScale: settings.iqSetScriptScale, iqSetSoundEnabled: settings.iqSetSoundEnabled,
      iqSetNumerals: settings.iqSetNumerals, iqSetBnTermMode: settings.iqSetBnTermMode, iqSetHijriOffset: settings.iqSetHijriOffset, iqSetLanguage: settings.iqSetLanguage,
      iqSetQuranScript: settings.iqSetQuranScript, iqSetQuranTranslation: settings.iqSetQuranTranslation, iqSetKhatamGoal: settings.iqSetKhatamGoal, iqLogKhatamPages: settings.iqLogKhatamPages,
      openContentErrorModal: dialogs.openContentErrorModal, submitContentErrorReport: dialogs.submitContentErrorReport,
      openChangelogModal: dialogs.openChangelogModal,
      testNotification: appAction('sendTestNotification'),
      updateNotifSetting: appAction('updateNotificationSettings'),
      openMuhasabah: appAction('openMuhasabah'),
      dismissMuhasabah: appAction('dismissMuhasabah'),
      joinJourney: appAction('joinJourney'),
      manualRefresh: window.manualRefreshContent, ensureQuranLoaded: window.ensureQuranLoaded, ensureHadithLoaded: window.ensureHadithLoaded,
      recoverSalvage: transfer.recoverSalvage, recoverFresh: transfer.recoverFresh, recoverImport: transfer.recoverImport,
      setQuranView: window.setQuranView, quranSearchFilter: window.quranSearchFilter, openQuranSurah: window.openQuranSurah, quranBack: window.quranBack, openQuranJuz: window.openQuranJuz, adjustQuranFont: appAction('adjustQuranFont'), setQuranTint: appAction('setQuranTint'),
      openHadithCollection: window.openHadithCollection, openHadithBook: window.openHadithBook, hadithBack: window.hadithBack,
      playQuranVerse: window.playQuranVerse, playSurah: window.playSurah, stopSurah: window.stopSurah, setQuranReciter: window.setQuranReciter, playJuz: window.playJuz, updateJuzButton: window.updateJuzButton,
      calPrevMonth: window.calPrevMonth, calNextMonth: window.calNextMonth, calGoToday: window.calGoToday, selectAvatar: settings.selectAvatar,
      toggleNotifications: appAction('toggleNotifications'),
      switchCategory: appAction('switchCategory'),
      selectCategory: appAction('selectCategory'),
      activateTab: appAction('activateTab'),
      toggleWorshipModule: appAction('toggleWorshipModule'),
      tapDhikr: appAction('tapDhikr'),
      toggleDhikrHaptic: appAction('toggleDhikrHaptic'),
      resetDhikr: appAction('resetDhikr'),
      nextDhikr: appAction('nextDhikr'),
      selectDhikr: appAction('selectDhikr'),
      openSituational: appAction('openSituational'),
      situationalBack: appAction('situationalBack'),
      tapSituationalDhikr: appAction('tapSituationalDhikr'),
      toggleSitFav: appAction('toggleSitFav'),
      openExtraDeeds: appAction('openExtraDeeds'),
      extraDeedsBack: appAction('extraDeedsBack'),
      openVolPrayers: appAction('openVolPrayers'),
      volPrayersBack: appAction('volPrayersBack'),
      openMasjidCheckins: appAction('openMasjidCheckins'),
      openChallengeDetail: appAction('openChallengeDetail'),
      openPrayerQiblaSheet: appAction('openPrayerQiblaSheet'),
      openNotifDrawer: appAction('openNotifDrawer'),
      closeActiveSheet: appAction('closeActiveSheet'),
      openKnowledgeTopic: appAction('openKnowledgeTopic'),
      closeKnowledgeTopic: appAction('closeKnowledgeTopic'),
      toggleAvatarPicker: function() {
        if (window.Auth && typeof window.Auth.show === 'function') {
          window.Auth.show('avatar');
        } else if (typeof dialogs.toast === 'function') {
          dialogs.toast(iqIcon('user'), 'Avatar picker unavailable', false, 2000);
        }
      },
      lockApp: function() {
        if (window.Auth && typeof window.Auth.lockUser === 'function') {
          window.Auth.lockUser();
        }
      },
      openSecuritySettings: function() {
        if (window.Auth && typeof window.Auth.show === 'function') {
          window.Auth.show('security');
        }
      },
      syncNow: async function() {
        if (!window.CloudSync) { if (typeof dialogs.toast === 'function') dialogs.toast(iqIcon('info'), 'Cloud sync unavailable', false, 2000); return; }
        const res = await window.CloudSync.pushState(S);
        if (typeof window.renderProfile === 'function') window.renderProfile();
        if (typeof dialogs.toast === 'function') {
          if (res && res.ok) dialogs.toast(iqIcon('check'), 'Saved to cloud', false, 2000);
          else dialogs.toast(iqIcon('info'), (res && res.offline) ? 'Offline — internet connection required to save' : ((res && res.error) || 'Save failed'), false, 2600);
        }
      },
      promptPwaInstall: async function() {
        if (window._iqDeferredInstallPrompt) {
          try {
            window._iqDeferredInstallPrompt.prompt();
            await window._iqDeferredInstallPrompt.userChoice;
            window._iqDeferredInstallPrompt = null;
            if (typeof window.renderProfile === 'function') window.renderProfile();
            return;
          } catch (e) {}
        }
        if (typeof dialogs.iqAlertDialog === 'function') {
          dialogs.iqAlertDialog('Get Ibadah Quest on Mobile', 'Android App (.apk): Download directly from https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-Android.apk (or tap Chrome menu ⋮ -> Install app).\n\niPhone / iPad (Safari): Tap the Share button, then "Add to Home Screen".');
        }
      }
    };
    window.iqSetTheme = settings.iqSetTheme;
    window.closeToastOverlay = dialogs.closeToastOverlay;
    if (window.NativeBridge && typeof window.NativeBridge.initNativeChrome === 'function') {
      try { window.NativeBridge.initNativeChrome(); } catch (e) {}
    }
    console.log('Ibadah Quest initialized. window.App is set.');
  }

  function _getS() {
    return typeof S !== 'undefined' ? S : (typeof window !== 'undefined' ? window.S : null);
  }
  function _setS(next) {
    if (typeof S !== 'undefined') S = next;
    else if (typeof globalThis !== 'undefined') globalThis.S = next;
    if (typeof window !== 'undefined') window.S = next;
  }

  if (typeof _transfer().setBootHooks === 'function') {
    _transfer().setBootHooks({
      initApp: initApp,
      finishInit: finishInit,
      getState: _getS,
      setState: _setS,
      getCurrentUser: function() { return typeof currentUser !== 'undefined' ? currentUser : 'default'; },
      setCurrentUser: function(u) { if (typeof currentUser !== 'undefined') currentUser = u; }
    });
  }

  function init() {
    try { if (typeof window.resolveCurrentUser === 'function') window.resolveCurrentUser(); } catch (e) { console.error('Step 0 resolve user failed:', e); }
    try { _setS(window.loadState()); } catch (e) { console.error('Step 1 loadState failed:', e); }
    // Corrupt boot: hold the app on the recovery modal; finishInit (and its
    // saveState calls) must not run until the user resolves the corruption.
    if (window.Recovery && window.Recovery.decideBootRoute(window) === 'recovery') {
      if (typeof _transfer().showRecoveryModal === 'function') _transfer().showRecoveryModal();
      return;
    }
    finishInit();
  }

  async function initAsync() {
    try { if (typeof window.resolveCurrentUser === 'function') window.resolveCurrentUser(); } catch (e) { console.error('Step 0 resolve user failed:', e); }
    try {
      _setS(typeof window.loadStateAsync === 'function' ? await window.loadStateAsync() : window.loadState());
    } catch (e) {
      console.error('Step 1 async loadState failed:', e);
      try { _setS(window.loadState()); } catch (fallbackError) { console.error('Step 1 fallback loadState failed:', fallbackError); }
    }
    // Corrupt boot: same gate as init() — never reach finishInit while flagged.
    if (window.Recovery && window.Recovery.decideBootRoute(window) === 'recovery') {
      if (typeof _transfer().showRecoveryModal === 'function') _transfer().showRecoveryModal();
      return;
    }
    if (window.CloudSync && typeof window.CloudSync.init === 'function') {
      var cloudTimer = null;
      try {
        const cloudInit = await Promise.race([
          window.CloudSync.init(),
          new Promise(function(resolve) { cloudTimer = setTimeout(function() { resolve(null); }, 6000); })
        ]);
        if (cloudTimer) { clearTimeout(cloudTimer); cloudTimer = null; }
        if (cloudInit && cloudInit.user && _getS()) {
          const pullFn = window.CloudSync.pullState || window.CloudSync.pullAndMerge;
          const pullRes = await pullFn(_getS());
          if (pullRes && pullRes.ok && pullRes.state) {
            _setS(pullRes.state);
            if (!pullRes.remote) {
              try { saveState(); } catch (e) {}
            }
          }
        }
      } catch (e) {
        if (cloudTimer) { clearTimeout(cloudTimer); cloudTimer = null; }
        console.warn('CloudSync boot init failed:', e);
      }
    }
    finishInit();
  }

  function startJourney() {
    try { S.introSeen = true; } catch (e) {}
    try { localStorage.setItem('iq_intro_seen', '1'); } catch (e) {}
    try { saveState(); } catch (e) {}
    var overlay = document.getElementById('introOverlay');
    var isGuest = false;
    try { isGuest = localStorage.getItem('iq_guest_mode') === '1'; } catch (e) {}
    var needsAuth = !isGuest && window.CloudSync && !window.CloudSync.getCachedUser() && window.Auth && typeof window.Auth.show === 'function';
    if (needsAuth) {
      window.Auth.show('login');
      if (overlay) {
        overlay.classList.remove('visible');
        overlay.style.display = 'none';
        overlay.style.opacity = '0';
        overlay.style.pointerEvents = 'none';
        overlay.style.transition = '';
      }
      _setFrontOverlayLock(true);
      return;
    }
    if (overlay) {
      overlay.style.transition = 'opacity 0.4s ease-out';
      overlay.style.opacity = '0';
      setTimeout(function() {
        overlay.classList.remove('visible');
        overlay.style.display = 'none';
        overlay.style.transition = '';
        _setFrontOverlayLock(false);
        S.introSeen = true; saveState();
        if (typeof window.isOnboardingComplete === 'function' && !window.isOnboardingComplete()) {
          setTimeout(function() { if (typeof window.startOnboarding === 'function') window.startOnboarding(); }, 80);
        }
      }, 420);
    } else {
      _setFrontOverlayLock(false);
    }
  }
  window.startJourney = startJourney;

  function setupOfflineDetection() {
    try {
      if (typeof navigator === 'undefined' || typeof window === 'undefined') return;
      const banner = document.getElementById('offlineBanner');
      if (!banner) return;
      if (typeof window.addEventListener !== 'function') return;
      function update() {
        banner.style.display = navigator.onLine ? 'none' : 'flex';
      }
      window.addEventListener('online', update);
      window.addEventListener('offline', update);
      update();
    } catch (e) {}
  }

  function setupGlobalActionDelegation() {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
    if (typeof window !== 'undefined' && window._iqBadgesActionDelegated) return;
    if (typeof window !== 'undefined') window._iqBadgesActionDelegated = true;
    document.addEventListener('click', function(e) {
      var target = e && e.target;
      var btn = target && typeof target.closest === 'function' ? target.closest('[data-action]') : null;
      if (!btn) return;
      var action = btn.getAttribute('data-action');
      if (action === 'switch-tab') {
        var tab = btn.getAttribute('data-tab');
        if (tab && window.App && typeof window.App.activateTab === 'function') {
          window.App.activateTab(tab);
        }
      } else if (action === 'toggle-worship-module') {
        var mod = btn.getAttribute('data-module');
        if (mod && typeof window.toggleWorshipModule === 'function') {
          window.toggleWorshipModule(mod);
        }
      }
    });
  }

  setupGlobalActionDelegation();
  setupOfflineDetection();

  try {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window._iqDeferredInstallPrompt = null;
      window.addEventListener('beforeinstallprompt', function(e) {
        e.preventDefault();
        window._iqDeferredInstallPrompt = e;
        if (typeof window.renderProfile === 'function') {
          try { window.renderProfile(); } catch (err) {}
        }
      });
    }
  } catch (e) {}

  if (window.storageReady) {
    Promise.resolve(window.storageReady).then(initAsync).catch(function(e) {
      console.error('Ibadah Quest async init error:', e);
      console.error('Stack:', e.stack);
      try {
        init();
      } catch (initError) {
        console.error('Ibadah Quest sync fallback init error:', initError);
      }
    });
  } else {
    try {
      init();
    } catch (e) {
      console.error('Ibadah Quest init error:', e);
      console.error('Stack:', e.stack);
    }
  }
})();
