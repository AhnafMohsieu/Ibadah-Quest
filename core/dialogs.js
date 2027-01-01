/* core/dialogs.js — Dialogs, toasts, focus trapping, modal queue & utility modals */
(function() {
  'use strict';

  function createDialogs(deps) {
    var d = deps || {};
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);
    var doc = d.document !== undefined ? d.document : (typeof document !== 'undefined' ? document : null);
    var nav = d.navigator !== undefined ? d.navigator : (typeof navigator !== 'undefined' ? navigator : null);
    var setTimer = d.setTimeout || (typeof setTimeout === 'function' ? setTimeout : function() { return null; });
    var clearTimer = d.clearTimeout || (typeof clearTimeout === 'function' ? clearTimeout : function() {});

    function _getLs() {
      if (d.localStorage !== undefined) return d.localStorage;
      try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
    }

    function _esc(s) {
      var fn = d.escapeHTML || (win && win.escapeHTML) || (typeof escapeHTML === 'function' ? escapeHTML : null);
      return fn ? fn(s) : String(s == null ? '' : s);
    }

    function _t(s) {
      var fn = d.t || (win && win.t);
      return typeof fn === 'function' ? fn(s) : s;
    }

    function _icon(key) {
      var fn = d.iqIcon || (win && win.iqIcon) || (typeof iqIcon === 'function' ? iqIcon : null);
      return typeof fn === 'function' ? fn(key) : '';
    }

    function _playSound(kind) {
      var fn = d.playSound || (win && win.playSound) || (typeof playSound === 'function' ? playSound : null);
      if (typeof fn === 'function') {
        try { fn(kind); } catch (e) {}
      }
    }

    function isRealBrowser() {
      if (typeof d.isRealBrowser === 'function') return !!d.isRealBrowser();
      return !!(nav && /Mozilla|Chrome|Safari|WebKit/i.test(nav.userAgent || ''));
    }

    function trapFocus(modal, e) {
      if (!modal || !doc) return;
      var focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (e.shiftKey && doc.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && doc.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    function openToastModal(html, overlayId) {
      if (!doc) return null;
      var ov = doc.getElementById(overlayId || 'toastOverlay');
      if (!ov) return null;
      if (ov._t) { clearTimer(ov._t); ov._t = null; }
      if (win) win._modalTriggerEl = doc.activeElement;
      if (ov.classList) {
        ov.classList.remove('iq-toast-passive');
        ov.classList.add('iq-modal-open');
      }
      ov.innerHTML = html;
      ov.style.display = 'flex';
      if (ov.classList) ov.classList.add('show');
      ov.style.pointerEvents = 'auto';
      ov.onclick = null;
      if (win && win.IQMotion && ov.firstElementChild) {
        win.IQMotion.animateSheet(ov.firstElementChild);
      }
      return ov;
    }

    function closeToastOverlay() {
      if (!doc) return;
      var toastOverlay = doc.getElementById('toastOverlay');
      if (!toastOverlay) return;
      if (toastOverlay._t) { clearTimer(toastOverlay._t); toastOverlay._t = null; }
      if (toastOverlay.classList) {
        toastOverlay.classList.remove('show');
        toastOverlay.classList.remove('iq-modal-open');
        toastOverlay.classList.remove('iq-toast-passive');
      }
      toastOverlay.style.display = 'none';
      toastOverlay.innerHTML = '';
      toastOverlay.style.pointerEvents = 'none';
      toastOverlay.onclick = null;
      if (win && win._modalTriggerEl && win._modalTriggerEl.focus) {
        win._modalTriggerEl.focus();
        win._modalTriggerEl = null;
      }
      if (win && typeof win._iqModalDone === 'function') { var cb = win._iqModalDone; win._iqModalDone = null; setTimer(cb, 300); }
    }

    function runModalQueue(steps, watchdogMs) {
      var queue = Array.isArray(steps) ? steps.slice() : [];
      var timeoutMs = typeof watchdogMs === 'number' ? watchdogMs : 10000;
      var queueTimer = null;
      function runNextModal() {
        if (queue.length === 0) return;
        var fn = queue.shift();
        try { fn(runNextModal); } catch (e) { console.error('modal queue step failed:', e); runNextModal(); }
        clearTimer(queueTimer);
        // Watchdog: force-advance only if THIS step's callback is still armed.
        // If the modal already closed, closeToastOverlay consumed _iqModalDone
        // and its 300ms delayed callback owns the advance — consuming first
        // nulls it, so whichever path wins, the queue advances exactly once.
        var watched = win ? win._iqModalDone : null;
        queueTimer = setTimer(function() {
          if (typeof watched === 'function' && win && win._iqModalDone === watched) {
            win._iqModalDone = null;
            runNextModal();
          }
        }, timeoutMs);
      }
      runNextModal();
    }

    function initModalKeyboardHandlers() {
      if (!doc) return;
      var muhasabahModal = doc.getElementById('muhasabahModal');
      if (muhasabahModal) {
        muhasabahModal.addEventListener('keydown', function(e) {
          if (e.key === 'Escape') {
            if (win && typeof win.dismissMuhasabah === 'function') win.dismissMuhasabah();
          } else if (e.key === 'Tab') {
            trapFocus(muhasabahModal, e);
          }
        });
      }

      var toastOverlay = doc.getElementById('toastOverlay');
      if (toastOverlay) {
        toastOverlay.addEventListener('keydown', function(e) {
          if (e.key === 'Escape') {
            closeToastOverlay();
          } else if (e.key === 'Tab') {
            trapFocus(toastOverlay, e);
          }
        });
      }
    }

    function toast(icon, msg, conf, ms) {
      if (conf === undefined) conf = false;
      if (ms === undefined) ms = 2600;
      if (!doc) return;
      var ov = doc.getElementById('toastOverlay');
      if (!ov) return;
      var hasModal = !!(ov.classList && typeof ov.classList.contains === 'function' && ov.classList.contains('iq-modal-open') && ov.classList.contains('show'));
      if (hasModal) {
        _playSound(conf ? 'chime' : 'pop');
        return;
      }
      var isAchToast = typeof icon === 'string' && icon.indexOf('iq-badge') !== -1;
      if (win) win._modalTriggerEl = doc.activeElement;
      if (ov.classList) {
        ov.classList.remove('iq-modal-open');
        if (isAchToast) ov.classList.remove('iq-toast-passive');
        else ov.classList.add('iq-toast-passive');
      }
      var safeMsg = _esc(msg == null ? '' : msg)
        .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
        .replace(/&lt;bdi dir=(?:&quot;|&#39;)ltr(?:&quot;|&#39;)&gt;/gi, '<bdi dir="ltr">')
        .replace(/&lt;\/bdi&gt;/gi, '</bdi>');
      ov.innerHTML = isAchToast
        ? '<div class="toast-box toast-box--achievement" role="status" aria-live="polite"><div class="toast-badge-slot">' + icon + '</div><div class="toast-ach-body">' + safeMsg + '</div></div>'
        : '<div class="toast-box" role="status" aria-live="polite"><span class="toast-ico" aria-hidden="true">' + icon + '</span><h3><bdi>' + safeMsg + '</bdi></h3></div>';
      ov.style.display = 'flex';
      if (ov.classList) ov.classList.add('show');
      _playSound(conf ? 'chime' : 'pop');
      ov.style.pointerEvents = isAchToast ? 'auto' : 'none';
      if (ov._t) clearTimer(ov._t);
      var hidePassive = function() {
        if (ov.classList && typeof ov.classList.contains === 'function' && ov.classList.contains('iq-modal-open')) return;
        if (ov.classList) ov.classList.remove('show');
        setTimer(function() {
          var stillModal = !!(ov.classList && typeof ov.classList.contains === 'function' && ov.classList.contains('iq-modal-open'));
          var isShown = !!(ov.classList && typeof ov.classList.contains === 'function' && ov.classList.contains('show'));
          if (!stillModal && !isShown) {
            ov.style.display = 'none';
            ov.innerHTML = '';
            ov.style.pointerEvents = 'none';
            if (ov.classList) ov.classList.remove('iq-toast-passive');
          }
        }, 260);
      };
      if (ms > 0) ov._t = setTimer(hidePassive, ms);
      ov.onclick = function() {
        if (isAchToast || (ov.classList && typeof ov.classList.contains === 'function' && ov.classList.contains('iq-toast-passive'))) hidePassive();
      };
    }

    function iqAlertDialog(title, msg, iconHtml) {
      var alertFn = d.alert || (typeof alert === 'function' ? alert : null);
      if (!isRealBrowser() || (alertFn && (!doc || !doc.getElementById('toastOverlay')))) {
        if (alertFn) alertFn(String(title || '') + (msg ? '\n' + msg : ''));
        return;
      }
      openToastModal(
        '<div class="toast-box iq-modal-card" role="alertdialog" aria-modal="true" style="max-width:420px;width:92%;text-align:center;">' +
          (iconHtml ? '<div style="margin-bottom:8px;">' + iconHtml + '</div>' : '') +
          '<h3 style="margin-bottom:6px;">' + _esc(title) + '</h3>' +
          '<p style="color:var(--text2);font-size:var(--fs-sm);line-height:1.5;margin-bottom:14px;">' + _esc(msg || '') + '</p>' +
          '<button type="button" class="iq-pill-btn" onclick="window.closeToastOverlay && window.closeToastOverlay()">' + _esc(_t('Close')) + '</button>' +
        '</div>'
      );
    }

    function iqConfirmDialog(title, msg, confirmLabel, onConfirm, isDanger) {
      var confirmFn = d.confirm || (typeof confirm === 'function' ? confirm : null);
      if (!isRealBrowser() || !doc || !doc.getElementById('toastOverlay')) {
        if (confirmFn && confirmFn(msg || title)) {
          if (typeof onConfirm === 'function') onConfirm();
        }
        return;
      }
      if (win) win._iqPendingConfirm = typeof onConfirm === 'function' ? onConfirm : null;
      openToastModal(
        '<div class="toast-box iq-modal-card" role="alertdialog" aria-modal="true" style="max-width:420px;width:92%;text-align:start;">' +
          '<h3 style="margin-bottom:6px;color:' + (isDanger ? 'var(--red)' : 'var(--text)') + ';">' + _esc(title) + '</h3>' +
          '<p style="color:var(--text2);font-size:var(--fs-sm);line-height:1.55;margin-bottom:16px;">' + _esc(msg || '') + '</p>' +
          '<div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">' +
            '<button type="button" class="iq-btn-secondary" onclick="window._iqPendingConfirm=null;window.closeToastOverlay();">' + _esc(_t('Cancel')) + '</button>' +
            '<button type="button" class="' + (isDanger ? 'danger-btn' : 'iq-pill-btn') + '" style="margin:0;width:auto;" onclick="var fn=window._iqPendingConfirm;window._iqPendingConfirm=null;window.closeToastOverlay();if(fn)fn();">' + _esc(confirmLabel || _t('Confirm')) + '</button>' +
          '</div>' +
        '</div>'
      );
    }

    function iqPromptDialog(title, msg, placeholder, onSubmit) {
      var promptFn = d.prompt || (typeof prompt === 'function' ? prompt : null);
      if (!isRealBrowser() || !doc || !doc.getElementById('toastOverlay')) {
        var ans = promptFn ? promptFn(msg || title) : null;
        if (typeof onSubmit === 'function') onSubmit(ans);
        return;
      }
      if (win) win._iqPendingPrompt = typeof onSubmit === 'function' ? onSubmit : null;
      openToastModal(
        '<div class="toast-box iq-modal-card" role="dialog" aria-modal="true" style="max-width:420px;width:92%;text-align:start;">' +
          '<h3 style="margin-bottom:6px;">' + _esc(title) + '</h3>' +
          '<p style="color:var(--text2);font-size:var(--fs-sm);line-height:1.5;margin-bottom:10px;">' + _esc(msg || '') + '</p>' +
          '<input type="text" id="iqPromptModalInput" class="profile-input" placeholder="' + _esc(placeholder || '') + '" style="margin-bottom:14px;">' +
          '<div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">' +
            '<button type="button" class="iq-btn-secondary" onclick="window._iqPendingPrompt=null;window.closeToastOverlay();">' + _esc(_t('Cancel')) + '</button>' +
            '<button type="button" class="iq-pill-btn" onclick="var inp=document.getElementById(\'iqPromptModalInput\');var val=inp?inp.value:\'\';var fn=window._iqPendingPrompt;window._iqPendingPrompt=null;window.closeToastOverlay();if(fn)fn(val);">' + _esc(_t('Save')) + '</button>' +
          '</div>' +
        '</div>'
      );
      setTimer(function() { var inp = doc.getElementById('iqPromptModalInput'); if (inp && inp.focus) inp.focus(); }, 60);
    }

    function openContentErrorModal(refLabel) {
      var ref = refLabel ? _esc(refLabel) : '';
      openToastModal(
        '<div class="toast-box iq-modal-card" role="dialog" aria-modal="true" style="max-width:440px;width:92%;text-align:start;">' +
          '<h3 style="margin-bottom:6px;">' + _esc(_t('Report Content Error')) + '</h3>' +
          '<p style="color:var(--text2);font-size:var(--fs-sm);line-height:1.5;margin-bottom:10px;">' + _esc(_t('Help keep every Quran, Hadith, and Fiqh text accurate. Describe the reference and correction below (saved locally for review or exported in a bug report — never sent without your action).')) + '</p>' +
          '<input type="text" id="iqErrRef" class="profile-input" placeholder="' + _esc(_t('Screen / Verse / Hadith reference')) + '" value="' + ref + '" style="margin-bottom:8px;">' +
          '<textarea id="iqErrDetail" class="profile-input" rows="3" placeholder="' + _esc(_t('What seems inaccurate or misprinted?')) + '" style="margin-bottom:12px;"></textarea>' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">' +
            '<button type="button" class="iq-btn-secondary" onclick="window.closeToastOverlay();">' + _esc(_t('Cancel')) + '</button>' +
            '<button type="button" class="iq-pill-btn" onclick="window.App && window.App.submitContentErrorReport && window.App.submitContentErrorReport();">' + _esc(_t('Save Note')) + '</button>' +
          '</div>' +
        '</div>'
      );
    }

    function submitContentErrorReport() {
      if (!doc) return;
      var refEl = doc.getElementById('iqErrRef');
      var detEl = doc.getElementById('iqErrDetail');
      var ref = refEl ? refEl.value.trim() : '';
      var detail = detEl ? detEl.value.trim() : '';
      if (!detail) { toast(_icon('info'), 'Please enter a short description.', false, 2000); return; }
      try {
        var ls = _getLs();
        if (ls) {
          var list = JSON.parse(ls.getItem('iq_content_error_reports') || '[]');
          list.push({ at: new Date().toISOString(), ref: ref, detail: detail });
          ls.setItem('iq_content_error_reports', JSON.stringify(list.slice(-50)));
        }
      } catch (e) {}
      closeToastOverlay();
      toast(_icon('check'), 'Error note saved locally. JazakAllahu khayran!', false, 2600);
    }

    function openChangelogModal() {
      openToastModal(
        '<div class="toast-box iq-modal-card" role="dialog" aria-modal="true" style="max-width:460px;width:92%;text-align:start;max-height:80vh;overflow-y:auto;">' +
          '<h3 style="margin-bottom:8px;">' + _esc(_t("What's New in Ibadah Quest")) + '</h3>' +
          '<ul style="padding-inline-start:18px;font-size:var(--fs-sm);line-height:1.65;color:var(--text2);margin-bottom:14px;">' +
            '<li><strong>Noor &amp; Rhythm UI:</strong> Light, Dark, and OLED Night themes + seasonal accent overlay + WCAG 2.2 AA contrast.</li>' +
            '<li><strong>Prayer &amp; Qibla Engine:</strong> Instant astronomical calculations for global cities + Dhaka/IFB, Hanafi/Shafi Asr, High-Lat, ±1m offsets, and compass Qibla.</li>' +
            '<li><strong>Bangla, English &amp; Arabic:</strong> Full RTL support, bundled Bangla/Arabic fonts, digit style choice, and Bangla terminology toggle (Namaz/Salat).</li>' +
            '<li><strong>Quran &amp; Hifz Upgrade:</strong> Indo-Pak &amp; Uthmani scripts, complete Bangla Taisirul Quran + English Saheeh translations, Khatam planner, and Hifz Spaced Repetition.</li>' +
            '<li><strong>Ethical &amp; Forgiving Habits:</strong> Mid-day streak preservation, Grace cushion, zero-reason Rest Mode, and silence-first notifications with quiet hours.</li>' +
          '</ul>' +
          '<button type="button" class="iq-pill-btn" onclick="window.closeToastOverlay();">' + _esc(_t('Close')) + '</button>' +
        '</div>'
      );
    }

    function openGallery() {
      if (win && typeof win.switchCategory === 'function') win.switchCategory('profile_main', null);
      if (win && typeof win.activateTab === 'function') win.activateTab('gallery', null);
      if (win && typeof win.renderComponentGallery === 'function') win.renderComponentGallery();
    }

    return {
      isRealBrowser: isRealBrowser,
      trapFocus: trapFocus,
      initModalKeyboardHandlers: initModalKeyboardHandlers,
      openToastModal: openToastModal,
      closeToastOverlay: closeToastOverlay,
      runModalQueue: runModalQueue,
      toast: toast,
      iqAlertDialog: iqAlertDialog,
      iqConfirmDialog: iqConfirmDialog,
      iqPromptDialog: iqPromptDialog,
      openContentErrorModal: openContentErrorModal,
      submitContentErrorReport: submitContentErrorReport,
      openChangelogModal: openChangelogModal,
      openGallery: openGallery
    };
  }

  if (typeof window !== 'undefined') {
    window._modalTriggerEl = null;
    var defaultDialogs = createDialogs();
    defaultDialogs.create = createDialogs;
    window.createDialogs = createDialogs;
    window.Dialogs = defaultDialogs;
    window.toast = defaultDialogs.toast;
    window.iqAlertDialog = defaultDialogs.iqAlertDialog;
    window.iqConfirmDialog = defaultDialogs.iqConfirmDialog;
    window.iqPromptDialog = defaultDialogs.iqPromptDialog;
    window.openToastModal = defaultDialogs.openToastModal;
    window.trapFocus = defaultDialogs.trapFocus;
    window.initModalKeyboardHandlers = defaultDialogs.initModalKeyboardHandlers;
    window.runModalQueue = defaultDialogs.runModalQueue;
    window.openContentErrorModal = defaultDialogs.openContentErrorModal;
    window.submitContentErrorReport = defaultDialogs.submitContentErrorReport;
    window.openChangelogModal = defaultDialogs.openChangelogModal;
    window.openGallery = defaultDialogs.openGallery;
  }
})();
