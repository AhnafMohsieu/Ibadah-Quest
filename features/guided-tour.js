/* features/guided-tour.js — adaptive spotlight tour for navigation wayfinding */
(function () {
  var STEPS = [
    { icon: 'sparkles', title: 'Welcome to your Sanctuary', text: 'This 1-minute tour shows you where to go and how to explore. Tap Next to begin.', desktop: null, mobile: null },
    { icon: 'compass', title: 'Move between sections', text: 'Home, Worship, Knowledge and Profile live here. On a phone, tap All Sections to see the whole map.', desktop: '.iq-rail-nav', mobile: '#iqMenuBtn' },
    { icon: 'today', title: "Today's Focus", text: 'Your daily snapshot: progress ring, next prayer and a 7-day rhythm. Tap Details for the full plan.', desktop: '#iqHeroChallenge', mobile: '#iqHeroChallenge' },
    { icon: 'mosque', title: 'Log a prayer', text: 'Tap a prayer to log it. Qada makes up a missed one; the info button explains the details.', desktop: '#prayerArea', mobile: '#prayerArea' },
    { icon: 'beads', title: 'Daily challenges', text: 'Dhikr, Quran, Masjid visits and quests — tap any card to jump straight in.', desktop: '#iqFeedArea', mobile: '#iqFeedArea' },
    { icon: 'search', title: 'Find anything', text: 'All Sections holds every topic; the search box finds duas, fiqh and Prophetic ways instantly.', desktop: '.iq-rail-browse-btn', mobile: '.global-search' },
    { icon: 'sparkles', title: 'You are ready', text: 'Begin with one small sincere act. Replay this tour anytime from Take the tour.', desktop: null, mobile: null }
  ];

  var active = false;
  var index = 0;
  var returnFocus = null;

  function tr(k) {
    return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(k) : k;
  }
  function esc(v) {
    return (typeof window !== 'undefined' && typeof window.escapeHTML === 'function')
      ? window.escapeHTML(String(v == null ? '' : v))
      : String(v == null ? '' : v);
  }
  function icon(name) {
    return (typeof iqIcon === 'function') ? iqIcon(name) : '';
  }
  function isDesktop() {
    return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(min-width: 1024px)').matches);
  }
  function resolveTarget(step) {
    var sel = (isDesktop() ? step.desktop : step.mobile) || step.desktop || step.mobile;
    if (!sel || typeof document === 'undefined' || !document.querySelector) return null;
    var el = document.querySelector(sel);
    if (!el) return null;
    if (el.offsetParent === null && (!el.getClientRects || el.getClientRects().length === 0)) return null;
    return el;
  }
  function dots() {
    var out = '';
    for (var i = 0; i < STEPS.length; i++) out += '<span class="iq-tour-dot' + (i === index ? ' active' : '') + '"></span>';
    return out;
  }
  function spotStyle(el) {
    if (!el.getBoundingClientRect) return null;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    var pad = 6;
    var radius = (typeof getComputedStyle === 'function') ? (parseFloat(getComputedStyle(el).borderRadius) || 12) : 12;
    return 'left:' + Math.max(0, r.left - pad) + 'px;top:' + Math.max(0, r.top - pad) +
      'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) +
      'px;border-radius:' + radius + 'px;';
  }
  function cardClass(spot, rect) {
    if (!spot) return ' class="iq-tour-card centered"';
    var vw = (typeof window !== 'undefined' && window.innerWidth) || (typeof document !== 'undefined' && document.documentElement && document.documentElement.clientWidth) || 1024;
    if (vw < 640 || !rect) return ' class="iq-tour-card sheet"';
    var left = rect.right + 16;
    if (left + 340 > vw) left = Math.max(12, rect.left - 352);
    var top = Math.min(Math.max(12, rect.top), Math.max(12, ((typeof window !== 'undefined' && window.innerHeight) || 800) - 300));
    return ' class="iq-tour-card" style="left:' + left + 'px;top:' + top + 'px;"';
  }
  function renderTourStep() {
    if (!active || typeof document === 'undefined') return;
    var ov = document.getElementById('iqTourOverlay');
    if (!ov) return;
    var step = STEPS[index];
    var target = resolveTarget(step);
    var rect = (target && target.getBoundingClientRect) ? target.getBoundingClientRect() : null;
    var spot = target ? spotStyle(target) : null;
    if (target && target.scrollIntoView) target.scrollIntoView({ block: 'center' });
    ov.innerHTML = '<div class="iq-tour-backdrop' + (spot ? '' : ' centered') + '" onclick="window.skipTour()"></div>' +
      (spot ? '<div class="iq-tour-spotlight" style="' + spot + '"></div>' : '') +
      '<div' + cardClass(spot, rect) + ' role="dialog" aria-modal="true" aria-live="polite" aria-label="' + esc(tr('Guided tour')) + '">' +
        '<div class="iq-tour-head"><span class="iq-tour-step">' + esc(tr('Step')) + ' ' + (index + 1) + ' / ' + STEPS.length + '</span>' +
          '<button type="button" class="iq-tour-close" onclick="window.skipTour()" aria-label="' + esc(tr('Close tour')) + '">&times;</button></div>' +
        '<div class="iq-tour-icon">' + icon(step.icon) + '</div>' +
        '<h2>' + esc(tr(step.title)) + '</h2>' +
        '<p>' + esc(tr(step.text)) + '</p>' +
        '<div class="iq-tour-dots">' + dots() + '</div>' +
        '<div class="iq-tour-actions">' +
          (index > 0
            ? '<button type="button" class="iq-tour-btn" onclick="window.prevTourStep()">' + esc(tr('Back')) + '</button>'
            : '<span></span>') +
          '<button type="button" class="iq-tour-btn" onclick="window.skipTour()">' + esc(tr('Skip')) + '</button>' +
          '<button type="button" class="iq-tour-btn iq-tour-next" onclick="window.nextTourStep()">' +
            esc(tr(index === STEPS.length - 1 ? 'Begin' : 'Next')) + '</button>' +
        '</div>' +
      '</div>';
    ov.style.display = 'flex';
    var firstBtn = ov.querySelector && ov.querySelector('.iq-tour-next');
    if (firstBtn && firstBtn.focus) firstBtn.focus();
  }
  function finishTour() {
    if (!active) return;
    active = false;
    if (typeof S !== 'undefined' && S) {
      if (!S.tour) S.tour = {};
      S.tour.complete = true;
      if (typeof saveState === 'function') saveState();
    }
    if (typeof document !== 'undefined') {
      var ov = document.getElementById('iqTourOverlay');
      if (ov) { ov.style.display = 'none'; ov.innerHTML = ''; }
      document.removeEventListener('keydown', onKey);
      if (returnFocus && returnFocus.focus) returnFocus.focus();
    }
    returnFocus = null;
  }
  function trapFocus(e) {
    var ov = document.getElementById('iqTourOverlay');
    if (!ov || !ov.querySelectorAll) return;
    var btns = ov.querySelectorAll('button');
    if (!btns.length) return;
    var first = btns[0], last = btns[btns.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function onKey(e) {
    if (!active) return;
    if (e.key === 'Escape') { e.preventDefault(); finishTour(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); nextTourStep(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prevTourStep(); }
    else if (e.key === 'Tab') { trapFocus(e); }
  }
  function startGuidedTour(opts) {
    var replay = !!(opts && opts.replay);
    if (!replay && typeof S !== 'undefined' && S && S.tour && S.tour.complete) return;
    if (typeof document === 'undefined') return;
    if (typeof S !== 'undefined' && S && !S.tour) S.tour = { complete: false };
    active = true;
    index = 0;
    returnFocus = document.activeElement || null;
    document.addEventListener('keydown', onKey);
    renderTourStep();
  }
  function nextTourStep() {
    if (!active) return;
    if (index >= STEPS.length - 1) { finishTour(); return; }
    index++;
    renderTourStep();
  }
  function prevTourStep() {
    if (!active || index === 0) return;
    index--;
    renderTourStep();
  }

  window.startGuidedTour = startGuidedTour;
  window.nextTourStep = nextTourStep;
  window.prevTourStep = prevTourStep;
  window.skipTour = finishTour;
  window.finishTour = finishTour;
  window.isTourActive = function () { return active; };
  window.__iqTourSteps = STEPS;
  window.__iqTourResolve = resolveTarget;
})();
