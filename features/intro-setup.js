/* features/intro-setup.js — First-Open Welcome & Unified Quick Setup flow */
(function () {
  function _markOnboardingDone() {
    try {
      if (typeof S !== 'undefined' && S) {
        if (!S.onboarding || typeof S.onboarding !== 'object') S.onboarding = {};
        S.onboarding.complete = true;
        if (typeof saveState === 'function') saveState();
      }
    } catch (e) {}
  }

  function iqBeginFromWelcome() {
    iqOpenIntroSetup();
  }

  function iqOpenIntroSetup() {
    var overlay = document.getElementById('introOverlay');
    if (overlay) {
      overlay.style.display = 'flex';
      overlay.style.opacity = '1';
      overlay.style.pointerEvents = 'auto';
      overlay.classList.add('visible');
    }
    try {
      if (document.documentElement && document.documentElement.classList) {
        document.documentElement.classList.add('iq-overlay-open');
        document.documentElement.classList.remove('iq-boot-welcome');
      }
    } catch (e) {}
    var mainView = document.getElementById('introMainView');
    var setupView = document.getElementById('introSetupView');
    if (mainView && setupView) {
      if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
        try { history.pushState({ introSetup: true }, ''); } catch (e) {}
      }
      mainView.setAttribute('hidden', '');
      setupView.removeAttribute('hidden');
      return;
    }
    if (typeof window.startJourney === 'function') window.startJourney();
  }

  function iqBackToIntroMain() {
    var mainView = document.getElementById('introMainView');
    var setupView = document.getElementById('introSetupView');
    if (mainView && setupView) {
      setupView.setAttribute('hidden', '');
      mainView.removeAttribute('hidden');
    }
  }

  function iqSelectIntroChoice(btn) {
    if (!btn) return;
    var group = btn.getAttribute('data-group');
    if (!group) return;
    document.querySelectorAll('#introSetupView [data-group="' + group + '"]').forEach(function (other) {
      var active = other === btn;
      other.setAttribute('aria-pressed', active ? 'true' : 'false');
      other.classList.toggle('active', active);
      var chk = other.querySelector('.intro-choice-check');
      if (chk) chk.innerHTML = active ? '&#10003;' : '&#9675;';
    });
  }

  function iqFinishIntroSetup() {
    var activeScript = document.querySelector('#introSetupView [data-group="script"][aria-pressed="true"]');
    var citySelect = document.getElementById('introCitySelect');
    var activeCalc = document.querySelector('#introSetupView [data-group="calc"][aria-pressed="true"]');

    if (activeScript && typeof window.iqSetQuranScript === 'function') {
      window.iqSetQuranScript(activeScript.getAttribute('data-value') || 'uthmani');
    }
    if (citySelect && citySelect.value !== '' && typeof window.applyPrayerCityPreset === 'function') {
      window.applyPrayerCityPreset(citySelect.value);
    }
    if (activeCalc && typeof window.updatePrayerSettings === 'function') {
      var m = parseInt(activeCalc.getAttribute('data-value'), 10);
      if (!isNaN(m)) window.updatePrayerSettings({ method: m });
    }
    _markOnboardingDone();
    if (typeof window.startJourney === 'function') window.startJourney();
    setTimeout(function () {
      if (typeof window.maybeStartGuidedTour === 'function') window.maybeStartGuidedTour();
    }, 480);
  }

  function iqSkipIntroSetup() {
    _markOnboardingDone();
    if (typeof window.startJourney === 'function') window.startJourney();
    setTimeout(function () {
      if (typeof window.maybeStartGuidedTour === 'function') window.maybeStartGuidedTour();
    }, 480);
  }

  function iqRestoreFromIntro() {
    try { if (typeof S !== 'undefined' && S) S.introSeen = true; } catch (e) {}
    try { localStorage.setItem('iq_intro_seen', '1'); } catch (e) {}
    try { if (typeof saveState === 'function') saveState(); } catch (e) {}
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      try { history.pushState({ authModal: 'login' }, ''); } catch (e) {}
    }
    var overlay = document.getElementById('introOverlay');
    if (window.Auth && typeof window.Auth.show === 'function') {
      window.Auth.show('login');
      if (overlay) {
        overlay.classList.remove('visible');
        overlay.style.display = 'none';
        overlay.style.opacity = '0';
        overlay.style.pointerEvents = 'none';
      }
    } else if (typeof window.startJourney === 'function') {
      window.startJourney();
    }
  }

  function iqBackFromAuthToWelcome() {
    if (window.Auth && typeof window.Auth.close === 'function') {
      try { window.Auth.close(); } catch (e) {}
    }
    if (typeof window.iqShowWelcomeOverlay === 'function') {
      window.iqShowWelcomeOverlay();
    } else {
      var mainView = document.getElementById('introMainView');
      var setupView = document.getElementById('introSetupView');
      if (setupView) setupView.setAttribute('hidden', '');
      if (mainView) mainView.removeAttribute('hidden');
      var overlay = document.getElementById('introOverlay');
      if (overlay) {
        overlay.style.display = 'flex';
        overlay.style.opacity = '1';
        overlay.style.pointerEvents = 'auto';
        overlay.classList.add('visible');
      }
    }
  }

  window.iqBeginFromWelcome = iqBeginFromWelcome;
  window.iqOpenIntroSetup = iqOpenIntroSetup;
  window.iqBackToIntroMain = iqBackToIntroMain;
  window.iqSelectIntroChoice = iqSelectIntroChoice;
  window.iqFinishIntroSetup = iqFinishIntroSetup;
  window.iqSkipIntroSetup = iqSkipIntroSetup;
  window.iqRestoreFromIntro = iqRestoreFromIntro;
  window.iqBackFromAuthToWelcome = iqBackFromAuthToWelcome;
})();
