/* features/guided-tour.js — Adaptive Spotlight Walkthrough & Quick Guide Sheet */
(function() {
  var _stepIdx = 0;
  var _isOpen = false;
  var _prevFocus = null;
  var _keyHandler = null;
  var _resizeHandler = null;

  function _tr(k) {
    return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(k) : k;
  }

  function _esc(v) {
    return (typeof window !== 'undefined' && typeof window.escapeHTML === 'function')
      ? window.escapeHTML(String(v == null ? '' : v))
      : String(v == null ? '' : v);
  }

  function _fmtNum(n) {
    return (typeof window !== 'undefined' && typeof window.iqFormatNum === 'function')
      ? window.iqFormatNum(n)
      : String(n);
  }

  var GUIDED_TOUR_STEPS = [
    {
      id: 'welcome',
      title: 'Welcome to Ibadah Quest',
      body: 'Take 30 seconds to see where your prayers, quests, dhikr, knowledge, and settings live.',
      desktop: null,
      mobile: null
    },
    {
      id: 'nav',
      title: 'Five Calm Pillars',
      body: 'Move smoothly between Today, Quests, Practice (Dhikr, Dua, Quran, Hadith), Knowledge, and Profile.',
      desktop: '#iqDesktopRail .iq-rail-nav',
      mobile: '#bnav'
    },
    {
      id: 'focus',
      title: "Today's Sanctuary",
      body: 'See your next prayer countdown, Qibla compass, and daily focus rings at a glance.',
      desktop: '#iqHeroChallenge',
      mobile: '#iqHeroChallenge'
    },
    {
      id: 'prayers',
      title: 'Log Prayers & Qada',
      body: 'Tap any daily prayer to log it on time or as Qada, earning steady Hasanat XP with gentle feedback.',
      desktop: '#prayerArea',
      mobile: '#prayerArea'
    },
    {
      id: 'quests',
      title: 'Daily Quests & Streaks',
      body: 'Small consistent goals keep your rhythm alive without guilt — Grace Mode protects your streak when needed.',
      desktop: '#homeQuestArea',
      mobile: '#homeQuestArea'
    },
    {
      id: 'guide',
      title: 'Help Is Always One Tap Away',
      body: 'Tap the ? button anytime to open the Quick Guide map or replay this walkthrough.',
      desktop: '#iqDesktopRail .iq-rail-guide-btn',
      mobile: '#iqGuideBtn'
    }
  ];

  function _isDesktopViewport() {
    return typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(min-width: 1024px)').matches;
  }

  function _resolveTarget(step) {
    if (!step || typeof document === 'undefined') return null;
    var sel = _isDesktopViewport() ? step.desktop : step.mobile;
    if (!sel) return null;
    var el = document.querySelector(sel);
    if (!el) return null;
    try {
      var st = window.getComputedStyle ? window.getComputedStyle(el) : null;
      if (st && (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0')) return null;
      var rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (!rect || rect.width < 4 || rect.height < 4) return null;
    } catch (e) {
      return null;
    }
    return el;
  }

  function _markTourComplete() {
    try {
      if (typeof S !== 'undefined' && S) {
        if (!S.tour || typeof S.tour !== 'object') S.tour = {};
        S.tour.complete = true;
        if (typeof saveState === 'function') saveState();
      }
      if (typeof localStorage !== 'undefined') localStorage.setItem('iq_tour_done', '1');
    } catch (e) {}
  }

  function _isTourComplete() {
    try {
      if (typeof S !== 'undefined' && S && S.tour && S.tour.complete) return true;
      if (typeof localStorage !== 'undefined' && localStorage.getItem('iq_tour_done') === '1') return true;
    } catch (e) {}
    return false;
  }

  function _positionCard(card, rect) {
    if (!card || typeof window === 'undefined') return;
    if (!rect || !_isDesktopViewport()) {
      card.style.top = '';
      card.style.left = '';
      card.style.bottom = '';
      card.classList.toggle('is-centered', !rect);
      return;
    }
    card.classList.remove('is-centered');
    var vw = window.innerWidth || 1280;
    var vh = window.innerHeight || 800;
    var cardW = Math.min(360, vw - 32);
    var cardH = card.offsetHeight || 210;
    var top = rect.bottom + 16;
    var left = rect.left + (rect.width / 2) - (cardW / 2);

    if (rect.right + 16 + cardW <= vw - 16 && rect.width < 320) {
      left = rect.right + 16;
      top = Math.max(16, Math.min(vh - cardH - 16, rect.top));
    } else if (top + cardH > vh - 16) {
      top = Math.max(16, rect.top - cardH - 16);
    }
    left = Math.max(16, Math.min(vw - cardW - 16, left));
    card.style.top = Math.round(top) + 'px';
    card.style.left = Math.round(left) + 'px';
  }

  function _renderStep() {
    var overlay = document.getElementById('iqTourOverlay');
    if (!overlay) return;
    var step = GUIDED_TOUR_STEPS[_stepIdx] || GUIDED_TOUR_STEPS[0];
    var target = _resolveTarget(step);
    if (target && typeof target.scrollIntoView === 'function') {
      try { target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' }); } catch (e) {}
    }

    var rect = target && target.getBoundingClientRect ? target.getBoundingClientRect() : null;
    var total = GUIDED_TOUR_STEPS.length;
    var isFirst = _stepIdx === 0;
    var isLast = _stepIdx === total - 1;

    var dotsHtml = GUIDED_TOUR_STEPS.map(function(_, i) {
      return '<span class="iq-tour-dot' + (i === _stepIdx ? ' is-active' : (i < _stepIdx ? ' is-done' : '')) + '" aria-hidden="true"></span>';
    }).join('');

    var spotStyle = '';
    if (rect) {
      var pad = 6;
      spotStyle = 'top:' + Math.max(4, Math.round(rect.top - pad)) + 'px;' +
        'left:' + Math.max(4, Math.round(rect.left - pad)) + 'px;' +
        'width:' + Math.round(rect.width + pad * 2) + 'px;' +
        'height:' + Math.round(rect.height + pad * 2) + 'px;';
    }

    overlay.innerHTML =
      (rect ? '<div class="iq-tour-spotlight" style="' + spotStyle + '" aria-hidden="true"></div>' : '<div class="iq-tour-scrim" aria-hidden="true"></div>') +
      '<div class="iq-tour-card' + (rect ? '' : ' is-centered') + '" role="dialog" aria-modal="true" aria-labelledby="iqTourTitle">' +
        '<div class="iq-tour-top">' +
          '<span class="iq-tour-step-pill iq-tabular">' + _esc(_fmtNum(_stepIdx + 1) + ' / ' + _fmtNum(total)) + '</span>' +
          '<button type="button" class="iq-tour-skip" onclick="window.closeGuidedTour && window.closeGuidedTour(true)">' + _esc(_tr('Skip')) + '</button>' +
        '</div>' +
        '<h3 id="iqTourTitle" class="iq-tour-title">' + _esc(_tr(step.title)) + '</h3>' +
        '<p class="iq-tour-body">' + _esc(_tr(step.body)) + '</p>' +
        '<div class="iq-tour-dots">' + dotsHtml + '</div>' +
        '<div class="iq-tour-actions">' +
          (isFirst
            ? '<button type="button" class="iq-tour-btn is-ghost" onclick="window.openQuickGuide && window.openQuickGuide()">' + _esc(_tr('Full Map')) + '</button>'
            : '<button type="button" class="iq-tour-btn is-ghost" onclick="window.iqTourPrev && window.iqTourPrev()"><span class="iq-mirror-icon" aria-hidden="true">&lsaquo;</span> ' + _esc(_tr('Back')) + '</button>') +
          '<button type="button" class="iq-tour-btn is-primary" id="iqTourPrimaryBtn" onclick="' +
            (isLast ? 'window.closeGuidedTour && window.closeGuidedTour(true)' : 'window.iqTourNext && window.iqTourNext()') + '">' +
            _esc(_tr(isLast ? 'Begin' : 'Next')) + (isLast ? '' : ' <span class="iq-mirror-icon" aria-hidden="true">&rsaquo;</span>') +
          '</button>' +
        '</div>' +
      '</div>';

    var card = overlay.querySelector('.iq-tour-card');
    _positionCard(card, rect);
    if (typeof window.announceToScreenReader === 'function') {
      window.announceToScreenReader(_tr(step.title) + '. ' + _tr(step.body));
    }
    var primary = overlay.querySelector('#iqTourPrimaryBtn');
    if (primary && typeof primary.focus === 'function') {
      try { primary.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function iqTourNext() {
    if (!_isOpen) return;
    if (_stepIdx < GUIDED_TOUR_STEPS.length - 1) {
      _stepIdx++;
      _renderStep();
    } else {
      closeGuidedTour(true);
    }
  }

  function iqTourPrev() {
    if (!_isOpen) return;
    if (_stepIdx > 0) {
      _stepIdx--;
      _renderStep();
    }
  }

  function closeGuidedTour(markComplete) {
    _isOpen = false;
    if (markComplete !== false) _markTourComplete();
    var overlay = document.getElementById('iqTourOverlay');
    if (overlay) {
      overlay.classList.remove('is-open');
      overlay.style.display = 'none';
      overlay.setAttribute('aria-hidden', 'true');
      overlay.innerHTML = '';
    }
    if (_keyHandler) {
      document.removeEventListener('keydown', _keyHandler);
      _keyHandler = null;
    }
    if (_resizeHandler && typeof window.removeEventListener === 'function') {
      window.removeEventListener('resize', _resizeHandler);
      _resizeHandler = null;
    }
    if (_prevFocus && typeof _prevFocus.focus === 'function') {
      try { _prevFocus.focus(); } catch (e) {}
      _prevFocus = null;
    }
  }

  function startGuidedTour() {
    closeQuickGuide();
    if (typeof window.closeActiveSheet === 'function') {
      try { window.closeActiveSheet(); } catch (e) {}
    }
    if (typeof window.App !== 'undefined' && window.App && typeof window.App.switchCategory === 'function') {
      try { window.App.switchCategory('ibadah'); } catch (e) {}
    }
    var overlay = document.getElementById('iqTourOverlay');
    if (!overlay) return;
    _prevFocus = document.activeElement || null;
    _stepIdx = 0;
    _isOpen = true;
    overlay.style.display = 'block';
    overlay.setAttribute('aria-hidden', 'false');
    overlay.classList.add('is-open');

    _keyHandler = function(e) {
      if (!_isOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); closeGuidedTour(true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); iqTourNext(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); iqTourPrev(); }
    };
    _resizeHandler = function() { if (_isOpen) _renderStep(); };
    if (typeof document.addEventListener === 'function') document.addEventListener('keydown', _keyHandler);
    if (typeof window.addEventListener === 'function') window.addEventListener('resize', _resizeHandler);
    setTimeout(function() { if (_isOpen) _renderStep(); }, 60);
  }

  function maybeStartGuidedTour() {
    if (_isTourComplete()) return false;
    var intro = document.getElementById('introOverlay');
    if (intro && intro.style.display !== 'none' && intro.classList.contains('visible')) return false;
    var auth = document.getElementById('authOverlay');
    if (auth && auth.style.display !== 'none') return false;
    startGuidedTour();
    return true;
  }

  function openQuickGuide() {
    if (_isOpen) closeGuidedTour(false);
    var sheet = document.getElementById('iqQuickGuideSheet');
    var body = document.getElementById('iqQuickGuideBody');
    if (!sheet || !body) return;

    var pillars = [
      { cat: 'ibadah', icon: 'home', title: 'Today', desc: 'Log your 5 daily prayers, Qada recovery, next prayer countdown, Qibla compass, and Daily Quests.' },
      { cat: 'quests', icon: 'map', title: 'Quests', desc: 'Follow 40-day habit journeys, milestone stations, and your 999-level spiritual rank path.' },
      { cat: 'worship', icon: 'beads', title: 'Practice', desc: 'Tasbih Dhikr counter, Morning & Evening Adhkar, Daily Duas, 114-Surah Quran reader, Hadith, and Fasting.' },
      { cat: 'knowledge', icon: 'book-open', title: 'Knowledge', desc: 'Searchable library for Tafsir Ibn Kathir, Fiqh rulings, 99 Names of Allah, Sunnah, and Seerah.' },
      { cat: 'profile_main', icon: 'user', title: 'Profile', desc: 'Weekly streak & Grace Mode, Spiritual Garden, Trophy Cabinet, 30-day Analytics, and Settings.' }
    ];

    var iconFn = typeof window.iqIcon === 'function' ? window.iqIcon : function() { return ''; };
    body.innerHTML =
      '<div class="iq-guide-hero">' +
        '<div>' +
          '<h3>' + _esc(_tr('Your Map to Ibadah Quest')) + '</h3>' +
          '<p>' + _esc(_tr('Everything is organized into 5 calm pillars. Tap any section below to jump straight there.')) + '</p>' +
        '</div>' +
        '<button type="button" class="iq-tour-btn is-primary" onclick="window.startGuidedTour && window.startGuidedTour()">' + _esc(_tr('Start 30s Interactive Tour')) + '</button>' +
      '</div>' +
      '<div class="iq-guide-grid">' +
        pillars.map(function(p) {
          return '<button type="button" class="iq-guide-item" onclick="window.closeQuickGuide && window.closeQuickGuide();App.switchCategory(\'' + p.cat + '\')">' +
            '<span class="iq-guide-item-icon" aria-hidden="true">' + iconFn(p.icon) + '</span>' +
            '<span class="iq-guide-item-copy"><strong>' + _esc(_tr(p.title)) + '</strong><small>' + _esc(_tr(p.desc)) + '</small></span>' +
            '<span class="iq-guide-item-arrow iq-mirror-icon" aria-hidden="true">&rsaquo;</span>' +
          '</button>';
        }).join('') +
      '</div>' +
      '<div class="iq-guide-tips">' +
        '<h4>' + _esc(_tr('Helpful Tips')) + '</h4>' +
        '<ul>' +
          '<li>' + _esc(_tr('Offline-first: all prayers, Quran, and Dhikr save privately on your device even without internet.')) + '</li>' +
          '<li>' + _esc(_tr('Cloud Sync: sign in anytime from Profile → Settings to back up streaks and sync across devices.')) + '</li>' +
          '<li>' + _esc(_tr('Grace Mode: toggle it in Profile → Overview to keep your streak safe on exempt or rest days.')) + '</li>' +
        '</ul>' +
      '</div>';

    sheet.removeAttribute('inert');
    sheet.setAttribute('aria-hidden', 'false');
    sheet.classList.add('open');
    if (typeof window.iqHaptic === 'function') window.iqHaptic(8);
  }

  function closeQuickGuide() {
    var sheet = document.getElementById('iqQuickGuideSheet');
    if (!sheet) return;
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.setAttribute('inert', '');
  }

  if (typeof window !== 'undefined') {
    window.GUIDED_TOUR_STEPS = GUIDED_TOUR_STEPS;
    window.startGuidedTour = startGuidedTour;
    window.maybeStartGuidedTour = maybeStartGuidedTour;
    window.closeGuidedTour = closeGuidedTour;
    window.iqTourNext = iqTourNext;
    window.iqTourPrev = iqTourPrev;
    window.openQuickGuide = openQuickGuide;
    window.closeQuickGuide = closeQuickGuide;
  }
})();
