(function() {
  function lookup() {
    var t = (typeof S !== 'undefined' && S && S.tafsirLookup) || {};
    return { surah: t.surah || 1, ayah: t.ayah || 1 };
  }
  function surahCount() {
    return (typeof QURAN_SURAHS !== 'undefined' && QURAN_SURAHS.length) || 114;
  }
  function ayahCount(n) {
    if (typeof QURAN_SURAHS !== 'undefined' && QURAN_SURAHS[n - 1]) return QURAN_SURAHS[n - 1].ay;
    return 286;
  }
  function saveLookup(surah, ayah) {
    try {
      if (typeof S === 'undefined' || !S) return;
      S.tafsirLookup = { surah: surah, ayah: ayah };
      if (typeof saveState === 'function') saveState();
    } catch (e) {}
  }
  function setBrowserSurah(n) {
    n = Math.max(1, Math.min(surahCount(), parseInt(n, 10) || 1));
    saveLookup(n, 1);
    renderTafsirBrowser();
  }
  function setBrowserAyah(v) {
    var cur = lookup();
    var max = ayahCount(cur.surah);
    var a = Math.max(1, Math.min(max, parseInt(v, 10) || 1));
    saveLookup(cur.surah, a);
    loadBrowserResult();
  }
  function setBrowserEdition(id) {
    try {
      if (typeof S === 'undefined' || !S) return;
      S.tafsirEdition = id;
      if (typeof saveState === 'function') saveState();
    } catch (e) {}
    renderTafsirBrowser();
  }
  function _tf(s) { return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(s) : s; }
  function _tn(v) { return (typeof window !== 'undefined' && typeof window.iqFormatNum === 'function') ? window.iqFormatNum(v) : String(v); }
  function loadBrowserResult() {
    var box = (typeof document !== 'undefined') ? document.getElementById('tafsirBrowserResult') : null;
    if (!box) return;
    if (typeof TafsirLibrary === 'undefined') {
      box.innerHTML = '<div class="quran-loading">' + _tf('Tafsir library is still loading…') + '</div>';
      return;
    }
    var cur = lookup();
    var ed = (typeof S !== 'undefined' && S && S.tafsirEdition) || 'ibnkathir';
    box.innerHTML = '<div class="quran-loading">' + _tf('Loading tafsir…') + '</div>';
    TafsirLibrary.getTafsir(ed, cur.surah, cur.ayah).then(function(t) {
      var el = (typeof document !== 'undefined') ? document.getElementById('tafsirBrowserResult') : null;
      if (!el) return;
      var cur2 = lookup();
      if (cur2.surah !== cur.surah || cur2.ayah !== cur.ayah) return;
      var style = t.dir === 'rtl'
        ? 'dir="rtl" style="font-family:var(--iq-font-ar);font-size:1.05rem;line-height:2;color:var(--text);"'
        : 'style="font-size:0.92rem;line-height:1.8;color:var(--text);"';
      el.innerHTML = '<div class="tafsir-prose" ' + style + '>' + TafsirLibrary.sanitizeRichText(t.text) + '</div>';
      // Arabic quotations inside the English commentary should render RTL in
      // the Arabic font instead of inheriting LTR Latin typography.
      try {
        if (t.dir !== 'rtl' && typeof el.querySelectorAll === 'function') {
          var paras = el.querySelectorAll('p');
          for (var pi = 0; pi < paras.length; pi++) {
            var txt = paras[pi].textContent || '';
            var ar = (txt.match(/[\u0600-\u06FF]/g) || []).length;
            var lat = (txt.match(/[A-Za-z]/g) || []).length;
            if (ar > 0 && ar > lat * 2) {
              paras[pi].setAttribute('dir', 'rtl');
              paras[pi].setAttribute('lang', 'ar');
              paras[pi].className = (paras[pi].className ? paras[pi].className + ' ' : '') + 'tafsir-ar';
            }
          }
        }
      } catch (e) {}
    }).catch(function() {
      var el = (typeof document !== 'undefined') ? document.getElementById('tafsirBrowserResult') : null;
      if (!el) return;
      var offline = (typeof navigator !== 'undefined' && navigator && navigator.onLine === false);
      el.innerHTML = '<div class="quran-loading">' + _tf(offline ? 'You are offline — tafsir needs connection once, then it is saved for offline use.' : "Couldn't load tafsir — check connection.") + ' <button type="button" class="quran-retry-btn" onclick="window.retryBrowserTafsir()">' + _tf('Retry') + '</button></div>';
    });
  }
  function retryBrowserTafsir() { loadBrowserResult(); }
  function renderTafsirBrowser() {
    var host = (typeof document !== 'undefined') ? document.getElementById('tafsirBrowser') : null;
    if (!host) return;
    if (typeof QURAN_SURAHS === 'undefined' || typeof TafsirLibrary === 'undefined') {
      host.innerHTML = '<div class="quran-loading">' + _tf('Tafsir library is still loading…') + '</div>';
      return;
    }
    var cur = lookup();
    var ed = (typeof S !== 'undefined' && S && S.tafsirEdition) || 'ibnkathir';
    var opts = '';
    for (var i = 0; i < QURAN_SURAHS.length; i++) {
      var s = QURAN_SURAHS[i];
      opts += '<option value="' + s.n + '"' + (s.n === cur.surah ? ' selected' : '') + '>' + _tn(s.n) + '. ' + s.en + '</option>';
    }
    var eds = '';
    TafsirLibrary.EDITIONS.forEach(function(e) {
      eds += '<button type="button" class="' + (ed === e.id ? 'active' : '') + '" style="min-height:44px;" onclick="window.setBrowserEdition(\'' + e.id + '\')">' + e.name + '</button>';
    });
    host.innerHTML = '<div class="tab-bar-quran" style="margin-bottom:10px;align-items:center;">'
      + '<select id="tafsirSurah" class="profile-input" style="width:auto;min-width:170px;min-height:44px;margin-bottom:0;" aria-label="Surah" onchange="window.setBrowserSurah(this.value)">' + opts + '</select>'
      + '<input id="tafsirAyah" class="profile-input" style="width:84px;min-height:44px;margin-bottom:0;" type="number" min="1" max="' + ayahCount(cur.surah) + '" value="' + cur.ayah + '" aria-label="Ayah" onchange="window.setBrowserAyah(this.value)">'
      + eds + '</div><div id="tafsirBrowserResult"></div>';
    loadBrowserResult();
  }
  window.renderTafsirBrowser = renderTafsirBrowser;
  window.setBrowserSurah = setBrowserSurah;
  window.setBrowserAyah = setBrowserAyah;
  window.setBrowserEdition = setBrowserEdition;
  window.retryBrowserTafsir = retryBrowserTafsir;
})();
