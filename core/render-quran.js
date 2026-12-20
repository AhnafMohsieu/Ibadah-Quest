(function() {
  // Quran reader, recitation audio, verse bookmarks & Khatam planner.
  // Extracted from core/dynamic.js - same IIFE + window.* export pattern.
  // Load order: after core/dynamic.js, before core/actions.js (the App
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

  // -------------------------------------------------------
  // QURAN RENDERING & AUDIO
  // -------------------------------------------------------

  const QURAN_RECITERS = [
    {id:7, name:'Mishari Rashid al-Afasy', folder:'Alafasy'},
    {id:2, name:'AbdulBaset AbdulSamad', folder:'Abdul_Basit'},
    {id:1, name:'AbdulBaset (Mujawwad)', folder:'Abdul_Basit_Mujawwad'},
    {id:3, name:'Abdur-Rahman as-Sudais', folder:'Sudais'},
    {id:4, name:'Abu Bakr al-Shatri', folder:'Abu_Bakr_Ash-Shatri'},
    {id:5, name:'Hani ar-Rifai', folder:'Hani_Rifai'},
    {id:6, name:'Mahmoud Khalil Al-Husary', folder:'Husary'},
    {id:12, name:'Mahmoud Khalil Al-Husary (Muallim)', folder:'Husary_Muallim'},
    {id:10, name:'Sa\'ud ash-Shuraym', folder:'Shuraym'},
    {id:9, name:'Mohamed Siddiq al-Minshawi', folder:'Minshawi'},
    {id:8, name:'Mohamed Siddiq al-Minshawi (Mujawwad)', folder:'Minshawi_Mujawwad'},
    {id:11, name:'Mohamed al-Tablawi', folder:'Tablawi'}
  ];

  let quranAudio = null;
  let quranPlayingVerse = null;
  let quranPlayingSurah = null;
  let quranPlayMode = 'none';
  let quranSurahPaused = false;
  let quranSurahQueue = [];
  let quranSurahIdx = 0;
  let quranCurrentSurah = null;
  let quranCurrentJuz = null;
  let quranViewMode = 'surah';
  let quranSearchTerm = '';

  function getQuranAudioUrl(reciterId, surah, verse) {
    const r = QURAN_RECITERS.find(x => x.id === reciterId);
    if (!r) return null;
    const s = String(surah).padStart(3,'0');
    const v = String(verse).padStart(3,'0');
    return `https://verses.quran.com/${r.folder}/mp3/${s}${v}.mp3`;
  }

  function playQuranVerse(surah, verse) {
    if (quranAudio && quranPlayingVerse === verse && quranPlayingSurah === surah) {
      if (quranAudio.paused) {
        quranAudio.play();
        if (quranPlayMode !== 'none') quranSurahPaused = false;
      } else {
        quranAudio.pause();
        if (quranPlayMode !== 'none') quranSurahPaused = true;
      }
      updateAudioButtons();
      updateSurahButton();
      updateJuzButton();
      return;
    }
    if (quranPlayMode !== 'none') {
      quranPlayMode = 'none';
      quranSurahPaused = false;
      if (quranAudio) { quranAudio.pause(); quranAudio = null; }
      quranPlayingVerse = null;
      quranPlayingSurah = null;
      updateAudioButtons();
      updateSurahButton();
      updateJuzButton();
    }
    const reciterId = S.quranAudioReciter || 7;
    const url = getQuranAudioUrl(reciterId, surah, verse);
    if (!url) return;
    quranAudio = new Audio(url);
    if (typeof S === 'object' && S) { S.quranLastRead = { surah: surah, ayah: verse }; saveState(); }
    if (typeof window.grantDailyXp === 'function') window.grantDailyXp(1, 'quranverse|' + surah + '|' + verse);
    quranPlayingVerse = verse;
    quranPlayingSurah = surah;
    quranAudio.play().catch(()=>{});
    quranAudio.onended = () => { quranPlayingVerse = null; quranPlayingSurah = null; updateAudioButtons(); };
    updateAudioButtons();
  }

  function _syncQuranAudioBar() {
    if (typeof document === 'undefined' || !document.body) return;
    let bar = document.getElementById('iqQuranAudioBar');
    if (!quranPlayingSurah || !quranPlayingVerse) {
      if (bar) { bar.style.display = 'none'; bar.classList.remove('active'); }
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'iqQuranAudioBar';
      bar.className = 'iq-audio-bar';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Quran Recitation Player');
      document.body.appendChild(bar);
    }
    const sMeta = (typeof QURAN_SURAHS !== 'undefined') ? QURAN_SURAHS.find(x => x.n === quranPlayingSurah) : null;
    const sLabel = sMeta ? sMeta.en : ('Surah ' + quranPlayingSurah);
    const isPlaying = !!(quranAudio && !quranAudio.paused);
    const canNext = quranPlayMode !== 'none' && quranSurahIdx + 1 < quranSurahQueue.length;
    bar.style.display = 'flex';
    bar.classList.add('active');
    bar.innerHTML =
      '<div class="iq-audio-meta">' +
        '<span class="iq-audio-ico" aria-hidden="true">' + iqIcon('book-open') + '</span>' +
        '<div class="iq-audio-txt">' +
          '<div class="iq-audio-title">' + window.escapeHTML(sLabel) + '</div>' +
          '<div class="iq-audio-sub iq-tabular"><bdi dir="ltr">' + _fmtN(quranPlayingSurah) + ':' + _fmtN(quranPlayingVerse) + '</bdi> &middot; ' + window.escapeHTML(_tr(isPlaying ? 'Reciting' : 'Paused', isPlaying ? 'Reciting' : 'Paused')) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="iq-audio-actions">' +
        '<button type="button" class="iq-audio-btn" onclick="window._toggleAudioBarPlayback && window._toggleAudioBarPlayback()" aria-label="' + (isPlaying ? 'Pause recitation' : 'Resume recitation') + '">' + (isPlaying ? '⏸' : '▶') + '</button>' +
        (canNext ? '<button type="button" class="iq-audio-btn" onclick="window._nextAudioQueue && window._nextAudioQueue()" aria-label="Next verse">&#9197;</button>' : '') +
        '<button type="button" class="iq-audio-btn iq-audio-close" onclick="App.stopSurah()" aria-label="Close audio player">&#10005;</button>' +
      '</div>';
  }
  window._toggleAudioBarPlayback = function() {
    if (!quranAudio) return;
    if (quranAudio.paused) { quranSurahPaused = false; quranAudio.play().catch(()=>{}); }
    else { quranSurahPaused = true; quranAudio.pause(); }
    updateAudioButtons();
    updateSurahButton();
    updateJuzButton();
  };
  window._nextAudioQueue = function() {
    if (quranPlayMode !== 'none' && quranSurahIdx + 1 < quranSurahQueue.length) {
      quranSurahIdx++;
      _playQueueItem();
    }
  };

  function playSurah(surahNum) {
    if (typeof QURAN_POOL === 'undefined') {
      window.App.ensureQuranLoaded().then(() => playSurah(surahNum)).catch(() => {});
      return;
    }
    if (quranPlayMode === 'surah' && quranSurahQueue.length > 0 && quranSurahQueue[0].surah === surahNum && quranSurahPaused) {
      quranSurahPaused = false;
      if (quranAudio) quranAudio.play().catch(()=>{});
      updateSurahButton();
      updateAudioButtons();
      return;
    }
    if (quranPlayMode === 'surah' && quranSurahQueue.length > 0 && quranSurahQueue[0].surah === surahNum) {
      quranSurahPaused = true;
      if (quranAudio) quranAudio.pause();
      updateSurahButton();
      updateAudioButtons();
      return;
    }
    if (quranAudio) { quranAudio.pause(); quranAudio = null; }
    const verses = [];
    QURAN_POOL.forEach(v => {
      if (!v.source) return;
      const m = v.source.match(/(\d+):(\d+)/);
      if (m && parseInt(m[1]) === surahNum) verses.push({ surah: surahNum, verse: parseInt(m[2]) });
    });
    if (verses.length === 0) return;
    quranPlayMode = 'surah';
    quranSurahPaused = false;
    quranSurahQueue = verses;
    quranSurahIdx = 0;
    _playQueueItem();
    updateSurahButton();
  }

  function playJuz(juzNum) {
    if (typeof QURAN_POOL === 'undefined') {
      window.App.ensureQuranLoaded().then(() => playJuz(juzNum)).catch(() => {});
      return;
    }
    if (quranPlayMode === 'juz' && quranSurahQueue.length > 0 && quranSurahQueue[0].juz === juzNum && quranSurahPaused) {
      quranSurahPaused = false;
      if (quranAudio) quranAudio.play().catch(()=>{});
      updateJuzButton(); updateAudioButtons();
      return;
    }
    if (quranPlayMode === 'juz' && quranSurahQueue.length > 0 && quranSurahQueue[0].juz === juzNum) {
      quranSurahPaused = true;
      if (quranAudio) quranAudio.pause();
      updateJuzButton(); updateAudioButtons();
      return;
    }
    if (quranAudio) { quranAudio.pause(); quranAudio = null; }

    const startG = juzBegin(juzNum), endG = juzEnd(juzNum);
    if (startG === null || endG === null) return;
    const verses = [];
    QURAN_POOL.forEach(v => {
      if (!v.source) return;
      const m = v.source.match(/(\d+):(\d+)/);
      if (!m) return;
      const surah = +m[1], ayah = +m[2];
      const g = globalAyahOf(surah, ayah);
      if (g >= startG && g <= endG) verses.push({ juz: juzNum, surah: parseInt(m[1]), verse: parseInt(m[2]) });
    });
    verses.sort((a,b)=> (a.surah - b.surah) || (a.verse - b.verse) || 0);
    if (verses.length === 0) return;

    quranPlayMode = 'juz';
    quranSurahPaused = false;
    quranSurahQueue = verses;
    quranSurahIdx = 0;
    _playQueueItem();
    updateJuzButton();
  }

  function _playQueueItem() {
    if (quranPlayMode === 'none' || quranSurahIdx >= quranSurahQueue.length) { stopSurah(); return; }
    if (quranAudio) { quranAudio.pause(); quranAudio = null; }
    const sv = quranSurahQueue[quranSurahIdx];
    const reciterId = S.quranAudioReciter || 7;
    const url = getQuranAudioUrl(reciterId, sv.surah, sv.verse);
    if (!url) { stopSurah(); return; }
    quranAudio = new Audio(url);
    quranPlayingVerse = sv.verse;
    quranPlayingSurah = sv.surah;
    quranAudio.play().catch(()=>{});
    quranAudio.onended = () => {
      quranSurahIdx++;
      if (quranSurahIdx < quranSurahQueue.length) {
        _playQueueItem();
      } else {
        stopSurah();
      }
    };
    updateAudioButtons();
    updateSurahButton();
    updateJuzButton();
    _scrollToVerse();
  }

  function stopSurah() {
    if (quranAudio) { quranAudio.pause(); quranAudio = null; }
    quranPlayMode = 'none';
    quranSurahPaused = false;
    quranSurahQueue = [];
    quranSurahIdx = 0;
    quranPlayingVerse = null;
    quranPlayingSurah = null;
    updateAudioButtons();
    updateSurahButton();
    updateJuzButton();
  }

  function _scrollToVerse() {
    const el = document.querySelector('.verse-play-btn.playing');
    if (el) el.closest('.verse-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function setQuranReciter(id) {
    S.quranAudioReciter = id;
    saveState();
    if (quranAudio) { quranAudio.pause(); quranAudio = null; quranPlayingVerse = null; quranPlayingSurah = null; }
  }

  function updateSurahButton() {
    const btn = document.getElementById('surahPlayBtn');
    if (!btn) return;
    if (quranPlayMode === 'surah' && !quranSurahPaused) {
      btn.textContent = '⏸ Pause Surah';
      btn.classList.add('playing');
    } else if (quranPlayMode === 'surah' && quranSurahPaused) {
      btn.textContent = '▶ Resume Surah';
      btn.classList.add('playing');
    } else {
      btn.textContent = '▶ Play Surah';
      btn.classList.remove('playing');
    }
  }

  function updateJuzButton() {
    const btn = document.getElementById('juzPlayBtn');
    if (!btn) return;
    if (quranPlayMode === 'juz' && !quranSurahPaused) {
      btn.textContent = '⏸ Pause Juz';
      btn.classList.add('playing');
    } else if (quranPlayMode === 'juz' && quranSurahPaused) {
      btn.textContent = '▶ Resume Juz';
      btn.classList.add('playing');
    } else {
      btn.textContent = '▶ Play Juz';
      btn.classList.remove('playing');
    }
  }

  function updateAudioButtons() {
    document.querySelectorAll('.verse-play-btn').forEach(btn => {
      const s = parseInt(btn.dataset.surah);
      const v = parseInt(btn.dataset.verse);
      if (quranPlayingVerse === v && quranPlayingSurah === s && quranAudio && !quranAudio.paused) {
        btn.textContent = '⏸';
        btn.classList.add('playing');
      } else {
        btn.textContent = '▶';
        btn.classList.remove('playing');
      }
    });
    document.querySelectorAll('.verse-card').forEach(card => {
      const btn = card.querySelector('.verse-play-btn');
      if (btn && btn.classList.contains('playing')) {
        card.classList.add('verse-playing');
      } else {
        card.classList.remove('verse-playing');
      }
    });
    _syncQuranAudioBar();
  }

  window._toggleQuranVerseBookmark = function(surahNum, verseNum, btnEl) {
    const bid = 'q:' + surahNum + ':' + verseNum;
    if (typeof window.toggleBookmark === 'function') window.toggleBookmark(bid);
    else if (window.App && typeof window.App.toggleBookmark === 'function') window.App.toggleBookmark(bid);
    const active = (typeof window.isBookmarked === 'function' && window.isBookmarked(bid)) ||
      (typeof S === 'object' && S && Array.isArray(S.bookmarks) && S.bookmarks.indexOf(bid) !== -1);
    if (active && typeof S === 'object' && S) {
      S.quranLastRead = { surah: surahNum, ayah: verseNum };
      if (typeof saveState === 'function') saveState();
    }
    if (btnEl && btnEl.classList) {
      btnEl.classList.toggle('active', active);
      btnEl.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (quranViewMode === 'bookmarks' && quranCurrentSurah === null && quranCurrentJuz === null) {
      renderQuran();
    }
  };

  var QURAN_PREFS_KEY = 'iq_quran_prefs';
  function _getQuranPrefs() {
    var def = { lastSurah: null, fontScale: 1, tint: 'light' };
    try {
      var raw = typeof localStorage !== 'undefined' ? localStorage.getItem(QURAN_PREFS_KEY) : null;
      if (!raw) return def;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;
      var scale = Number(parsed.fontScale);
      var tint = parsed.tint === 'sepia' || parsed.tint === 'night' ? parsed.tint : 'light';
      var lastSurah = Number.isInteger(parsed.lastSurah) && parsed.lastSurah >= 1 && parsed.lastSurah <= 114 ? parsed.lastSurah : null;
      return {
        lastSurah: lastSurah,
        fontScale: Number.isFinite(scale) ? Math.min(1.5, Math.max(0.85, scale)) : 1,
        tint: tint
      };
    } catch (e) {
      return def;
    }
  }
  function _saveQuranPrefs(patch) {
    var next = Object.assign(_getQuranPrefs(), patch || {});
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(QURAN_PREFS_KEY, JSON.stringify(next));
    } catch (e) {}
    return next;
  }
  function adjustQuranFont(delta) {
    var cur = _getQuranPrefs();
    var step = Number(delta) || 0;
    var nextScale = Math.min(1.5, Math.max(0.85, Number((cur.fontScale + step).toFixed(2))));
    _saveQuranPrefs({ fontScale: nextScale });
    renderQuran();
    renderOverview();
  }
  function setQuranTint(tint) {
    var valid = tint === 'sepia' || tint === 'night' ? tint : 'light';
    _saveQuranPrefs({ tint: valid });
    renderQuran();
    renderOverview();
  }
  function _applyQuranSanctuaryHost(el, prefs) {
    if (!el) return;
    if (el.dataset) el.dataset.quranTint = prefs.tint;
    if (el.style && typeof el.style.setProperty === 'function') {
      el.style.setProperty('--iq-quran-scale', String(prefs.fontScale));
    }
  }
  function _renderKhatamCard() {
    var kg = (S && S.khatamGoal) ? S.khatamGoal : { targetDays: 30, pagesRead: 0 };
    var pages = Math.max(0, Math.min(604, kg.pagesRead || 0));
    var days = Math.max(7, kg.targetDays || 30);
    var perDay = Math.ceil((604 - pages) / Math.max(1, days));
    var pct = Math.round((pages / 604) * 100);
    return '<div class="iq-khatam-bar-wrap">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
        '<strong style="font-size:0.88rem;color:var(--text);">' + window.escapeHTML(_tr('Khatam Planner', 'Khatam Planner')) + ' &middot; <span class="iq-tabular">' + _fmtN(pages) + ' / ' + _fmtN(604) + '</span> ' + window.escapeHTML(_tr('pages', 'pages')) + ' (<span class="iq-tabular">' + _fmtN(pct) + '%</span>)</strong>' +
        '<span class="iq-tabular" style="font-size:0.78rem;color:var(--text2);">~' + _fmtN(perDay) + ' ' + window.escapeHTML(_tr('pg/day', 'pg/day')) + ' (' + _fmtN(days) + window.escapeHTML(_tr('d', 'd')) + ')</span>' +
      '</div>' +
      '<div class="iq-dual-bar" style="margin-bottom:10px;"><div class="iq-dual-teal" style="width:' + pct + '%"></div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="iq-btn-secondary" style="padding:8px 14px;min-height:44px;min-width:44px;font-size:0.8rem;" onclick="App.iqLogKhatamPages && App.iqLogKhatamPages(1)"><bdi dir="ltr">+1</bdi> ' + window.escapeHTML(_tr('Page', 'Page')) + ' <small style="opacity:0.8;">(+4 XP)</small></button>' +
          '<button type="button" class="iq-btn-secondary" style="padding:8px 14px;min-height:44px;min-width:44px;font-size:0.8rem;" onclick="App.iqLogKhatamPages && App.iqLogKhatamPages(5)"><bdi dir="ltr">+5</bdi> ' + window.escapeHTML(_tr('Pages', 'Pages')) + ' <small style="opacity:0.8;">(+20 XP)</small></button>' +
        '</div>' +
        '<select aria-label="Khatam target days" class="iq-pt-select" style="width:auto;min-height:44px;padding:6px 12px;font-size:0.8rem;" onchange="App.iqSetKhatamGoal && App.iqSetKhatamGoal(this.value)">' +
          [15, 30, 60, 90].map(function(d){ return '<option value="' + d + '"' + (days === d ? ' selected' : '') + '>' + _fmtN(d) + ' ' + window.escapeHTML(_tr('days', 'days')) + '</option>'; }).join('') +
        '</select>' +
      '</div>' +
    '</div>';
  }

  function _renderQuranSanctuaryBar(prefs) {
    var pct = Math.round((prefs.fontScale || 1) * 100);
    var qScript = (S && S.quranScript) || 'uthmani';
    var qTr = (S && S.quranTranslation) || 'en';
    return '<div class="iq-quran-toolbar" role="toolbar" aria-label="Quran reading appearance">' +
      '<div class="iq-quran-tool-group" aria-label="' + window.escapeHTML(_tr('Text scale', 'Text scale')) + '">' +
        '<button type="button" class="iq-quran-tool-btn" onclick="App.adjustQuranFont(-0.1)" aria-label="Decrease Arabic font size">A&minus;</button>' +
        '<span class="iq-quran-scale-label iq-tabular">' + _fmtN(pct) + '%</span>' +
        '<button type="button" class="iq-quran-tool-btn" onclick="App.adjustQuranFont(0.1)" aria-label="Increase Arabic font size">A+</button>' +
      '</div>' +
      '<div class="iq-quran-tint-group" role="group" aria-label="' + window.escapeHTML(_tr('Reading theme', 'Reading theme')) + '">' +
        '<button type="button" class="iq-quran-tint-btn' + (prefs.tint === 'light' ? ' active' : '') + '" data-tint="light" aria-pressed="' + (prefs.tint === 'light') + '" onclick="App.setQuranTint(\'light\')">' + window.escapeHTML(_tr('Light', 'Light')) + '</button>' +
        '<button type="button" class="iq-quran-tint-btn' + (prefs.tint === 'sepia' ? ' active' : '') + '" data-tint="sepia" aria-pressed="' + (prefs.tint === 'sepia') + '" onclick="App.setQuranTint(\'sepia\')">' + window.escapeHTML(_tr('Sepia', 'Sepia')) + '</button>' +
        '<button type="button" class="iq-quran-tint-btn' + (prefs.tint === 'night' ? ' active' : '') + '" data-tint="night" aria-pressed="' + (prefs.tint === 'night') + '" onclick="App.setQuranTint(\'night\')">' + window.escapeHTML(_tr('Night', 'Night')) + '</button>' +
      '</div>' +
      '<div class="iq-quran-tint-group" role="group" aria-label="' + window.escapeHTML(_tr('Script', 'Script')) + '">' +
        '<button type="button" class="iq-quran-tint-btn' + (qScript === 'uthmani' ? ' active' : '') + '" onclick="App.iqSetQuranScript && App.iqSetQuranScript(\'uthmani\')">' + window.escapeHTML(_tr('Uthmani', 'Uthmani')) + '</button>' +
        '<button type="button" class="iq-quran-tint-btn' + (qScript === 'indopak' ? ' active' : '') + '" onclick="App.iqSetQuranScript && App.iqSetQuranScript(\'indopak\')">' + window.escapeHTML(_tr('Indo-Pak', 'Indo-Pak')) + '</button>' +
      '</div>' +
      '<div class="iq-quran-tint-group" role="group" aria-label="' + window.escapeHTML(_tr('Translation', 'Translation')) + '">' +
        '<button type="button" class="iq-quran-tint-btn' + (qTr === 'en' ? ' active' : '') + '" onclick="App.iqSetQuranTranslation && App.iqSetQuranTranslation(\'en\')">EN</button>' +
        '<button type="button" class="iq-quran-tint-btn' + (qTr === 'bn' ? ' active' : '') + '" onclick="App.iqSetQuranTranslation && App.iqSetQuranTranslation(\'bn\')">বাংলা</button>' +
        '<button type="button" class="iq-quran-tint-btn' + (qTr === 'both' ? ' active' : '') + '" onclick="App.iqSetQuranTranslation && App.iqSetQuranTranslation(\'both\')">EN+বাংলা</button>' +
      '</div>' +
    '</div>';
  }

  function _toArabicDigits(n) {
    return String(n == null ? '' : n).replace(/[0-9]/g, function(d) { return '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'[Number(d)]; });
  }

  function _getBookmarkAyahs() {
    const list = (typeof S === 'object' && S && Array.isArray(S.bookmarks)) ? S.bookmarks : [];
    const out = [];
    list.forEach(function(id) {
      const m = /^q:(\d+):(\d+)$/.exec(String(id || ''));
      if (m) out.push({ id: id, surah: parseInt(m[1], 10), ayah: parseInt(m[2], 10) });
    });
    return out;
  }

  function _renderBookmarkAyahsCardList(el, prefs) {
    const saved = _getBookmarkAyahs();
    const backBtn = '<button type="button" class="quran-back-btn" onclick="App.setQuranView(\'surah\')"><span class="iq-mirror-icon">◀</span> ' + window.escapeHTML(_tr('Back to Surahs', 'Back to Surahs')) + '</button>';
    if (!saved.length) {
      el.innerHTML = backBtn +
        '<div class="empty-state">' +
          '<div class="empty-state-icon">' + iqIcon('bookmark') + '</div>' +
          '<div class="empty-state-title">' + window.escapeHTML(_tr('No bookmarked ayahs yet', 'No bookmarked ayahs yet')) + '</div>' +
          '<div class="empty-state-desc">' + window.escapeHTML(_tr('Open any Surah and tap the bookmark button on any ayah to save it here.', 'Open any Surah and tap the bookmark button on any ayah to save it here.')) + '</div>' +
          '<button type="button" class="empty-state-btn" onclick="App.setQuranView(\'surah\')">' + window.escapeHTML(_tr('Browse Surahs', 'Browse Surahs')) + '</button>' +
        '</div>';
      return;
    }
    if (typeof QURAN_POOL === 'undefined') {
      el.innerHTML = '<div class="quran-loading">' + window.escapeHTML(_tr('Loading saved ayahs…', 'Loading saved ayahs…')) + '</div>';
      window.App.ensureQuranLoaded().then(() => renderQuran()).catch(() => {});
      return;
    }
    const qScript = (S && S.quranScript) || 'uthmani';
    const qTr = (S && S.quranTranslation) || 'en';
    let html = '<div class="quran-header"><h2>' + iqIcon('bookmark') + ' ' + window.escapeHTML(_tr('Bookmarked Verses', 'Bookmarked Verses')) + '</h2><div class="quran-sub iq-tabular">' + _fmtN(saved.length) + ' ' + window.escapeHTML(_tr('saved', 'saved')) + '</div></div>';
    html += '<div class="tab-bar-quran" style="display:flex;justify-content:center;gap:6px;margin:0 auto 10px;">';
    html += `<button type="button" onclick="App.setQuranView('surah')">${window.escapeHTML(_tr('Surahs', 'Surahs'))}</button>`;
    html += `<button type="button" onclick="App.setQuranView('juz')">${window.escapeHTML(_tr('Juz', 'Juz'))}</button>`;
    html += `<button type="button" class="active" onclick="App.setQuranView('bookmarks')">${iqIcon('bookmark')} ${window.escapeHTML(_tr('Bookmarks', 'Bookmarks'))} (${_fmtN(saved.length)})</button>`;
    html += '</div>';
    html += saved.map(function(item) {
      const sMeta = QURAN_SURAHS.find(x => x.n === item.surah);
      const refStr = item.surah + ':' + item.ayah;
      const v = QURAN_POOL.find(x => x.source && x.source.indexOf(refStr) !== -1 && new RegExp('(?:^|\\D)' + item.surah + ':' + item.ayah + '(?:$|\\D)').test(x.source));
      const gIdx = globalAyahOf(item.surah, item.ayah) - 1;
      const arText = v ? ((qScript === 'indopak' && window.QURAN_INDOPAK_POOL && window.QURAN_INDOPAK_POOL[gIdx]) ? window.QURAN_INDOPAK_POOL[gIdx] : v.arabic) : '';
      const bnText = (window.QURAN_BN_POOL && window.QURAN_BN_POOL[gIdx]) ? window.QURAN_BN_POOL[gIdx] : '';
      return `<div class="verse-card quran-sanctuary-card">
        <div class="verse-bmk-head">
          <button type="button" class="iq-text-btn" onclick="App.openQuranSurah(${item.surah})">${window.escapeHTML(sMeta ? sMeta.en : ('Surah ' + item.surah))} &middot; <bdi dir="ltr">${_fmtN(item.surah)}:${_fmtN(item.ayah)}</bdi></button>
        </div>
        ${arText ? `<div class="verse-arabic" dir="rtl" data-script="quran">${arText} <span class="iq-ayah-end" dir="rtl">&#x06DD;${_toArabicDigits(item.ayah)}</span></div>` : ''}
        ${v && (qTr === 'en' || qTr === 'both') ? `<div class="verse-english">${window.escapeHTML(v.english || '')}</div>` : ''}
        ${v && (qTr === 'bn' || qTr === 'both') && bnText ? `<div class="verse-english iq-script-bn" lang="bn" style="margin-top:6px;">${window.escapeHTML(bnText)}</div>` : ''}
        <div class="verse-actions">
          <button type="button" class="iq-verse-bmk-btn active" aria-pressed="true" aria-label="Remove bookmark ${refStr}" onclick="window._toggleQuranVerseBookmark(${item.surah},${item.ayah},this)">${iqIcon('bookmark')}</button>
          <button type="button" class="verse-play-btn" data-surah="${item.surah}" data-verse="${item.ayah}" onclick="App.playQuranVerse(${item.surah},${item.ayah})" aria-label="Play verse ${refStr}">▶</button>
        </div>
      </div>`;
    }).join('');
    el.innerHTML = html;
  }

  function renderQuran() {
    const el = document.getElementById('quranArea');
    if (!el || typeof QURAN_SURAHS === 'undefined') return;
    const prefs = _getQuranPrefs();
    _applyQuranSanctuaryHost(el, prefs);

    if (quranCurrentSurah !== null) {
      renderQuranSurah(el, quranCurrentSurah);
      return;
    }
    if (quranCurrentJuz !== null) {
      renderQuranJuz(el, quranCurrentJuz);
      return;
    }
    if (quranViewMode === 'bookmarks') {
      _renderBookmarkAyahsCardList(el, prefs);
      return;
    }

    const sObj = (typeof S === 'object' && S) ? S : {};
    const lastReadObj = (sObj.quranLastRead && sObj.quranLastRead.surah) ? sObj.quranLastRead : null;
    const resumeSurahNum = (lastReadObj && lastReadObj.surah) || prefs.lastSurah || 18;
    const savedBookmarks = _getBookmarkAyahs();
    const quranGoal = Math.max(5, Number(sObj.dailyChallengeGoals && sObj.dailyChallengeGoals.quranMinutes) || 20);
    const dkToday = (typeof today === 'function') ? today() : new Date().toISOString().slice(0, 10);
    const todayLog = (sObj.log && sObj.log[dkToday]) || {};
    const quranToday = Math.max(0, Number(todayLog.q) || 0);
    const minsLeft = Math.max(0, quranGoal - quranToday);
    const curStreak = Math.max(0, Number(sObj.cs) || 0);

    const worshipSwitcher = (typeof window !== 'undefined' && typeof window.getWorshipSwitcherHtml === 'function')
      ? window.getWorshipSwitcherHtml('quran')
      : '';
    let html = worshipSwitcher + '<div class="iq-quran-stitch-head iq-mushaf-plaque">' +
      '<h1 class="iq-today-title">' + window.escapeHTML(_tr('Quran & Streaks', 'Quran & Streaks')) + '</h1>' +
      '<p class="iq-today-meta iq-tabular">' + _fmtN(curStreak) + '-' + window.escapeHTML(_tr('day reading streak', 'day reading streak')) + ' &middot; ' + _fmtN(quranGoal) + ' ' + window.escapeHTML(_tr('min goal', 'min goal')) + '</p>' +
    '</div>';

    const lastS = QURAN_SURAHS.find(x => x.n === resumeSurahNum);
    if (lastS) {
      const curAy = Math.max(1, Number(lastReadObj && lastReadObj.ayah) || 1);
      const totAy = Math.max(1, Number(lastS.ay) || 1);
      const qPct = curAy <= 1 ? 0 : Math.min(100, Math.max(4, Math.round((curAy / totAy) * 100)));
      const ayahBadge = window.escapeHTML(_tr('Ayah', 'Ayah')) + ' ' + _fmtN(curAy) + '/' + _fmtN(lastS.ay);
      const footText = minsLeft > 0
        ? (_fmtN(minsLeft) + ' ' + window.escapeHTML(_tr('min left for +40 XP', 'min left for +40 XP')))
        : window.escapeHTML(_tr('Daily Quran goal complete!', 'Daily Quran goal complete!'));
      html += `<article class="iq-quran-continue-card" role="button" tabindex="0" onclick="App.openQuranSurah(${lastS.n})">
        <img class="iq-hero-banner" src="assets/stitch/hero-quran-arch.jpg" alt="" decoding="async">
        <div class="iq-qc-body">
          <div class="iq-qc-top">
            <div style="min-width:0;">
              <div class="iq-qc-eyebrow">${window.escapeHTML(_tr('In Progress', 'In Progress'))}</div>
              <div class="iq-qc-title">${window.escapeHTML(lastS.en)} <span class="iq-qc-ar">&middot; ${lastS.ar}</span></div>
            </div>
            <span class="iq-qc-ayah-pill iq-tabular">${ayahBadge}</span>
          </div>
          <div class="iq-qc-progress" aria-hidden="true"><span style="width:${qPct}%"></span></div>
          <div class="iq-qc-footer">
            <span class="iq-qc-meta iq-tabular">${footText}</span>
            <span class="iq-qc-resume-btn">${iqIcon('book-open')} <span>${window.escapeHTML(_tr('Resume', 'Resume'))}</span></span>
          </div>
        </div>
      </article>`;
    }

    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    let weekDoneCount = 0;
    const weekCells = [];
    for (let offset = 6; offset >= 0; offset--) {
      const dObj = new Date();
      dObj.setDate(dObj.getDate() - offset);
      const dk = (typeof today === 'function') ? today(dObj) : dObj.toISOString().slice(0, 10);
      const dLog = (sObj.log && sObj.log[dk]) || null;
      const pCount = dLog && dLog.p ? Object.values(dLog.p).filter(Boolean).length : 0;
      const qRead = dLog ? ((Number(dLog.q) || 0) > 0 || !!(dLog.d && dLog.d.quran)) : false;
      const doneDay = qRead || pCount > 0;
      if (doneDay) weekDoneCount++;
      const isTodayCell = offset === 0;
      const lbl = dayLetters[dObj.getDay()];
      let tokenHtml = '';
      if (doneDay) {
        tokenHtml = `<span class="iq-qw-token is-flame">${iqIcon('flame')}</span>`;
      } else if (isTodayCell) {
        tokenHtml = `<span class="iq-qw-token is-today iq-tabular">${_fmtN(Math.max(1, curStreak))}</span>`;
      } else {
        tokenHtml = `<span class="iq-qw-token is-empty">${iqIcon('clock')}</span>`;
      }
      weekCells.push(`<div class="iq-qw-day">${tokenHtml}<span class="iq-qw-lbl${isTodayCell ? ' is-today' : ''}">${lbl}</span></div>`);
    }
    html += `<section class="iq-quran-week-card" aria-label="${window.escapeHTML(_tr('This Week', 'This Week'))}">
      <div class="iq-qw-head">
        <h2 class="iq-qw-title">${window.escapeHTML(_tr('This Week', 'This Week'))}</h2>
        <span class="iq-qw-pill iq-tabular">${_fmtN(weekDoneCount)}/${_fmtN(7)} ${window.escapeHTML(_tr('Days', 'Days'))}</span>
      </div>
      <div class="iq-qw-grid">${weekCells.join('')}</div>
    </section>`;

    html += _renderKhatamCard();
    html += '<div class="tab-bar-quran" style="display:flex;justify-content:center;gap:6px;margin:0 auto 10px;flex-wrap:wrap;">';
    html += `<button type="button" class="${quranViewMode==='surah'?'active':''}" onclick="App.setQuranView('surah')">${window.escapeHTML(_tr('Surahs', 'Surahs'))}</button>`;
    html += `<button type="button" class="${quranViewMode==='juz'?'active':''}" onclick="App.setQuranView('juz')">${window.escapeHTML(_tr('Juz', 'Juz'))}</button>`;
    html += `<button type="button" class="${quranViewMode==='bookmarks'?'active':''}" onclick="App.setQuranView('bookmarks')">${iqIcon('bookmark')} ${window.escapeHTML(_tr('Bookmarks', 'Bookmarks'))}${savedBookmarks.length ? ' (' + _fmtN(savedBookmarks.length) + ')' : ''}</button>`;
    html += '</div>';
    html += '<div style="display:flex;justify-content:center;width:100%;margin-bottom:10px;"><input class="quran-search" style="max-width:560px;" placeholder="' + window.escapeHTML(_tr('Search surah name...', 'Search surah name...')) + '" oninput="App.quranSearchFilter(this.value)"></div>';

    if (quranViewMode === 'juz') {
      html += '<div class="juz-grid">';
      QURAN_JUZ.forEach(j => {
        html += `<div class="juz-card" onclick="App.openQuranJuz(${j.n})"><div style="font-weight:700;color:var(--accent-dark);">${window.escapeHTML(_tr('Juz', 'Juz'))} ${_fmtN(j.n)}</div><div style="font-size:0.72rem;color:var(--text2);margin-top:3px;">${j.name}</div></div>`;
      });
      html += '</div>';
    } else {
      const filtered = QURAN_SURAHS.filter(s => !quranSearchTerm || s.en.toLowerCase().includes(quranSearchTerm.toLowerCase()) || s.ar.includes(quranSearchTerm));
      html += '<div class="surah-grid">';
      filtered.forEach(s => {
        html += `<div class="surah-card" onclick="App.openQuranSurah(${s.n})">
          <div class="surah-num iq-tabular">#${_fmtN(s.n)}</div>
          <div class="surah-name-ar">${s.ar}</div>
          <div class="surah-name-en">${s.en}</div>
          <div class="surah-meta iq-tabular">${_fmtN(s.ay)} ${window.escapeHTML(_tr('verses', 'verses'))} &middot; ${window.escapeHTML(_tr(s.type, s.type))}</div>
        </div>`;
      });
      html += '</div>';
    }
    el.innerHTML = html;
  }

  function renderQuranSurah(el, surahNum) {
    const prefs = _getQuranPrefs();
    _applyQuranSanctuaryHost(el, prefs);
    const needIndo = (S && S.quranScript === 'indopak' && typeof window.QURAN_INDOPAK_POOL === 'undefined');
    const needBn = (S && (S.quranTranslation === 'bn' || S.quranTranslation === 'both') && typeof window.QURAN_BN_POOL === 'undefined');
    if (typeof QURAN_POOL === 'undefined' || needIndo || needBn) {
      el.innerHTML = '<div class="quran-loading">' + window.escapeHTML(_tr('Loading Quran script & translation…', 'Loading Quran script & translation…')) + '</div>';
      const jobs = [window.App.ensureQuranLoaded()];
      if (needIndo && window.App.ensureQuranIndoPakLoaded) jobs.push(window.App.ensureQuranIndoPakLoaded());
      if (needBn && window.App.ensureQuranBanglaLoaded) jobs.push(window.App.ensureQuranBanglaLoaded());
      Promise.all(jobs)
        .then(() => renderQuranSurah(el, surahNum))
        .catch(() => { el.innerHTML = '<div class="quran-loading">Couldn\'t load verses — check your local files or connection and retry.</div>'; });
      return;
    }
    const s = QURAN_SURAHS.find(x => x.n === surahNum);
    if (!s) { quranCurrentSurah = null; renderQuran(); return; }
    const qScript = (S && S.quranScript) || 'uthmani';
    const qTr = (S && S.quranTranslation) || 'en';
    const isOffline = (typeof navigator !== 'undefined' && navigator.onLine === false);
    let html = '<button type="button" class="quran-back-btn" onclick="App.quranBack()"><span class="iq-mirror-icon">◀</span> ' + window.escapeHTML(_tr('Back to Surahs', 'Back to Surahs')) + '</button>';
    html += `<div class="quran-header iq-mushaf-plaque"><h2>${s.ar}</h2><div style="font-family:var(--iq-font-quran);font-size:1.3rem;color:var(--accent-dark);margin:4px 0;">${s.en}</div><div class="quran-sub iq-tabular">${_fmtN(s.ay)} ${window.escapeHTML(_tr('verses', 'verses'))} &middot; ${window.escapeHTML(_tr(s.type, s.type))}</div></div>`;
    html += `<div style="display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0 12px;"><button type="button" id="surahPlayBtn" class="surah-play-btn" style="min-height:44px;" onclick="App.playSurah(${surahNum})">&#9654; ${window.escapeHTML(_tr('Play Surah', 'Play Surah'))}</button><button type="button" class="surah-log-btn" style="min-height:44px;" onclick="window.logQuranMinutes && window.logQuranMinutes(5)"><bdi dir="ltr">+5m</bdi> ${window.escapeHTML(_tr('Read', 'Read'))}</button></div>`;
    if (isOffline) html += '<div class="iq-setting-sub" style="text-align:center;">Offline mode: complete Arabic &amp; translation text available offline; audio recitation requires internet connection.</div>';
    const verses = QURAN_POOL.filter(v => {
      if (!v.source) return false;
      const m = v.source.match(/(\d+):(\d+)/);
      return m && parseInt(m[1]) === surahNum;
    });
    if (surahNum !== 1 && surahNum !== 9) {
      html += `<div class="iq-bismillah-banner" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>`;
    }
    if (verses.length === 0) {
      html += `<div class="quran-loading">No local verses available for this surah. ${s.ay} verses total.</div>`;
    } else {
      verses.forEach(v => {
        const m = v.source.match(/(\d+):(\d+)/);
        const vNum = m ? parseInt(m[2], 10) : 1;
        const gIdx = globalAyahOf(surahNum, vNum) - 1;
        const arText = (qScript === 'indopak' && window.QURAN_INDOPAK_POOL && window.QURAN_INDOPAK_POOL[gIdx]) ? window.QURAN_INDOPAK_POOL[gIdx] : v.arabic;
        const bnText = (window.QURAN_BN_POOL && window.QURAN_BN_POOL[gIdx]) ? window.QURAN_BN_POOL[gIdx] : '';
        const bmkId = 'q:' + surahNum + ':' + vNum;
        const isSaved = (typeof S === 'object' && S && Array.isArray(S.bookmarks)) ? S.bookmarks.indexOf(bmkId) !== -1 : false;
        html += `<div class="verse-card quran-sanctuary-card">
          <div class="verse-num">${_fmtN(vNum)}</div>
          <div class="verse-arabic" dir="rtl" data-script="quran">${arText} <span class="iq-ayah-end" dir="rtl">&#x06DD;${_toArabicDigits(vNum)}</span></div>
          ${v.roman ? `<div style="font-size:0.85rem;color:var(--text2);font-style:italic;margin:6px 0;line-height:1.5;">${window.escapeHTML(v.roman)}</div>` : ''}
          ${(qTr === 'en' || qTr === 'both') ? `<div class="verse-english">${window.escapeHTML(v.english || '')}</div>` : ''}
          ${(qTr === 'bn' || qTr === 'both') && bnText ? `<div class="verse-english iq-script-bn" lang="bn" style="margin-top:6px;">${window.escapeHTML(bnText)}</div>` : ''}
          <div class="verse-actions">
            <button type="button" class="iq-verse-bmk-btn${isSaved ? ' active' : ''}" aria-pressed="${isSaved ? 'true' : 'false'}" aria-label="Bookmark verse ${surahNum}:${vNum}" onclick="window._toggleQuranVerseBookmark(${surahNum},${vNum},this)">${iqIcon('bookmark')}</button>
            <button type="button" class="verse-play-btn" data-surah="${surahNum}" data-verse="${vNum}" onclick="App.playQuranVerse(${surahNum},${vNum})" aria-label="Play verse ${vNum}">▶</button>
          </div>
        </div>`;
      });
    }
    html += '<div class="iq-attribution-card" style="font-size:0.78rem;">Sources: Arabic Uthmani (Tanzil / KFGQPC), Indo-Pak (Quran.com), English (Saheeh International), Bangla (Taisirul Quran). <button type="button" class="iq-text-btn" style="padding:2px 6px;min-height:32px;" onclick="App.openContentErrorModal && App.openContentErrorModal(\'Surah ' + surahNum + '\')">Report text issue</button></div>';
    el.innerHTML = html;
    updateAudioButtons();
    updateSurahButton();
  }

  function renderQuranJuz(el, juzNum) {
    const prefs = _getQuranPrefs();
    _applyQuranSanctuaryHost(el, prefs);
    const needIndoJ = (S && S.quranScript === 'indopak' && typeof window.QURAN_INDOPAK_POOL === 'undefined');
    const needBnJ = (S && (S.quranTranslation === 'bn' || S.quranTranslation === 'both') && typeof window.QURAN_BN_POOL === 'undefined');
    if (typeof QURAN_POOL === 'undefined' || needIndoJ || needBnJ) {
      el.innerHTML = '<div class="quran-loading">Loading Quran Juz…</div>';
      const jobs = [window.App.ensureQuranLoaded()];
      if (needIndoJ && window.App.ensureQuranIndoPakLoaded) jobs.push(window.App.ensureQuranIndoPakLoaded());
      if (needBnJ && window.App.ensureQuranBanglaLoaded) jobs.push(window.App.ensureQuranBanglaLoaded());
      Promise.all(jobs)
        .then(() => renderQuranJuz(el, juzNum))
        .catch(() => { el.innerHTML = '<div class="quran-loading">Couldn\'t load verses — check your connection and retry.</div>'; });
      return;
    }
    const startG = juzBegin(juzNum), endG = juzEnd(juzNum);
    if (startG === null || endG === null) { quranCurrentJuz = null; renderQuran(); return; }
    const startS = findSurahByAyah(startG);
    const endS = findSurahByAyah(endG);
    const j = QURAN_JUZ.find(x => x.n === juzNum);
    const firstLocal = startG - globalAyahOf(startS.n, 1) + 1;
    const lastLocal = endG - globalAyahOf(endS.n, 1) + 1;
    const verseCount = endG - startG + 1;

    let html = '<button type="button" class="quran-back-btn" onclick="App.quranBack()"><span class="iq-mirror-icon">◀</span> ' + window.escapeHTML(_tr('Back to Juzes', 'Back to Juzes')) + '</button>';
    html += `<div class="quran-header iq-mushaf-plaque"><h2>${window.escapeHTML(_tr('Juz', 'Juz'))} ${_fmtN(juzNum)} &middot; ${j ? j.name : ''}</h2><div style="font-family:var(--iq-font-quran);font-size:1.2rem;color:var(--accent-dark);margin:4px 0;">${startS.en} <span class="iq-mirror-icon">&rarr;</span> ${endS.en}</div><div class="quran-sub iq-tabular"><bdi dir="ltr">${_fmtN(startS.n)}:${_fmtN(firstLocal)}</bdi> &middot; <bdi dir="ltr">${_fmtN(endS.n)}:${_fmtN(lastLocal)}</bdi> &middot; ${_fmtN(verseCount)} ${window.escapeHTML(_tr('verses', 'verses'))}</div></div>`;
    html += `<div style="display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0 12px;"><button type="button" id="juzPlayBtn" class="surah-play-btn" style="min-height:44px;" onclick="App.playJuz(${juzNum})">&#9654; ${window.escapeHTML(_tr('Play Juz', 'Play Juz'))}</button><button type="button" class="surah-log-btn" style="min-height:44px;" onclick="window.logQuranMinutes && window.logQuranMinutes(5)"><bdi dir="ltr">+5m</bdi> ${window.escapeHTML(_tr('Read', 'Read'))}</button></div>`;
    if (startS.n !== 1) { html += `<div class="iq-bismillah-banner" dir="rtl">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>`; }

    const verses = [];
    QURAN_POOL.forEach(v => {
      if (!v.source) return;
      const m = v.source.match(/(\d+):(\d+)/);
      if (!m) return;
      const surah = parseInt(m[1]), ayah = parseInt(m[2]);
      const g = globalAyahOf(surah, ayah);
      if (g >= startG && g <= endG) verses.push({ v, surah, ayah });
    });
    verses.sort((a, b) => (globalAyahOf(a.surah, a.ayah) - globalAyahOf(b.surah, b.ayah)));

    if (verses.length === 0) {
      html += `<div class="quran-loading">No local verses available for Juz ${juzNum}.</div>`;
    } else {
      const qScriptJ = (S && S.quranScript) || 'uthmani';
      const qTrJ = (S && S.quranTranslation) || 'en';
      verses.forEach(({ v, surah, ayah }) => {
        const gIdx = globalAyahOf(surah, ayah) - 1;
        const arText = (qScriptJ === 'indopak' && window.QURAN_INDOPAK_POOL && window.QURAN_INDOPAK_POOL[gIdx]) ? window.QURAN_INDOPAK_POOL[gIdx] : v.arabic;
        const bnText = (window.QURAN_BN_POOL && window.QURAN_BN_POOL[gIdx]) ? window.QURAN_BN_POOL[gIdx] : '';
        const bmkId = 'q:' + surah + ':' + ayah;
        const isSaved = (typeof S === 'object' && S && Array.isArray(S.bookmarks)) ? S.bookmarks.indexOf(bmkId) !== -1 : false;
        html += `<div class="verse-card quran-sanctuary-card">
          <div class="verse-num">${_fmtN(surah)}:${_fmtN(ayah)}</div>
          <div class="verse-arabic" dir="rtl" data-script="quran">${arText} <span class="iq-ayah-end" dir="rtl">&#x06DD;${_toArabicDigits(ayah)}</span></div>
          ${v.roman ? `<div style="font-size:0.85rem;color:var(--text2);font-style:italic;margin:6px 0;line-height:1.5;">${window.escapeHTML(v.roman)}</div>` : ''}
          ${(qTrJ === 'en' || qTrJ === 'both') ? `<div class="verse-english">${window.escapeHTML(v.english || '')}</div>` : ''}
          ${(qTrJ === 'bn' || qTrJ === 'both') && bnText ? `<div class="verse-english iq-script-bn" lang="bn" style="margin-top:6px;">${window.escapeHTML(bnText)}</div>` : ''}
          <div class="verse-actions">
            <button type="button" class="iq-verse-bmk-btn${isSaved ? ' active' : ''}" aria-pressed="${isSaved ? 'true' : 'false'}" aria-label="Bookmark verse ${surah}:${ayah}" onclick="window._toggleQuranVerseBookmark(${surah},${ayah},this)">${iqIcon('bookmark')}</button>
            <button type="button" class="verse-play-btn" data-surah="${surah}" data-verse="${ayah}" onclick="App.playQuranVerse(${surah},${ayah})" aria-label="Play verse ${surah}:${ayah}">▶</button>
          </div>
        </div>`;
      });
      html += '<div class="iq-attribution-card" style="font-size:0.78rem;">Sources: Arabic Uthmani (Tanzil / KFGQPC), Indo-Pak (Quran.com), English (Saheeh International), Bangla (Taisirul Quran). <button type="button" class="iq-text-btn" style="padding:2px 6px;min-height:32px;" onclick="App.openContentErrorModal && App.openContentErrorModal(\'Juz ' + juzNum + '\')">Report text issue</button></div>';
    }
    el.innerHTML = html;
    updateAudioButtons();
    updateJuzButton();
  }

  function setTafsirEdition(id) {
    S.tafsirEdition = id;
    saveState();
    renderQuran();
  }

  function setQuranView(mode) { quranViewMode = mode; quranSearchTerm = ''; renderQuran(); }
  var _quranSearchDebounce = null;
  function quranSearchFilter(term) {
    quranSearchTerm = term;
    clearTimeout(_quranSearchDebounce);
    _quranSearchDebounce = setTimeout(function() { renderQuran(); }, 200);
  }
  function openQuranSurah(num) {
    quranCurrentSurah = num;
    quranCurrentJuz = null;
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      try { history.pushState({ subview: 'quran', surah: num }, ''); } catch (e) {}
    }
    if (Number.isInteger(num) && num >= 1 && num <= 114) {
      _saveQuranPrefs({ lastSurah: num });
      if (typeof S === 'object' && S) {
        S.quranLastRead = { surah: num, ayah: (S.quranLastRead && S.quranLastRead.surah === num && S.quranLastRead.ayah) || 1 };
        if (typeof saveState === 'function') saveState();
      }
    }
    renderQuran();
  }
  function quranBack() { quranCurrentSurah = null; quranCurrentJuz = null; renderQuran(); }
  function openQuranJuz(juzNum) {
    quranCurrentJuz = juzNum;
    quranCurrentSurah = null;
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      try { history.pushState({ subview: 'quran', juz: juzNum }, ''); } catch (e) {}
    }
    renderQuran();
  }
  window._isQuranSubViewOpen = () => quranCurrentSurah !== null || quranCurrentJuz !== null;

  function globalAyahOf(surah, ayah) {
    let cum = 0;
    for (let i = 0; i < surah - 1; i++) cum += QURAN_SURAHS[i].ay;
    return cum + ayah;
  }
  function juzBegin(juzNum) {
    const j = QURAN_JUZ.find(x => x.n === juzNum);
    return j ? j.start : null;
  }
  function juzEnd(juzNum) {
    if (juzNum === 30) return 6236;
    const next = QURAN_JUZ.find(x => x.n === juzNum + 1);
    return next ? next.start - 1 : null;
  }
  function findSurahByAyah(ayahNum) {
    let cumulative = 0;
    for (const s of QURAN_SURAHS) {
      cumulative += s.ay;
      if (cumulative >= ayahNum) return s;
    }
    return QURAN_SURAHS[QURAN_SURAHS.length - 1];
  }

  // -------------------------------------------------------
  // WINDOW EXPORTS
  // -------------------------------------------------------
  window.renderQuran = renderQuran;
  window.setQuranView = setQuranView;
  window.quranSearchFilter = quranSearchFilter;
  window.openQuranSurah = openQuranSurah;
  window.quranBack = quranBack;
  window.openQuranJuz = openQuranJuz;
  window.adjustQuranFont = adjustQuranFont;
  window.setQuranTint = setQuranTint;
  window.setTafsirEdition = setTafsirEdition;
  window.playQuranVerse = playQuranVerse;
  window.playSurah = playSurah;
  window.stopSurah = stopSurah;
  window.playJuz = playJuz;
  window.updateJuzButton = updateJuzButton;
  window.setQuranReciter = setQuranReciter;
  // Used by the Settings hub in core/dynamic.js (renderSettingsHubHtml).
  window._renderQuranSanctuaryBar = _renderQuranSanctuaryBar;
  window._getQuranPrefs = _getQuranPrefs;
})();
