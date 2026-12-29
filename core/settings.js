/* core/settings.js — Theme resolution, user preferences, Khatam goals, avatar & bookmarks */
(function() {
  'use strict';

  function createSettings(deps) {
    var d = deps || {};
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);
    var doc = d.document !== undefined ? d.document : (typeof document !== 'undefined' ? document : null);

    function _getState() {
      if (typeof d.getState === 'function') return d.getState();
      if (typeof S !== 'undefined' && S) return S;
      return win ? win.S : null;
    }

    function _getLs() {
      if (d.localStorage !== undefined) return d.localStorage;
      try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
    }

    function _save() {
      var fn = d.saveState || (win && win.saveState) || (typeof saveState === 'function' ? saveState : null);
      if (typeof fn === 'function') fn();
    }

    function _today() {
      var fn = d.today || (typeof today === 'function' ? today : (win && win.getTodayKey));
      if (typeof fn === 'function') return fn();
      var now = new Date();
      return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }

    function _tlog() {
      if (typeof d.tlog === 'function') return d.tlog();
      if (typeof tlog === 'function') return tlog();
      var st = _getState();
      if (!st) return null;
      var t = _today();
      if (!st.log) st.log = {};
      if (!st.log[t]) st.log[t] = { p: {}, d: {}, v: {} };
      return st.log[t];
    }

    function _toast(icon, msg, conf, ms) {
      var fn = d.toast || (win && win.toast);
      if (typeof fn === 'function') fn(icon, msg, conf, ms);
    }

    function _icon(key) {
      var fn = d.iqIcon || (win && win.iqIcon) || (typeof iqIcon === 'function' ? iqIcon : null);
      return typeof fn === 'function' ? fn(key) : '';
    }

    function _call(name) {
      var args = Array.prototype.slice.call(arguments, 1);
      var fn = d[name] || (win && win[name]);
      if (typeof fn === 'function') return fn.apply(win, args);
      return undefined;
    }

    function iqResolveTheme(mode) {
      var st = _getState();
      var m = mode || (st && st.theme) || 'light';
      if (m === 'system') {
        try {
          var mm = d.matchMedia || (win && win.matchMedia);
          if (mm && mm('(prefers-color-scheme: dark)').matches) {
            return 'dark';
          }
        } catch (e) {}
        return 'light';
      }
      if (m === 'dark' || m === 'night') return m;
      return 'light';
    }

    function iqApplyTheme() {
      if (!doc || !doc.documentElement) return;
      var st = _getState();
      var pref = (st && st.theme) ? st.theme : 'light';
      var resolved = iqResolveTheme(pref);
      if (resolved === 'light') doc.documentElement.removeAttribute('data-theme');
      else doc.documentElement.setAttribute('data-theme', resolved);
      var seasonOn = !!(st && st.seasonalAccent);
      doc.documentElement.setAttribute('data-season-accent', seasonOn ? 'true' : 'false');
      var scale = (st && typeof st.scriptScale === 'number') ? st.scriptScale : 1;
      try { doc.documentElement.style.setProperty('--iq-script-scale', String(scale)); } catch (e) {}
      var metaTheme = doc.querySelector && doc.querySelector('meta[name="theme-color"]');
      if (metaTheme && typeof metaTheme.setAttribute === 'function') {
        metaTheme.setAttribute('content', resolved === 'night' ? '#030605' : (resolved === 'dark' ? '#0e1715' : '#054944'));
      }
      try {
        var ls = _getLs();
        if (ls) ls.setItem('iqTheme', pref);
      } catch (e) {}
    }

    function bindSystemThemeListener() {
      try {
        var mm = d.matchMedia || (win && win.matchMedia);
        if (mm) {
          var mqDark = mm('(prefers-color-scheme: dark)');
          if (mqDark && typeof mqDark.addEventListener === 'function') {
            mqDark.addEventListener('change', function() {
              var st = _getState();
              if (st && st.theme === 'system') iqApplyTheme();
            });
          }
        }
      } catch (e) {}
    }

    function iqSetTheme(theme) {
      var st = _getState();
      var valid = ['light', 'dark', 'night', 'system'].includes(theme) ? theme : 'light';
      if (st) { st.theme = valid; _save(); }
      iqApplyTheme();
      _call('renderProfile');
      _call('renderComponentGallery');
    }

    function iqSetSeasonalAccent(on) {
      var st = _getState();
      if (st) { st.seasonalAccent = !!on; _save(); }
      iqApplyTheme();
      _call('renderProfile');
    }

    function iqSetScriptScale(scale) {
      var st = _getState();
      var n = Math.max(0.9, Math.min(1.4, parseFloat(scale) || 1));
      if (st) { st.scriptScale = Math.round(n * 100) / 100; _save(); }
      iqApplyTheme();
      _call('renderProfile');
    }

    function iqSetSoundEnabled(on) {
      var st = _getState();
      if (st) { st.soundEnabled = !!on; _save(); }
      _call('renderProfile');
    }

    function iqSetNumerals(mode) {
      var st = _getState();
      var valid = ['auto', 'western', 'bangla', 'arabic'].includes(mode) ? mode : 'auto';
      if (st) { st.numerals = valid; _save(); }
      var i18n = d.I18N || (win && win.I18N);
      if (i18n) i18n.numerals = valid;
      try { var ls = _getLs(); if (ls) ls.setItem('iq_numerals', valid); } catch (e) {}
      _call('renderAll');
    }

    function iqSetBnTermMode(mode) {
      var st = _getState();
      var valid = mode === 'salat' ? 'salat' : 'namaz';
      if (st) { st.bnTermMode = valid; _save(); }
      var i18n = d.I18N || (win && win.I18N);
      if (i18n) i18n.bnTermMode = valid;
      try { var ls = _getLs(); if (ls) ls.setItem('iq_bn_term_mode', valid); } catch (e) {}
      _call('renderAll');
    }

    function iqSetHijriOffset(val) {
      var st = _getState();
      var n = Math.max(-2, Math.min(2, parseInt(val, 10) || 0));
      if (st) { st.hijriOffset = n; _save(); }
      _call('renderDateLine');
      _call('renderAll');
    }

    function iqSetLanguage(lang) {
      var st = _getState();
      if (typeof d.iqSetLang === 'function') d.iqSetLang(lang);
      else if (win && typeof win.iqSetLang === 'function') win.iqSetLang(lang);
      else if (win && typeof win.setLanguage === 'function') win.setLanguage(lang);
      else if (st) { st.lang = lang; _save(); }
      iqApplyTheme();
      _call('renderAll');
    }

    function iqSetQuranScript(script) {
      var st = _getState();
      if (st) { st.quranScript = script === 'indopak' ? 'indopak' : 'uthmani'; _save(); }
      _call('renderQuran');
    }

    function iqSetQuranTranslation(tr) {
      var st = _getState();
      if (st) { st.quranTranslation = ['en', 'bn', 'both'].includes(tr) ? tr : 'en'; _save(); }
      _call('renderQuran');
    }

    function iqSetKhatamGoal(days) {
      var st = _getState();
      var dd = Math.max(7, Math.min(365, parseInt(days, 10) || 30));
      if (st) {
        if (!st.khatamGoal) st.khatamGoal = { targetDays: dd, pagesRead: 0, startDate: _today() };
        else st.khatamGoal.targetDays = dd;
        _save();
      }
      _call('renderQuran');
    }

    function iqLogKhatamPages(pages) {
      var st = _getState();
      var p = Math.max(1, parseInt(pages, 10) || 1);
      var prev = 0;
      var next = 0;
      if (st) {
        if (!st.khatamGoal) st.khatamGoal = { targetDays: 30, pagesRead: 0, startDate: _today() };
        prev = Math.max(0, Number(st.khatamGoal.pagesRead) || 0);
        next = Math.min(604, prev + p);
        st.khatamGoal.pagesRead = next;
        var l = _tlog();
        if (l && l.d && !l.d.quran) {
          l.d.quran = true;
          st.td = st.td || {};
          st.td.quran = (st.td.quran || 0) + 1;
        }
        _save();
      }
      var added = Math.max(0, next - prev);
      var xpEarned = added * 4;
      var granted = false;
      if (xpEarned > 0) {
        granted = !!_call('grantCappedDailyXp', xpEarned, 'quran_pages', 20);
      }
      if (next >= 604 && prev < 604) {
        _call('grantDailyXp', 100, 'khatam_complete|' + ((st && st.khatamGoal && st.khatamGoal.startDate) || _today()));
      }
      _call('checkQ');
      _call('renderQuran');
      if (next >= 604 && prev < 604) {
        _toast(_icon('trophy'), 'Khatam complete! (+100 XP bonus)', false, 2800);
      } else if (added > 0) {
        _toast(_icon('book-open'), '+' + added + ' Quran page' + (added === 1 ? '' : 's') + ' logged' + (granted ? ' (+' + xpEarned + ' XP)' : ''), false, 2000);
      } else {
        _toast(_icon('book-open'), 'Khatam 604/604 already complete — Alhamdulillah!', false, 2000);
      }
    }

    function toggleBookmark(id) {
      var st = _getState();
      if (!st) return;
      if (!st.bookmarks) st.bookmarks = [];
      var idx = st.bookmarks.indexOf(id);
      if (idx === -1) { st.bookmarks.push(id); _toast(_icon('bookmark'), 'Bookmarked!', false, 1500); }
      else { st.bookmarks.splice(idx, 1); _toast(_icon('bookmark'), 'Bookmark removed', false, 1500); }
      _save();
    }

    function isBookmarked(id) {
      var st = _getState();
      return !!(st && st.bookmarks && st.bookmarks.indexOf(id) !== -1);
    }

    function selectAvatar(emoji) {
      var st = _getState();
      if (!st) return;
      st.avatar = emoji;
      _save();
      _call('renderProfile');
    }

    return {
      iqResolveTheme: iqResolveTheme,
      iqApplyTheme: iqApplyTheme,
      bindSystemThemeListener: bindSystemThemeListener,
      iqSetTheme: iqSetTheme,
      iqSetSeasonalAccent: iqSetSeasonalAccent,
      iqSetScriptScale: iqSetScriptScale,
      iqSetSoundEnabled: iqSetSoundEnabled,
      iqSetNumerals: iqSetNumerals,
      iqSetBnTermMode: iqSetBnTermMode,
      iqSetHijriOffset: iqSetHijriOffset,
      iqSetLanguage: iqSetLanguage,
      iqSetQuranScript: iqSetQuranScript,
      iqSetQuranTranslation: iqSetQuranTranslation,
      iqSetKhatamGoal: iqSetKhatamGoal,
      iqLogKhatamPages: iqLogKhatamPages,
      toggleBookmark: toggleBookmark,
      isBookmarked: isBookmarked,
      selectAvatar: selectAvatar
    };
  }

  if (typeof window !== 'undefined') {
    var defaultSettings = createSettings();
    defaultSettings.bindSystemThemeListener();
    defaultSettings.create = createSettings;
    window.createSettings = createSettings;
    window.Settings = defaultSettings;
    window.iqResolveTheme = defaultSettings.iqResolveTheme;
    window.iqApplyTheme = defaultSettings.iqApplyTheme;
    window.iqSetTheme = defaultSettings.iqSetTheme;
    window.iqSetSeasonalAccent = defaultSettings.iqSetSeasonalAccent;
    window.iqSetScriptScale = defaultSettings.iqSetScriptScale;
    window.iqSetSoundEnabled = defaultSettings.iqSetSoundEnabled;
    window.iqSetNumerals = defaultSettings.iqSetNumerals;
    window.iqSetBnTermMode = defaultSettings.iqSetBnTermMode;
    window.iqSetHijriOffset = defaultSettings.iqSetHijriOffset;
    window.iqSetLanguage = defaultSettings.iqSetLanguage;
    window.iqSetQuranScript = defaultSettings.iqSetQuranScript;
    window.iqSetQuranTranslation = defaultSettings.iqSetQuranTranslation;
    window.iqSetKhatamGoal = defaultSettings.iqSetKhatamGoal;
    window.iqLogKhatamPages = defaultSettings.iqLogKhatamPages;
    window.toggleBookmark = defaultSettings.toggleBookmark;
    window.isBookmarked = defaultSettings.isBookmarked;
    window.selectAvatar = defaultSettings.selectAvatar;
  }
})();
