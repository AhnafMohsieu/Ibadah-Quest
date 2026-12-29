/* core/info-modals.js — Prayer/deed detail sheets & Qada recitation Surah preview modal */
(function() {
  'use strict';

  function createInfoModals(deps) {
    var d = deps || {};
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);
    var doc = d.document !== undefined ? d.document : (typeof document !== 'undefined' ? document : null);

    function _getState() {
      if (typeof d.getState === 'function') return d.getState();
      if (typeof S !== 'undefined' && S) return S;
      return win ? win.S : null;
    }

    function _esc(v) {
      var fn = d.escapeHTML || (win && win.escapeHTML) || (typeof escapeHTML === 'function' ? escapeHTML : null);
      return typeof fn === 'function' ? fn(v) : String(v == null ? '' : v);
    }

    function _tr(s) {
      var fn = d.t || (win && win.t);
      return typeof fn === 'function' ? fn(s) : s;
    }

    function _fmtN(v) {
      var fn = d.iqFormatNum || (win && win.iqFormatNum);
      return typeof fn === 'function' ? fn(v) : String(v);
    }

    function _icon(key) {
      var fn = d.iqIcon || (win && win.iqIcon) || (typeof iqIcon === 'function' ? iqIcon : null);
      return typeof fn === 'function' ? fn(key) : '';
    }

    function _today() {
      var fn = d.today || (typeof today === 'function' ? today : (win && win.getTodayKey));
      if (typeof fn === 'function') return fn();
      var now = new Date();
      return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }

    function _isFri() {
      var fn = d.isFri || (typeof isFri === 'function' ? isFri : null);
      return typeof fn === 'function' ? fn() : false;
    }

    function _tlog() {
      var fn = d.tlog || (typeof tlog === 'function' ? tlog : null);
      return typeof fn === 'function' ? fn() : {};
    }

    function _toast(icon, msg, conf, ms) {
      var fn = d.toast || (win && win.toast);
      if (typeof fn === 'function') fn(icon, msg, conf, ms);
    }

    function openCardInfoModal(kind, id) {
      var f = _isFri();
      var item = null;
      var subtitle = '';
      var xp = 0;
      var bodyText = '';
      var prayers = d.PRAYERS !== undefined ? d.PRAYERS : (typeof PRAYERS !== 'undefined' ? PRAYERS : null);
      var voluntary = d.VOLUNTARY !== undefined ? d.VOLUNTARY : (typeof VOLUNTARY !== 'undefined' ? VOLUNTARY : null);
      var deeds = d.DEEDS !== undefined ? d.DEEDS : (typeof DEEDS !== 'undefined' ? DEEDS : null);
      var details = d.DETAILS !== undefined ? d.DETAILS : (typeof DETAILS !== 'undefined' ? DETAILS : null);
      var tips = d.TIPS !== undefined ? d.TIPS : (typeof TIPS !== 'undefined' ? TIPS : null);
      var prayerSegments = d.PRAYER_SEGMENTS !== undefined ? d.PRAYER_SEGMENTS : (typeof PRAYER_SEGMENTS !== 'undefined' ? PRAYER_SEGMENTS : null);

      if (kind === 'detail') {
        var pr = prayers ? prayers.find(function(x) { return x.id === id; }) : null;
        var vp = (!pr && voluntary) ? voluntary.find(function(x) { return x.id === id; }) : null;
        item = pr || vp;
        if (pr) {
          var nm = (f && pr.id === 'dhuhr' && pr.fri) ? pr.fri.name : pr.name;
          item = { id: pr.id, name: nm };
          subtitle = pr.time || 'Daily Prayer';
          var getPrayerXp = d.getDailyPrayerXp || (typeof getDailyPrayerXp === 'function' ? getDailyPrayerXp : null);
          xp = getPrayerXp ? getPrayerXp(pr.id, f) : ((f && pr.fri) ? pr.fri.xp : pr.xp);
        } else if (vp) {
          subtitle = vp.cat || 'Voluntary Prayer';
          var getVolXp = d.getDailyVolXp || (typeof getDailyVolXp === 'function' ? getDailyVolXp : null);
          xp = getVolXp ? getVolXp(vp.id) : vp.xp;
        }
        bodyText = (details && details[id]) ? details[id] : 'Voluntary prayer performed sincerely for Allah.';
      } else {
        var de = deeds ? deeds.find(function(x) { return x.id === id; }) : null;
        item = de;
        if (de) {
          subtitle = de.cat || 'Good Deed';
          xp = de.xp;
        }
        bodyText = (tips && tips[id]) ? tips[id] : 'Every sincere good deed brings barakah and nearness to Allah.';
      }

      var st = _getState();
      if (st && st.ab && st.ab.exp >= _today() && xp > 0) xp *= 2;
      if (!doc || !doc.body) {
        _toast(_icon('info'), bodyText, false, 4000);
        return;
      }

      var existing = doc.getElementById('iqCardInfoOverlay');
      if (existing) existing.remove();

      var title = item ? item.name : (kind === 'detail' ? 'Prayer Details' : 'Deed Tip');
      var ico = _icon((item && item.icon) || id || 'info');

      var breakdownHtml = '';
      if (kind === 'detail' && prayerSegments && prayerSegments[id]) {
        var l = _tlog();
        var segs = prayerSegments[id];
        var segLabels = {
          fard: _tr('Fard (Major)'),
          sunnah: _tr('Sunnah'),
          witr: _tr('Witr (Wajib)'),
          nafl: _tr('Nafl (Extra)')
        };
        var segHints = {
          fajr: { fard: '2 Rakat', sunnah: '2 Before' },
          dhuhr: { fard: f ? '2 Khutbah+Fard' : '4 Rakat', sunnah: f ? '4 Before & After' : '4 Before · 2 After', nafl: '2 Extra' },
          asr: { fard: '4 Rakat', sunnah: '4 Before (Ghayr Muakkadah)' },
          maghrib: { fard: '3 Rakat', sunnah: '2 After', nafl: '2 Extra' },
          isha: { fard: '4 Rakat', sunnah: '2 After', witr: '3 Rakat', nafl: '2 Extra' }
        };
        var mul = (st && st.ab && st.ab.exp >= _today()) ? 2 : 1;
        var totalSegXp = 0;
        var earnedSegXp = 0;
        var allSegsDone = true;
        var getSegXp = d.getDailyPrayerSegmentXp || (typeof getDailyPrayerSegmentXp === 'function' ? getDailyPrayerSegmentXp : null);
        var rows = segs.map(function(seg) {
          var segXp = (getSegXp ? getSegXp(id, seg, f) : (seg === 'fard' ? xp : 10)) * mul;
          totalSegXp += segXp;
          var isDone = seg === 'fard' ? !!(l.p && l.p[id]) : !!(l.pSeg && l.pSeg[id] && l.pSeg[id][seg]);
          if (isDone) earnedSegXp += segXp;
          else allSegsDone = false;
          var hint = (segHints[id] && segHints[id][seg]) ? segHints[id][seg] : '';
          return '<button type="button" class="iq-info-seg-row iq-info-seg-btn' + (isDone ? ' done' : '') + '" data-seg-prayer="' + _esc(id) + '" data-seg-name="' + _esc(seg) + '" aria-pressed="' + (isDone ? 'true' : 'false') + '">' +
            '<span class="iq-info-seg-check" aria-hidden="true">' + (isDone ? '&#10003;' : '') + '</span>' +
            '<span class="iq-info-seg-label">' +
              '<strong>' + _esc(segLabels[seg] || seg) + '</strong>' +
              (hint ? '<small>' + _esc(_tr(hint)) + '</small>' : '') +
            '</span>' +
            '<span class="iq-info-seg-xp iq-tabular">+' + _esc(_fmtN(segXp)) + ' XP</span>' +
          '</button>';
        }).join('');
        var markAllBtn = !allSegsDone
          ? '<button type="button" class="iq-info-mark-all" data-seg-mark-all="' + _esc(id) + '">' + _esc(_tr('Claim All Remaining')) + ' (+' + _esc(_fmtN(Math.max(0, totalSegXp - earnedSegXp))) + ' XP)</button>'
          : '<div class="iq-info-all-done">&#10003; ' + _esc(_tr('All parts completed today!')) + '</div>';
        breakdownHtml = '<div class="iq-info-breakdown">' +
          '<div class="iq-info-bd-head"><span>' + _esc(_tr('Tap to Log Prayer Parts')) + '</span><span class="iq-tabular">' + _esc(_fmtN(earnedSegXp)) + ' / +' + _esc(_fmtN(totalSegXp)) + ' XP</span></div>' +
          rows +
          markAllBtn +
          '<div class="iq-info-honesty">' + _esc(_tr('If you have not completed all required parts of this prayer (Fard, Sunnah, and Witr where required), please do not claim the reward. Allah is always watching, and honesty is at the heart of ibadah.')) + '</div>' +
        '</div>';
      }

      var overlay = doc.createElement('div');
      overlay.id = 'iqCardInfoOverlay';
      overlay.className = 'iq-info-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', title);
      overlay.innerHTML =
        '<div class="iq-info-modal">' +
          '<button type="button" class="iq-info-close" aria-label="Close">&times;</button>' +
          '<div class="iq-info-head">' +
            '<div class="iq-info-ico">' + ico + '</div>' +
            '<div class="iq-info-titles">' +
              '<div class="iq-info-title">' + _esc(_tr(title)) + '</div>' +
              '<div class="iq-info-meta">' +
                (subtitle ? '<span>' + _esc(_tr(subtitle)) + '</span>' : '') +
                (xp > 0 ? '<span class="iq-info-xp iq-tabular">+' + _esc(_fmtN(xp)) + ' XP</span>' : '') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="iq-info-body">' + _esc(bodyText) + '</div>' +
          breakdownHtml +
          '<button type="button" class="iq-info-ok">' + _esc(_tr('Close details')) + '</button>' +
        '</div>';

      function closeInfo() {
        overlay.remove();
        doc.removeEventListener('keydown', onKey);
      }
      function onKey(ev) {
        if (ev.key === 'Escape') closeInfo();
      }
      overlay.addEventListener('click', function(ev) {
        var toggleSeg = d.togglePrayerSegment || (win && win.togglePrayerSegment);
        var segBtn = ev.target && ev.target.closest ? ev.target.closest('[data-seg-prayer][data-seg-name]') : null;
        if (segBtn) {
          var pid = segBtn.getAttribute('data-seg-prayer');
          var seg = segBtn.getAttribute('data-seg-name');
          if (typeof toggleSeg === 'function') {
            toggleSeg(pid, seg);
            closeInfo();
            openCardInfoModal(kind, id);
          }
          return;
        }
        var allBtn = ev.target && ev.target.closest ? ev.target.closest('[data-seg-mark-all]') : null;
        if (allBtn) {
          var pid2 = allBtn.getAttribute('data-seg-mark-all');
          var segs2 = (prayerSegments && prayerSegments[pid2]) || [];
          var curLog = _tlog();
          segs2.forEach(function(seg2) {
            var done = seg2 === 'fard' ? !!(curLog.p && curLog.p[pid2]) : !!(curLog.pSeg && curLog.pSeg[pid2] && curLog.pSeg[pid2][seg2]);
            if (!done && typeof toggleSeg === 'function') {
              toggleSeg(pid2, seg2);
            }
          });
          closeInfo();
          openCardInfoModal(kind, id);
          return;
        }
        if (ev.target === overlay || (ev.target && ev.target.closest && (ev.target.closest('.iq-info-close') || ev.target.closest('.iq-info-ok')))) {
          closeInfo();
        }
      });
      doc.addEventListener('keydown', onKey);
      doc.body.appendChild(overlay);
    }

    function renderQadaVerseHtml(pool, surahNum, ayahFilter) {
      var verses = (pool || []).filter(function(v) {
        if (!v || !v.source) return false;
        var m = String(v.source).match(/(\d+):(\d+)/);
        if (!m || parseInt(m[1], 10) !== surahNum) return false;
        if (ayahFilter && parseInt(m[2], 10) !== ayahFilter) return false;
        return true;
      });
      if (!verses.length) return '';
      return verses.map(function(v) {
        var m = String(v.source).match(/(\d+):(\d+)/);
        var aNum = m ? m[2] : '';
        return '<div class="iq-qada-verse-item">' +
          '<div class="iq-qada-verse-ar" dir="rtl">' + _esc(v.arabic || '') + (aNum ? ' <span class="iq-qada-verse-num">(' + _esc(aNum) + ')</span>' : '') + '</div>' +
          (v.roman ? '<div class="iq-qada-verse-roman">' + _esc(v.roman) + '</div>' : '') +
          (v.english ? '<div class="iq-qada-verse-en">' + _esc(v.english) + '</div>' : '') +
        '</div>';
      }).join('');
    }

    function previewQadaSurah(surahNum, ayahFilter, btnEl) {
      if (!doc) return;
      var box = doc.getElementById('iqQadaSurahPreview');
      if (!box) return;
      var modal = doc.getElementById('iqCardInfoOverlay');
      if (modal) {
        modal.querySelectorAll('.iq-qada-surah-btn').forEach(function(b) { b.classList.remove('is-active'); });
      }
      if (btnEl && btnEl.classList) btnEl.classList.add('is-active');

      var titles = {
        112: 'Surah Al-Ikhlas (112)',
        113: 'Surah Al-Falaq (113)',
        114: 'Surah An-Nas (114)',
        2: 'Ayat al-Kursi (Al-Baqarah 2:255)'
      };
      var showVerses = function() {
        var pool = Array.isArray(d.QURAN_POOL)
          ? d.QURAN_POOL
          : ((typeof QURAN_POOL !== 'undefined' && Array.isArray(QURAN_POOL)) ? QURAN_POOL : (win && Array.isArray(win.QURAN_POOL) ? win.QURAN_POOL : []));
        var html = renderQadaVerseHtml(pool, surahNum, ayahFilter);
        box.innerHTML = '<div class="iq-qada-surah-head">' + _esc(_tr(titles[surahNum] || ('Surah ' + surahNum))) + '</div>' +
          (html || '<div class="iq-qada-surah-empty">' + _esc(_tr('Could not load verses right now.')) + '</div>');
        box.style.display = 'block';
      };
      var ensureQuran = d.ensureQuranLoaded || (win && win.ensureQuranLoaded);
      if (d.QURAN_POOL === undefined && typeof QURAN_POOL === 'undefined' && typeof ensureQuran === 'function') {
        box.innerHTML = '<div class="iq-qada-surah-empty">' + _esc(_tr('Loading Surah…')) + '</div>';
        box.style.display = 'block';
        ensureQuran().then(showVerses).catch(showVerses);
      } else {
        showVerses();
      }
    }

    function openQadaTaskInfo(taskKey) {
      if (!doc || !doc.body) return;
      var existing = doc.getElementById('iqCardInfoOverlay');
      if (existing) existing.remove();
      var ico = _icon('book-open');

      var title = 'Qada Recitation';
      var sub = '';
      var bodyHtml = '';

      if (taskKey === 'qul') {
        title = _tr('3 Qul (Al-Mu\'awwidhat)');
        sub = _tr('Tap a Surah name below to read it.');
        bodyHtml = '<p class="iq-info-desc">' + _esc(_tr('Recite all three short Surahs below (Al-Ikhlas, Al-Falaq, and An-Nas) to complete 1 set of 3 Qul.')) + '</p>' +
          '<div class="iq-qada-surah-list">' +
            '<button type="button" class="iq-qada-surah-btn" onclick="window._previewQadaSurah && window._previewQadaSurah(112, null, this)"><strong>1. Surah Al-Ikhlas</strong><span>112 · 4 verses</span></button>' +
            '<button type="button" class="iq-qada-surah-btn" onclick="window._previewQadaSurah && window._previewQadaSurah(113, null, this)"><strong>2. Surah Al-Falaq</strong><span>113 · 5 verses</span></button>' +
            '<button type="button" class="iq-qada-surah-btn" onclick="window._previewQadaSurah && window._previewQadaSurah(114, null, this)"><strong>3. Surah An-Nas</strong><span>114 · 6 verses</span></button>' +
          '</div>' +
          '<div id="iqQadaSurahPreview" class="iq-qada-surah-preview" style="display:none;"></div>';
      } else if (taskKey === 'istighfar') {
        title = _tr('100× Istighfar');
        sub = _tr('Seeking forgiveness');
        bodyHtml = '<p class="iq-info-desc">' + _esc(_tr('Recite Istighfar 100 times with sincerity and regret for delaying your prayer:')) + '</p>' +
          '<div class="iq-qada-surah-preview">' +
            '<div class="iq-qada-verse-ar" dir="rtl">أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ</div>' +
            '<div class="iq-qada-verse-roman">Astaghfirullah al-Azim (or Astaghfirullah)</div>' +
            '<div class="iq-qada-verse-en">' + _esc(_tr('I seek forgiveness from Allah, the Almighty.')) + '</div>' +
          '</div>';
      } else {
        title = _tr('10× Ayatul Kursi');
        sub = _tr('Surah Al-Baqarah 2:255');
        bodyHtml = '<p class="iq-info-desc">' + _esc(_tr('Recite Ayat al-Kursi (Surah Al-Baqarah 2:255) 10 times. Tap below to read the verse:')) + '</p>' +
          '<div class="iq-qada-surah-list">' +
            '<button type="button" class="iq-qada-surah-btn" onclick="window._previewQadaSurah && window._previewQadaSurah(2, 255, this)"><strong>Ayat al-Kursi</strong><span>Al-Baqarah 2:255</span></button>' +
          '</div>' +
          '<div id="iqQadaSurahPreview" class="iq-qada-surah-preview" style="display:none;"></div>';
      }

      var overlay = doc.createElement('div');
      overlay.id = 'iqCardInfoOverlay';
      overlay.className = 'iq-info-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', title);
      overlay.innerHTML =
        '<div class="iq-info-modal">' +
          '<button type="button" class="iq-info-close" aria-label="Close">&times;</button>' +
          '<div class="iq-info-head">' +
            '<div class="iq-info-ico">' + ico + '</div>' +
            '<div class="iq-info-titles">' +
              '<h3 class="iq-info-title">' + _esc(title) + '</h3>' +
              '<div class="iq-info-sub">' + _esc(sub) + '</div>' +
            '</div>' +
          '</div>' +
          bodyHtml +
          '<button type="button" class="iq-info-ok">' + _esc(_tr('Close guide')) + '</button>' +
        '</div>';

      function closeInfo() {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        doc.removeEventListener('keydown', onKey);
      }
      function onKey(ev) {
        if (ev.key === 'Escape') closeInfo();
      }
      overlay.addEventListener('click', function(ev) {
        if (ev.target === overlay || (ev.target && ev.target.closest && (ev.target.closest('.iq-info-close') || ev.target.closest('.iq-info-ok')))) {
          closeInfo();
        }
      });
      doc.addEventListener('keydown', onKey);
      doc.body.appendChild(overlay);
    }

    return {
      openCardInfoModal: openCardInfoModal,
      renderQadaVerseHtml: renderQadaVerseHtml,
      previewQadaSurah: previewQadaSurah,
      openQadaTaskInfo: openQadaTaskInfo
    };
  }

  if (typeof window !== 'undefined') {
    var defaultInfo = createInfoModals();
    defaultInfo.create = createInfoModals;
    window.createInfoModals = createInfoModals;
    window.InfoModals = defaultInfo;
    window._openCardInfoModal = defaultInfo.openCardInfoModal;
    window._renderQadaVerseHtml = defaultInfo.renderQadaVerseHtml;
    window._previewQadaSurah = defaultInfo.previewQadaSurah;
    window.openQadaTaskInfo = defaultInfo.openQadaTaskInfo;
  }
})();
