(function() {
  function escapeSearchText(value) {
    return window.escapeHTML(value);
  }

  function fuzzyMatch(query, text) {
    if (!query || text == null) return false;
    query = String(query).toLowerCase();
    text = String(text).toLowerCase();
    if (text.includes(query)) return true;
    let qi = 0;
    for (let ti = 0; ti < text.length && qi < query.length; ti++) {
      if (text[ti] === query[qi]) qi++;
    }
    return qi === query.length;
  }

  function matchScore(query, text) {
    if (!query || text == null) return 0;
    const q = String(query).toLowerCase().trim();
    const s = String(text).toLowerCase();
    if (!q || !s) return 0;
    if (s === q) return 4;
    if (s.startsWith(q)) return 3;
    if (s.includes(q)) return 2;
    return fuzzyMatch(q, s) ? 1 : 0;
  }

  const QUICK_DESTINATIONS = [
    { label: 'Prayer Times & Qibla Compass', keywords: 'prayer times qibla compass adhan countdown', section: 'Quick Jump', action: 'qibla' },
    { label: 'Quick Guide & Interactive Tour', keywords: 'guide help tour walkthrough map', section: 'Quick Jump', action: 'guide' },
    { label: 'Daily Quests & 40-Day Journeys', keywords: 'quests journeys streaks level rank', section: 'Quick Jump', tab: 'journeys' },
    { label: 'Dhikr & Tasbih Counter', keywords: 'dhikr tasbih counter subhanallah alhamdulillah istighfar', section: 'Quick Jump', tab: 'dhikr' },
    { label: 'Morning Adhkar', keywords: 'morning adhkar fajr fortress ayat kursi', section: 'Quick Jump', tab: 'morning' },
    { label: 'Evening Adhkar', keywords: 'evening adhkar maghrib night protection', section: 'Quick Jump', tab: 'evening' },
    { label: 'Daily Duas', keywords: 'daily duas supplications hisn muslim', section: 'Quick Jump', tab: 'duas' },
    { label: 'Situational Duas', keywords: 'situational duas anxiety travel sleep rain', section: 'Quick Jump', tab: 'situational' },
    { label: 'Quran Reader & Khatam Planner', keywords: 'quran surah juz khatam recitation audio', section: 'Quick Jump', tab: 'quran' },
    { label: 'Hadith Collections (Bukhari, Muslim, Nawawi)', keywords: 'hadith bukhari muslim nawawi', section: 'Quick Jump', tab: 'hadith' },
    { label: 'Fasting Tracker (Sawm)', keywords: 'fasting sawm ramadan monday thursday white days', section: 'Quick Jump', tab: 'fasting' },
    { label: 'Tafsir Ibn Kathir', keywords: 'tafsir ibn kathir commentary explanation', section: 'Quick Jump', tab: 'tafsir' },
    { label: 'Trophy Cabinet & Badges', keywords: 'badges trophies achievements medals', section: 'Quick Jump', tab: 'trophies' },
    { label: 'Analytics & Weekly Consistency', keywords: 'analytics stats charts weekly trends', section: 'Quick Jump', tab: 'stats' },
    { label: 'Settings, Theme, Language & Cloud Sync', keywords: 'settings theme dark oled bangla arabic cloud sync backup pin', section: 'Quick Jump', tab: 'settings' }
  ];

  const SEARCH_POOLS = [
    { var: 'DUA_POOL', cat: 'Duas', tab: 'duas', fields: ['english','desc','text','title'] },
    { var: 'SUNNAH_POOL', cat: 'Sunnah', tab: 'sunnahs', fields: ['english','desc','text','title','cat'] },
    { var: 'DHIKR_POOL', cat: 'Dhikr', tab: 'dhikr', fields: ['english','desc','text','roman'] },
    { var: 'TAFSIR_POOL', cat: 'Tafsir', tab: 'tafsir', fields: ['title','desc','text','english'] },
    { var: 'STORIES', cat: 'Stories', tab: 'stories', fields: ['title','desc','text','english'] },
    { var: 'NAMES', cat: 'Names of Allah', tab: 'allah_names', fields: ['name','english','desc'] },
    { var: 'HADITHS', cat: 'Hadith', tab: 'hadith', fields: ['text','desc','english','source'] },
    { var: 'INSPIRATIONS_POOL', cat: 'Inspirations', tab: 'character-path', fields: ['text','desc','english'] },
    { var: 'SINS_POOL', cat: 'Sins', tab: 'vices-return', fields: ['title','desc','text'] },
    { var: 'FINANCE_POOL', cat: 'Giving & Zakat', tab: 'charity', fields: ['title','desc'] },
    { var: 'FAMILY_POOL', cat: 'Family', tab: 'family-life', fields: ['title','desc','text'] },
    { var: 'HEART_POOL', cat: 'Heart', tab: 'vices-return', fields: ['title','desc','text','english'] },
    { var: 'REPENTANCE_POOL', cat: 'Repentance', tab: 'vices-return', fields: ['title','desc','text'] },
    { var: 'SAHABA_POOL', cat: 'Sahaba', tab: 'sahaba', fields: ['title','desc','name'] },
    { var: 'SEERAH_POOL', cat: 'Seerah', tab: 'seerah', fields: ['title','desc','text'] },
    { var: 'MANNERS_POOL', cat: 'Manners', tab: 'character-path', fields: ['title','desc','text'] },
    { var: 'AQEEDAH_POOL', cat: 'Creed', tab: 'aqeedah', fields: ['title','desc','text'] },
    { var: 'HEALTH_POOL', cat: 'Health', tab: 'wellness', fields: ['title','desc','text'] },
    { var: 'UMMAH_POOL', cat: 'Ummah', tab: 'community', fields: ['title','desc','text'] },
    { var: 'HAJJ_POOL', cat: 'Hajj', tab: 'worship-rulings', fields: ['title','desc','text'] },
    { var: 'AKHIRAH_POOL', cat: 'Hereafter', tab: 'akhirah', fields: ['title','desc','text'] },
    { var: 'PROPHETS_POOL', cat: 'Prophets', tab: 'prophets', fields: ['title','desc','name'] },
    { var: 'WOMEN_POOL', cat: 'Women', tab: 'women', fields: ['title','desc','name'] },
    { var: 'KNOWLEDGE_POOL', cat: 'Knowledge', tab: 'character-path', fields: ['title','desc','text'] },
    { var: 'JUMUAH_POOL', cat: "Jumu'ah", tab: 'jumuah', fields: ['title','desc','text'] },
    { var: 'MARRIAGE_POOL', cat: 'Marriage', tab: 'family-life', fields: ['title','desc','text'] },
    { var: 'WUDU_POOL', cat: 'Wudu', tab: 'wudu', fields: ['title','desc','text'] },
    { var: 'SCHOLARS_POOL', cat: 'Scholars', tab: 'scholars_names', fields: ['title','desc','name'] },
    { var: 'PATIENCE_POOL', cat: 'Patience', tab: 'virtues', fields: ['title','desc','text'] },
    { var: 'COMMUNITY_POOL', cat: 'Community', tab: 'community', fields: ['title','desc','text'] },
    { var: 'FIQH_POOL', cat: 'Fiqh', tab: 'fiqh', fields: ['title','desc','text'] },
    { var: 'TAWAKKUL_POOL', cat: 'Tawakkul', tab: 'virtues', fields: ['title','desc','text'] },
    { var: 'IKHLAS_POOL', cat: 'Ikhlas', tab: 'virtues', fields: ['title','desc','text'] },
    { var: 'ZUHD_POOL', cat: 'Zuhd', tab: 'character-path', fields: ['title','desc','text'] },
    { var: 'JANNAH_POOL', cat: 'Jannah', tab: 'jannah', fields: ['title','desc','text'] },
    { var: 'JAHANNAM_POOL', cat: 'Jahannam', tab: 'jahannam', fields: ['title','desc','text'] },
    { var: 'GRAVE_POOL', cat: 'Grave', tab: 'grave', fields: ['title','desc','text'] },
    { var: 'SIGNS_POOL', cat: 'Signs', tab: 'signs', fields: ['title','desc','text'] },
    { var: 'PARENTING_POOL', cat: 'Parenting', tab: 'family-life', fields: ['title','desc','text'] },
    { var: 'TIBB_POOL', cat: 'Tibb', tab: 'wellness', fields: ['title','desc','text'] },
    { var: 'NEIGHBORS_POOL', cat: 'Neighbors', tab: 'community', fields: ['title','desc','text'] }
  ];

  function searchAll(term) {
    const q = String(term || '').trim();
    if (!q || q.length < 2) return [];

    const candidates = [];
    const seen = new Set();

    // 1. Quick jump destinations (substring/prefix match only to avoid noise)
    const qLow = q.toLowerCase();
    for (const dest of QUICK_DESTINATIONS) {
      const hay = (dest.label + ' ' + dest.keywords).toLowerCase();
      if (hay.includes(qLow)) {
        const sc = dest.label.toLowerCase().startsWith(qLow) ? 4 : 3;
        candidates.push({
          text: dest.label,
          section: dest.section,
          tab: dest.tab || 'today',
          action: dest.action || null,
          _score: sc
        });
      }
    }

    // 2. Quran Surahs (if metadata loaded)
    const surahs = (typeof window !== 'undefined' && Array.isArray(window.QURAN_SURAH_META))
      ? window.QURAN_SURAH_META
      : (typeof QURAN_SURAH_META !== 'undefined' && Array.isArray(QURAN_SURAH_META) ? QURAN_SURAH_META : []);
    let surahHits = 0;
    for (let si = 0; si < surahs.length && surahHits < 4; si++) {
      const s = surahs[si];
      if (!s) continue;
      const num = s.n || s.number || (si + 1);
      const label = (s.en || s.name || s.englishName || '') + (s.meaning ? ' — ' + s.meaning : '');
      const hay = (num + ' ' + label + ' ' + (s.ar || s.arabic || '')).toLowerCase();
      if (hay.includes(qLow)) {
        surahHits++;
        candidates.push({
          text: 'Surah ' + num + ': ' + label.slice(0, 88),
          section: 'Quran Surahs',
          tab: 'quran',
          surahNum: num,
          _score: (s.en || s.name || '').toLowerCase().includes(qLow) ? 3.5 : 2.5
        });
      }
    }

    // 3. Content pools (fair per-category cap so one pool never hogs all 20 results)
    for (const { var: varName, cat, tab, fields } of SEARCH_POOLS) {
      const pool = typeof window[varName] !== 'undefined' && Array.isArray(window[varName]) ? window[varName] : [];
      if (!pool.length) continue;
      let poolHits = [];
      for (const item of pool) {
        if (typeof item === 'string') {
          const sc = matchScore(q, item);
          if (sc > 0) poolHits.push({ text: item.slice(0, 100), section: cat, tab, _score: sc });
          continue;
        }
        if (!item || typeof item !== 'object') continue;
        let best = 0;
        let matchedVal = '';
        for (const f of fields) {
          if (item[f]) {
            const sc = matchScore(q, item[f]);
            if (sc > best) {
              best = sc;
              matchedVal = String(item[f]);
            }
          }
        }
        if (best > 0) {
          const label = String(item.title || item.name || matchedVal).slice(0, 100);
          poolHits.push({ text: label, section: cat, tab, _score: best });
        }
      }
      if (poolHits.length) {
        poolHits.sort((a, b) => b._score - a._score);
        // Prefer real substring matches when available in this pool
        const strong = poolHits.filter(h => h._score >= 2);
        const picked = (strong.length ? strong : poolHits).slice(0, 4);
        for (const h of picked) {
          const key = h.section + '|' + h.text;
          if (!seen.has(key)) {
            seen.add(key);
            candidates.push(h);
          }
        }
      }
    }

    candidates.sort((a, b) => b._score - a._score);
    // If we have strong substring matches anywhere, drop weak 1-point fuzzy noise
    const hasStrong = candidates.some(c => c._score >= 2);
    const finalList = (hasStrong ? candidates.filter(c => c._score >= 2) : candidates).slice(0, 20);
    return finalList.map(({ text, section, tab, action, surahNum }) => {
      const out = { text, section, tab };
      if (action) out.action = action;
      if (surahNum) out.surahNum = surahNum;
      return out;
    });
  }

  let _debounce = null;
  let _recent = [];

  function init() {
    if (init._done) return;
    const input = document.querySelector('.global-search');
    const box = document.getElementById('globalSearchResults');
    if (!input || !box) return;
    init._done = true;

    const clearBtn = input.parentElement ? input.parentElement.querySelector('.global-search-clear') : null;

    function updateClear() {
      if (!clearBtn) return;
      const hasVal = input.value.length > 0;
      clearBtn.classList.toggle('visible', hasVal);
      clearBtn.style.display = hasVal ? 'inline-flex' : 'none';
    }
    updateClear();

    input.addEventListener('input', function() {
      updateClear();
      clearTimeout(_debounce);
      _debounce = setTimeout(() => showResults(this.value, box), 160);
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', function() {
        input.value = '';
        updateClear();
        box.classList.remove('show');
        box.innerHTML = '';
        input.focus();
      });
    }

    input.addEventListener('keydown', function(e) {
      const items = box.querySelectorAll('.gs-item.gs-result, .gs-item.gs-recent');
      const active = box.querySelector('.gs-item.active');
      let idx = active ? Array.from(items).indexOf(active) : -1;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!items.length) return;
        idx = idx < items.length - 1 ? idx + 1 : 0;
        setActive(items, idx);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        idx = idx > 0 ? idx - 1 : items.length - 1;
        setActive(items, idx);
      } else if (e.key === 'Enter') {
        if (active) {
          e.preventDefault();
          active.click();
        } else if (items.length) {
          e.preventDefault();
          items[0].click();
        }
      } else if (e.key === 'Escape') {
        box.classList.remove('show');
        input.blur();
      }
    });

    input.addEventListener('focus', function() { updateClear(); if (this.value.trim().length >= 2) showResults(this.value, box); });

    document.addEventListener('click', function(e) {
      if (!input.contains(e.target) && !box.contains(e.target) && (!clearBtn || !clearBtn.contains(e.target))) {
        box.classList.remove('show');
      }
    });
  }

  function setActive(items, idx) {
    items.forEach((el, i) => {
      const isAct = i === idx;
      el.classList.toggle('active', isAct);
      if (isAct && typeof el.scrollIntoView === 'function') {
        try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {}
      }
    });
  }

  let _searchPoolsLoaded = false;
  function showResults(term, box) {
    term = String(term || '').trim();
    if (!term || term.length < 2) { box.classList.remove('show'); box.innerHTML = ''; return; }
    if (!_searchPoolsLoaded && typeof window.ensureAllSearchPoolsLoaded === 'function') {
      _searchPoolsLoaded = true;
      window.ensureAllSearchPoolsLoaded().then(function() {
        const inp = document.querySelector('.global-search');
        if (inp && inp.value.trim().length >= 2) showResults(inp.value, box);
      }).catch(function() {
        _searchPoolsLoaded = false;
      });
    }
    const results = searchAll(term);
    if (!results.length) {
      box.innerHTML = `<div class="gs-item gs-empty">No results for "${escapeSearchText(term)}"</div>`;
      box.classList.add('show');
      return;
    }

    saveRecent(term);
    const recentFiltered = _recent.filter(r => r !== term).slice(0, 3);
    const recentHtml = recentFiltered.length
      ? `<div class="gs-section">Recent</div>${recentFiltered.map((r, i) => `<button type="button" class="gs-item gs-recent" data-recent-index="${i}" aria-label="Search for ${escapeSearchText(r)}">${iqIcon('clock')} ${escapeSearchText(r)}</button>`).join('')}`
      : '';

    let html = recentHtml;
    const grouped = {};
    for (const r of results) { (grouped[r.section] = grouped[r.section] || []).push(r); }
    for (const [section, items] of Object.entries(grouped)) {
      html += `<div class="gs-section">${escapeSearchText(section)}</div>`;
      for (const r of items) {
        const resultIndex = results.indexOf(r);
        html += `<button type="button" class="gs-item gs-result" data-result-index="${resultIndex}">${escapeSearchText(r.text)}</button>`;
      }
    }
    box.innerHTML = html;
    box.querySelectorAll('.gs-recent').forEach(function(item) {
      item.addEventListener('click', function() {
        const input = document.querySelector('.global-search');
        const pickedTerm = recentFiltered[Number(item.dataset.recentIndex)];
        if (!input || typeof pickedTerm !== 'string') return;
        input.value = pickedTerm;
        input.dispatchEvent(new Event('input'));
      });
    });
    box.querySelectorAll('.gs-result').forEach(function(item) {
      item.addEventListener('click', function() {
        const result = results[Number(item.dataset.resultIndex)];
        if (!result) return;
        box.classList.remove('show');
        if (result.action === 'qibla' && typeof window.openPrayerQiblaSheet === 'function') {
          window.openPrayerQiblaSheet();
        } else if (result.action === 'guide' && typeof window.openQuickGuide === 'function') {
          window.openQuickGuide();
        } else {
          if (typeof App !== 'undefined' && App && typeof App.activateTab === 'function') {
            App.activateTab(result.tab);
          }
          if (result.surahNum && typeof window.iqOpenSurah === 'function') {
            setTimeout(function() { window.iqOpenSurah(result.surahNum); }, 80);
          }
        }
      });
    });
    box.classList.add('show');
  }

  function saveRecent(term) {
    _recent = _recent.filter(r => r !== term);
    _recent.unshift(term);
    if (_recent.length > 5) _recent = _recent.slice(0, 5);
  }

  window.searchAll = searchAll;
  window.initSearch = init;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function() { init(); });
    else init();
  }
})();
