(function() {
  // Hadith collections browser + Arabic TTS narration.
  // Extracted from core/dynamic.js - same IIFE + window.* export pattern.
  // Load order: after core/render-quran.js, before core/actions.js (the App
  // facade copies these window functions at load time).
  // Local mirrors of the dynamic.js helpers: they delegate to the same window
  // globals (iqFormatNum / t) so behavior stays in sync; the fallbacks keep
  // this file usable standalone in test sandboxes.
  function _fmtN(v) {
    return (typeof window.iqFormatNum === 'function') ? window.iqFormatNum(v) : String(v == null ? '' : v);
  }
  function _tr(k, fallback) {
    if (typeof window.t === 'function') {
      const out = window.t(k);
      if (out && out !== k) return out;
    }
    return fallback || k;
  }

  // ── Hadith ──
  let hadithView = { level: 'collections', collectionId: null, bookId: null };
  const _remoteCols = {};

  function _allCollections() {
    const bundled = (typeof HADITH_COLLECTIONS_DATA !== 'undefined' && Array.isArray(HADITH_COLLECTIONS_DATA)) ? HADITH_COLLECTIONS_DATA : [];
    const remoteMeta = (typeof HadithLibrary !== 'undefined' && Array.isArray(HadithLibrary.REMOTE_COLLECTIONS)) ? HadithLibrary.REMOTE_COLLECTIONS : [];
    return bundled.concat(remoteMeta.map(m => _remoteCols[m.id] || Object.assign({ remotePending: true, remote: true, books: [] }, m)));
  }

  function _findHadith(colId, b, h) {
    const col = _allCollections().find(c => c.id === colId);
    if (!col) return null;
    for (const bk of (col.books || [])) {
      const hit = bk.hadiths.find(x => String(x.h) === String(h) && String(x.b) === String(b));
      if (hit) return { col, hadith: hit };
    }
    return null;
  }

  function hadithSpeak(colId, b, h) {
    const found = _findHadith(colId, b, h);
    if (!found || !found.hadith) return;
    const attempt = () => {
      const cur = _findHadith(colId, b, h);
      const arabic = cur && cur.hadith.a;
      if (!arabic) { toast(iqIcon('music'), 'Arabic text unavailable for this narration', false, 1800); return; }
      const ok = AppAudio.toggleTTS(arabic, S.hadithTTSLang || 'ar');
      if (!ok) toast(iqIcon('music'), 'No Arabic voice installed on this device', false, 2200);
    };
    if (!found.hadith.a) {
      /* _findHadith only matches real hadith entries, so found.col is never a
         remotePending stub (those have empty books). Bundled collections
         (bukhari/muslim/nawawi) backfill Arabic in place via ensureBundledArabic;
         loaded remote cols re-run ensureHadithCollection. */
      const loader = found.col.remote ? HadithLibrary.ensureHadithCollection(colId) : HadithLibrary.ensureBundledArabic(colId);
      loader.then(col => {
        if (col && !_remoteCols[colId] && col.remote) _remoteCols[colId] = col;
        const cur = _findHadith(colId, b, h);
        if (cur && cur.hadith.a && hadithView.level === 'hadiths' && hadithView.collectionId === colId) renderHadith();
        attempt();
      })
        .catch(() => { toast(iqIcon('music'), 'Could not download audio text — check connection', false, 2200); });
      return;
    }
    attempt();
  }

  /* Icon keys verified against data/icons.js: 'scroll' resolves (IQ_CODES 1F4DC);
     'scale' does NOT exist (canonical key is 'scales'), so malik falls back to 'book-open'. */
  function colIconFor(id) {
    return ({ abudawud: 'scroll', tirmidhi: 'scroll', nasai: 'scroll', ibnmajah: 'scroll', malik: 'book-open' })[id] || 'book';
  }

  function renderHadith() {
    const el = document.getElementById('hadithArea');
    if (!el) return;
    const data = _allCollections();
    const switcher = (typeof window !== 'undefined' && typeof window.getWorshipSwitcherHtml === 'function')
      ? window.getWorshipSwitcherHtml('hadith')
      : '';

    if (hadithView.level === 'hadiths') {
      const col = data.find(c => c.id === hadithView.collectionId);
      const book = col && col.books.find(b => b.id === hadithView.bookId);
      if (!col || !book) { hadithView = { level: 'collections', collectionId: null, bookId: null }; renderHadith(); return; }
      let html = switcher + `<button type="button" class="quran-back-btn" onclick="App.hadithBack()"><span class="iq-mirror-icon">◀</span> ${window.escapeHTML(_tr('Back to', 'Back to'))} ${window.escapeHTML(col.name)}</button>`;
      html += `<div class="quran-header"><h2>${iqIcon(col.icon || colIconFor(col.id))} ${window.escapeHTML(book.name)}</h2><div class="quran-sub iq-tabular">${_fmtN(book.hadiths.length)} ${window.escapeHTML(_tr('hadiths', 'hadiths'))}</div></div>`;
      const escH = window.escapeHTML || ((v) => String(v == null ? '' : v));
      const SUNNAH_SLUG_MAP = { nawawi: 'nawawi40', qudsi: 'qudsi40' };
      const verifySlug = SUNNAH_SLUG_MAP[col.id] || col.id;
      book.hadiths.forEach(h => {
        const hasA = !!h.a;
        html += `<div class="verse-card" style="position:relative;padding-inline-end:52px;">
          <div class="verse-num iq-tabular">${_fmtN(h.n)}</div>
          ${hasA ? `<div dir="rtl" style="font-family:var(--iq-font-ar);font-size:1.25rem;line-height:1.9;color:var(--accent-dark);margin-bottom:10px;">${escH(h.a)}</div>` : ''}
          <div class="verse-english">${escH(h.t)}</div>
          <div class="content-source">${iqIcon('book-open')} ${escH(col.name)} <bdi dir="ltr">${escH(h.b)}:${escH(h.h)}</bdi> <a class="verify-btn" href="https://sunnah.com/${escH(verifySlug)}/${escH(h.b)}#${escH(h.n)}" target="_blank" rel="noopener noreferrer" title="Verify on sunnah.com">${escH(_tr('Verify', 'Verify'))}</a> <button type="button" class="iq-text-btn" style="padding:4px 8px;min-height:36px;font-size:0.74rem;" onclick="App.openContentErrorModal && App.openContentErrorModal('${escH(col.name)} ${escH(h.b)}:${escH(h.h)}')">${escH(_tr('Report', 'Report'))}</button></div>
          <button type="button" class="sit-fav-btn" aria-label="Listen" title="Listen (Arabic)" style="position:absolute;top:6px;inset-inline-end:6px;min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;background:none;border:none;cursor:pointer;padding:6px;font-size:1rem;line-height:1;color:var(--accent-dark);" onclick="event.stopPropagation();hadithSpeak('${escH(col.id)}',${Number(h.b)},${Number(h.h)})">${iqIcon('music')}</button>
        </div>`;
      });
      el.innerHTML = html;
      return;
    }

    if (hadithView.level === 'books') {
      const col = data.find(c => c.id === hadithView.collectionId);
      if (!col) { hadithView = { level: 'collections', collectionId: null, bookId: null }; renderHadith(); return; }
      let html = switcher + `<button type="button" class="quran-back-btn" onclick="App.hadithBack()"><span class="iq-mirror-icon">◀</span> ${window.escapeHTML(_tr('Back to Collections', 'Back to Collections'))}</button>`;
      html += `<div class="quran-header"><h2>${iqIcon(col.icon || colIconFor(col.id))} ${window.escapeHTML(col.name)}</h2><div class="quran-sub iq-tabular">${_fmtN(col.books.length)} ${window.escapeHTML(_tr(col.books.length === 1 ? 'book' : 'books', col.books.length === 1 ? 'book' : 'books'))} &middot; ${_fmtN(col.books.reduce((s, b) => s + b.hadiths.length, 0))} ${window.escapeHTML(_tr('hadiths', 'hadiths'))}</div></div>`;
      html += '<div class="surah-grid">';
      col.books.forEach(book => {
        html += `<div class="surah-card" onclick="App.openHadithBook('${col.id}',${book.id})">
          <div class="surah-num iq-tabular">${iqIcon('book-open')} ${_fmtN(book.id)}</div>
          <div class="surah-name-en">${window.escapeHTML(book.name)}</div>
          <div class="surah-meta iq-tabular">${_fmtN(book.hadiths.length)} ${window.escapeHTML(_tr('hadiths', 'hadiths'))}</div>
        </div>`;
      });
      html += '</div>';
      el.innerHTML = html;
      return;
    }

    const cols = _allCollections();
    const escH = window.escapeHTML || ((v) => String(v == null ? '' : v));
    let html = switcher + `
      <article class="iq-worship-hero iq-worship-hero--bleed">
        <img class="iq-hero-banner" src="assets/stitch/hero-knowledge-library.jpg" alt="" decoding="async">
        <div class="iq-worship-hero-scrim" aria-hidden="true"></div>
        <div class="iq-worship-hero-body">
          <div class="iq-worship-meta-row">
            <span class="iq-worship-step-pill">${escH(_tr('Prophetic Traditions'))}</span>
            <span class="iq-worship-step-pill iq-tabular">${_fmtN(cols.length)} ${escH(_tr('Collections'))}</span>
          </div>
          <div>
            <h2 class="iq-worship-hero-title">${escH(_tr('The Hadith Collections'))}</h2>
            <p class="iq-worship-hero-sub">${escH(_tr('Authentic narrations of the Prophet Muhammad ﷺ'))}</p>
          </div>
        </div>
      </article>`;
    html += '<div class="surah-grid">';
    cols.forEach(c => {
      const total = (c.books || []).reduce((s, b) => s + b.hadiths.length, 0);
      const pending = !!c.remotePending;
      /* Bundled cols (bukhari/muslim/nawawi) resolve via icon aliases; remote/pending
         ids don't resolve in data/icons.js, so fall back to colIconFor for those. */
      const iconHtml = (c.remote || c.remotePending) ? iqIcon(colIconFor(c.id)) : iqIcon(c.icon || c.id);
      html += `<div class="surah-card" onclick="App.openHadithCollection('${c.id}')">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;">
          <div class="surah-num">${iconHtml}</div>
        </div>
        <div class="surah-name-en">${window.escapeHTML(c.name)}</div>
        <div class="surah-meta iq-tabular">${pending ? window.escapeHTML(_tr('Tap to download', 'Tap to download')) : (_fmtN(c.books.length) + ' ' + window.escapeHTML(_tr(c.books.length === 1 ? 'book' : 'books', c.books.length === 1 ? 'book' : 'books')) + ' · ' + _fmtN(total) + ' ' + window.escapeHTML(_tr('hadiths', 'hadiths')))}</div>
        <div style="font-size:0.74rem;color:var(--text2);margin-top:4px;line-height:1.45;">${window.escapeHTML(c.desc)}</div>
      </div>`;
    });
    html += '</div>';
    el.innerHTML = html;
  }

  function openHadithBook(colId, bookId) {
    hadithView = { level: 'hadiths', collectionId: colId, bookId };
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      try { history.pushState({ subview: 'hadith', colId: colId, bookId: bookId }, ''); } catch (e) {}
    }
    renderHadith();
  }

  function openHadithCollection(id) {
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      try { history.pushState({ subview: 'hadith', colId: id }, ''); } catch (e) {}
    }
    const col = _allCollections().find(c => c.id === id);
    if (col && !col.remotePending) {
      hadithView = { level: 'books', collectionId: id, bookId: null };
      renderHadith();
      if (!col.remote && typeof HadithLibrary !== 'undefined' && typeof HadithLibrary.ensureBundledArabic === 'function') {
        HadithLibrary.ensureBundledArabic(id).then(() => {
          if (hadithView.collectionId === id && hadithView.level === 'hadiths') renderHadith();
        }).catch(() => {});
      }
      return;
    }
    const el = document.getElementById('hadithArea');
    if (el) el.innerHTML = '<div class="quran-header"><h2>' + iqIcon('book') + ' Downloading…</h2><div class="quran-sub">Fetching collection from the online library</div></div>';
    HadithLibrary.ensureHadithCollection(id).then(loaded => {
      if (loaded && loaded.remote) _remoteCols[id] = loaded;
      hadithView = { level: 'books', collectionId: id, bookId: null };
      renderHadith();
    }).catch(() => {
      toast(iqIcon('book'), 'Could not download collection — check connection', false, 2400);
      hadithView = { level: 'collections', collectionId: null, bookId: null };
      renderHadith();
    });
  }

  function hadithBack() {
    if (hadithView.level === 'hadiths') { hadithView.level = 'books'; hadithView.bookId = null; }
    else { hadithView = { level: 'collections', collectionId: null, bookId: null }; }
    renderHadith();
  }
  window._isHadithSubViewOpen = () => hadithView.level !== 'collections';

  // -------------------------------------------------------
  // WINDOW EXPORTS
  // -------------------------------------------------------
  window.renderHadith = renderHadith;
  window.openHadithCollection = openHadithCollection;
  window.openHadithBook = openHadithBook;
  window.hadithBack = hadithBack;
  window.hadithSpeak = hadithSpeak;
})();
