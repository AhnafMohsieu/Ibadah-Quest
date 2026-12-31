(function() {
  var _activeCat = 'tafsir';
  var _activeTopic = null;
  var _activeSubCat = 'all';
  var _searchQuery = '';
  var _inflightLoads = {};
  var _catPreloaded = {};

  function _esc(v) {
    if (typeof window !== 'undefined' && typeof window.escapeHTML === 'function') {
      return window.escapeHTML(v);
    }
    return String(v == null ? '' : v);
  }

  function _t(str) {
    return (typeof window !== 'undefined' && typeof window.t === 'function') ? window.t(str) : str;
  }

  function _n(val) {
    return (typeof window !== 'undefined' && typeof window.iqFormatNum === 'function') ? window.iqFormatNum(val) : String(val);
  }

  function _icon(name) {
    return (typeof window !== 'undefined' && typeof window.iqIcon === 'function') ? window.iqIcon(name) : '';
  }

  function _getPool(key) {
    if (typeof window === 'undefined' || !key) return [];
    if (Array.isArray(window[key])) return window[key];
    var low = String(key).toLowerCase();
    if (window.NEW_POOLS && Array.isArray(window.NEW_POOLS[low])) return window.NEW_POOLS[low];
    return [];
  }

  function _entryText(item) {
    if (typeof item === 'string') return item;
    if (!item || typeof item !== 'object') return '';
    return [
      item.title,
      item.name,
      item.roman,
      item.transliteration,
      item.arabic,
      item.desc,
      item.text,
      item.english,
      item.cat,
      item.source
    ].filter(Boolean).join(' ');
  }

  function _entryTitle(item) {
    if (typeof item === 'string') {
      var trimmed = item.trim();
      return trimmed.length > 64 ? trimmed.slice(0, 61) + '...' : trimmed;
    }
    if (!item || typeof item !== 'object') return '';
    return item.title || item.name || item.roman || item.cat || (item.text ? String(item.text).slice(0, 61) : '');
  }

  function _entrySnippet(item) {
    if (typeof item === 'string') return item;
    if (!item || typeof item !== 'object') return '';
    return item.desc || item.text || item.english || item.arabic || '';
  }

  var CATEGORIES = [
    { id: 'tafsir', label: 'Tafsir' },
    { id: 'fiqh', label: 'Fiqh' },
    { id: 'heart', label: 'Sunnah' },
    { id: 'seerah', label: 'Seerah' }
  ];

  var TOPICS = {
    tafsir_pool: { id: 'tafsir_pool', cat: 'tafsir', title: 'Tafsir Ibn Kathir', sub: 'Quranic explanations & context', icon: 'book-open', tone: 'is-emerald', xp: 30, pools: ['TAFSIR_POOL'] },
    '40_hadith': { id: '40_hadith', cat: 'heart', title: '40 Hadith Nawawi', sub: 'Foundational prophetic narrations', icon: 'bookmarks', tone: 'is-emerald', xp: 25, pools: ['HADITHS'] },
    names_99: { id: 'names_99', cat: 'fiqh', title: '99 Names of Allah', sub: 'Al-Asma-ul-Husna', icon: 'sparkles', tone: 'is-gold', xp: 25, grid: true, pools: ['NAMES'] },
    sunnah: { id: 'sunnah', cat: 'heart', title: 'Prophetic Ways', sub: 'Daily Sunnah habits & etiquette', icon: 'sun', tone: 'is-gold', xp: 20, pools: ['SUNNAH_POOL'] },

    fiqh_pool: { id: 'fiqh_pool', cat: 'fiqh', title: 'Islamic Jurisprudence', sub: 'Core rulings across daily worship', icon: 'scales', tone: 'is-emerald', xp: 30, pools: ['FIQH_POOL'] },
    aqeedah: { id: 'aqeedah', cat: 'fiqh', title: 'Aqeedah (Creed)', sub: '6 Pillars of Iman & Tawhid', icon: 'mosque', tone: 'is-sky', xp: 40, pools: ['AQEEDAH_POOL'] },
    purification: { id: 'purification', cat: 'fiqh', title: 'Purification (Taharah)', sub: 'Wudu, Ghusl & Tayammum', icon: 'droplets', tone: 'is-sky', xp: 30, pools: ['PURIFICATION', 'WUDU_POOL'] },
    salahrules: { id: 'salahrules', cat: 'fiqh', title: 'Salah Rules', sub: 'Pillars, conditions & Sujud al-Sahw', icon: 'kaaba', tone: 'is-emerald', xp: 30, pools: ['SALAHRULES'] },
    sawmrules: { id: 'sawmrules', cat: 'fiqh', title: 'Fasting (Sawm) Fiqh', sub: 'Nullifiers, exemptions & Kaffarah', icon: 'moon', tone: 'is-sky', xp: 25, pools: ['SAWMRULES'] },
    hajjrules: { id: 'hajjrules', cat: 'fiqh', title: 'Hajj & Umrah', sub: 'Rites of the sacred pilgrimage', icon: 'kaaba', tone: 'is-gold', xp: 30, pools: ['HAJJRULES', 'HAJJ_POOL'] },
    zakatrules: { id: 'zakatrules', cat: 'fiqh', title: 'Zakat Rules', sub: 'Nisab thresholds & 8 categories', icon: 'wallet', tone: 'is-gold', xp: 30, pools: ['ZAKATRULES'] },
    trade: { id: 'trade', cat: 'fiqh', title: 'Trade & Commerce', sub: 'Halal transactions & contracts', icon: 'handshake', tone: 'is-emerald', xp: 25, pools: ['TRADE'] },
    inheritance: { id: 'inheritance', cat: 'fiqh', title: 'Inheritance (Mirath)', sub: 'Sacred shares & family justice', icon: 'scroll', tone: 'is-sky', xp: 25, pools: ['INHERITANCE'] },
    oaths: { id: 'oaths', cat: 'fiqh', title: 'Oaths & Vows', sub: 'Commitments & expiation (Kaffarah)', icon: 'hand-heart', tone: 'is-gold', xp: 20, pools: ['OATHS'] },

    virtues: { id: 'virtues', cat: 'heart', title: 'Virtues', sub: 'Ikhlas, Tawakkul, Patience & Hope', icon: 'heart', tone: 'is-emerald', xp: 30, pools: ['IKHLAS_POOL', 'TAWAKKUL_POOL', 'PATIENCE_POOL', 'HOPE', 'FEAR', 'LOVEOFALLAH', 'CONTENTMENT', 'HEART_POOL'] },
    vices_return: { id: 'vices_return', cat: 'heart', title: 'Vices & Repentance', sub: 'Major sins & returning to Allah', icon: 'refresh-cw', tone: 'is-sky', xp: 25, pools: ['SINS_POOL', 'REPENTANCE_POOL'] },
    character_path: { id: 'character_path', cat: 'heart', title: 'Character & Path', sub: 'Adab, Zuhd, Tazkiyah & reflection', icon: 'sparkles', tone: 'is-gold', xp: 30, pools: ['MANNERS_POOL', 'ZUHD_POOL', 'SUFISM', 'TAZKIYAH', 'INSPIRATIONS_POOL', 'REFLECTION'] },
    family_life: { id: 'family_life', cat: 'heart', title: 'Family Life', sub: 'Marriage, parenting & kinship', icon: 'users', tone: 'is-emerald', xp: 25, pools: ['FAMILY_POOL', 'MARRIAGE_POOL', 'PARENTING_POOL'] },
    community: { id: 'community', cat: 'heart', title: 'Community', sub: 'Neighbors, brotherhood & Ummah', icon: 'globe', tone: 'is-sky', xp: 25, pools: ['NEIGHBORS_POOL', 'COMMUNITY_POOL', 'BROTHERHOOD', 'SISTERHOOD', 'UMMAH_POOL', 'ANTIRACISM'] },
    service: { id: 'service', cat: 'heart', title: 'Service & Care', sub: 'Orphans, elderly & volunteering', icon: 'hand-heart', tone: 'is-gold', xp: 25, pools: ['ORPHANS2', 'ELDERLY', 'DISABLED', 'POVERTY', 'VOLUNTEERING'] },
    wellness: { id: 'wellness', cat: 'heart', title: 'Wellness', sub: 'Health, Tibb Nabawi & peace of mind', icon: 'leaf', tone: 'is-emerald', xp: 25, pools: ['HEALTH_POOL', 'TIBB_POOL', 'MENTALHEALTH'] },
    jumuah: { id: 'jumuah', cat: 'heart', title: "Jumu'ah", sub: 'Virtues & Sunnahs of Friday', icon: 'mosque', tone: 'is-emerald', xp: 20, pools: ['JUMUAH_POOL'] },
    wudu: { id: 'wudu', cat: 'fiqh', title: 'Wudu', sub: 'Steps & spiritual purity of ablution', icon: 'droplets', tone: 'is-sky', xp: 20, pools: ['WUDU_POOL'] },

    seerah: { id: 'seerah', cat: 'seerah', title: 'Prophetic Seerah', sub: 'Life of the Prophet ﷺ', icon: 'scroll', tone: 'is-sky', xp: 40, pools: ['SEERAH_POOL'] },
    prophets: { id: 'prophets', cat: 'seerah', title: 'Stories of the Prophets', sub: 'Lives & lessons of the Messengers', icon: 'book-open', tone: 'is-emerald', xp: 35, grid: true, pools: ['PROPHETS_POOL'] },
    stories: { id: 'stories', cat: 'seerah', title: 'Inspiring Stories', sub: 'Timeless Islamic parables & wisdom', icon: 'sparkles', tone: 'is-gold', xp: 25, pools: ['STORIES'] },
    sahaba: { id: 'sahaba', cat: 'seerah', title: 'Companions (Sahabah)', sub: 'Lives of the noble generation', icon: 'users', tone: 'is-emerald', xp: 30, pools: ['SAHABA_POOL'] },
    women: { id: 'women', cat: 'seerah', title: 'Great Women', sub: 'Inspiring Muslim women in history', icon: 'flower', tone: 'is-gold', xp: 30, pools: ['WOMEN_POOL'] },
    scholars: { id: 'scholars', cat: 'seerah', title: 'Scholars', sub: 'Luminaries of Islamic scholarship', icon: 'award', tone: 'is-sky', xp: 25, pools: ['SCHOLARS_POOL'] },
    akhirah: { id: 'akhirah', cat: 'seerah', title: 'Hereafter', sub: 'Journey of the eternal life', icon: 'globe', tone: 'is-sky', xp: 25, pools: ['AKHIRAH_POOL'] },
    jannah: { id: 'jannah', cat: 'seerah', title: 'Paradise', sub: 'Descriptions of Jannah', icon: 'flower', tone: 'is-emerald', xp: 25, pools: ['JANNAH_POOL'] },
    jahannam: { id: 'jahannam', cat: 'seerah', title: 'Hellfire', sub: 'Warnings & seeking refuge', icon: 'flame', tone: 'is-gold', xp: 20, pools: ['JAHANNAM_POOL'] },
    grave: { id: 'grave', cat: 'seerah', title: 'The Grave', sub: 'Life of Barzakh & preparation', icon: 'hourglass', tone: 'is-sky', xp: 20, pools: ['GRAVE_POOL'] },
    signs: { id: 'signs', cat: 'seerah', title: 'Signs of Qiyamah', sub: 'Minor & major signs of the Hour', icon: 'alert-triangle', tone: 'is-gold', xp: 25, pools: ['SIGNS_POOL'] }
  };

  var TOPIC_ALIASES = {
    hadith: '40_hadith',
    allah_names: 'names_99',
    sunnahs: 'sunnah',
    'vices-return': 'vices_return',
    'character-path': 'character_path',
    'family-life': 'family_life',
    'worship-rulings': 'purification',
    'wealth-oaths': 'zakatrules',
    scholars_names: 'scholars'
  };

  var CATEGORY_TOPICS = {
    fiqh: ['purification', 'wudu', 'salahrules', 'sawmrules', 'hajjrules', 'zakatrules', 'trade', 'inheritance', 'oaths', 'aqeedah', 'names_99', 'fiqh_pool'],
    heart: ['40_hadith', 'sunnah', 'virtues', 'vices_return', 'character_path', 'family_life', 'community', 'service', 'wellness', 'jumuah'],
    seerah: ['seerah', 'prophets', 'stories', 'sahaba', 'women', 'scholars', 'akhirah', 'jannah', 'jahannam', 'grave', 'signs']
  };

  var SEARCH_POOL_MAP = [
    { pool: 'TAFSIR_POOL', topic: 'tafsir_pool' },
    { pool: 'HADITHS', topic: '40_hadith' },
    { pool: 'SUNNAH_POOL', topic: 'sunnah' },
    { pool: 'FIQH_POOL', topic: 'fiqh_pool' },
    { pool: 'AQEEDAH_POOL', topic: 'aqeedah' },
    { pool: 'PURIFICATION', topic: 'purification' },
    { pool: 'SALAHRULES', topic: 'salahrules' },
    { pool: 'SAWMRULES', topic: 'sawmrules' },
    { pool: 'HAJJRULES', topic: 'hajjrules' },
    { pool: 'HAJJ_POOL', topic: 'hajjrules' },
    { pool: 'ZAKATRULES', topic: 'zakatrules' },
    { pool: 'TRADE', topic: 'trade' },
    { pool: 'INHERITANCE', topic: 'inheritance' },
    { pool: 'OATHS', topic: 'oaths' },
    { pool: 'NAMES', topic: 'names_99' },
    { pool: 'IKHLAS_POOL', topic: 'virtues' },
    { pool: 'TAWAKKUL_POOL', topic: 'virtues' },
    { pool: 'PATIENCE_POOL', topic: 'virtues' },
    { pool: 'HOPE', topic: 'virtues' },
    { pool: 'FEAR', topic: 'virtues' },
    { pool: 'LOVEOFALLAH', topic: 'virtues' },
    { pool: 'CONTENTMENT', topic: 'virtues' },
    { pool: 'HEART_POOL', topic: 'virtues' },
    { pool: 'SINS_POOL', topic: 'vices_return' },
    { pool: 'REPENTANCE_POOL', topic: 'vices_return' },
    { pool: 'MANNERS_POOL', topic: 'character_path' },
    { pool: 'ZUHD_POOL', topic: 'character_path' },
    { pool: 'SUFISM', topic: 'character_path' },
    { pool: 'TAZKIYAH', topic: 'character_path' },
    { pool: 'INSPIRATIONS_POOL', topic: 'character_path' },
    { pool: 'REFLECTION', topic: 'character_path' },
    { pool: 'FAMILY_POOL', topic: 'family_life' },
    { pool: 'MARRIAGE_POOL', topic: 'family_life' },
    { pool: 'PARENTING_POOL', topic: 'family_life' },
    { pool: 'NEIGHBORS_POOL', topic: 'community' },
    { pool: 'COMMUNITY_POOL', topic: 'community' },
    { pool: 'BROTHERHOOD', topic: 'community' },
    { pool: 'SISTERHOOD', topic: 'community' },
    { pool: 'UMMAH_POOL', topic: 'community' },
    { pool: 'ANTIRACISM', topic: 'community' },
    { pool: 'ORPHANS2', topic: 'service' },
    { pool: 'ELDERLY', topic: 'service' },
    { pool: 'DISABLED', topic: 'service' },
    { pool: 'POVERTY', topic: 'service' },
    { pool: 'VOLUNTEERING', topic: 'service' },
    { pool: 'HEALTH_POOL', topic: 'wellness' },
    { pool: 'TIBB_POOL', topic: 'wellness' },
    { pool: 'MENTALHEALTH', topic: 'wellness' },
    { pool: 'SEERAH_POOL', topic: 'seerah' },
    { pool: 'STORIES', topic: 'stories' },
    { pool: 'AKHIRAH_POOL', topic: 'akhirah' },
    { pool: 'JANNAH_POOL', topic: 'jannah' },
    { pool: 'JAHANNAM_POOL', topic: 'jahannam' },
    { pool: 'GRAVE_POOL', topic: 'grave' },
    { pool: 'SIGNS_POOL', topic: 'signs' },
    { pool: 'PROPHETS_POOL', topic: 'prophets' },
    { pool: 'SAHABA_POOL', topic: 'sahaba' },
    { pool: 'WOMEN_POOL', topic: 'women' },
    { pool: 'SCHOLARS_POOL', topic: 'scholars' },
    { pool: 'JUMUAH_POOL', topic: 'jumuah' },
    { pool: 'WUDU_POOL', topic: 'wudu' }
  ];

  function _resolveTopicId(rawId) {
    if (!rawId) return null;
    if (TOPICS[rawId]) return rawId;
    var mapped = TOPIC_ALIASES[rawId];
    return (mapped && TOPICS[mapped]) ? mapped : null;
  }

  function _getTopicEntries(topic) {
    var out = [];
    if (!topic || !Array.isArray(topic.pools)) return out;
    for (var i = 0; i < topic.pools.length; i++) {
      var list = _getPool(topic.pools[i]);
      for (var j = 0; j < list.length; j++) {
        if (list[j] != null) out.push(list[j]);
      }
    }
    return out;
  }

  function _renderSwitcher(activeCat) {
    return '<div class="iq-single-switcher" role="tablist" aria-label="' + _esc(_t('Knowledge sections')) + '">' +
      CATEGORIES.map(function(c) {
        var active = c.id === activeCat;
        return '<button type="button" role="tab" aria-selected="' + (active ? 'true' : 'false') +
          '" class="iq-single-switcher-tab' + (active ? ' is-active' : '') +
          '" onclick="window.renderKnowledgeLibrary(\'' + _esc(c.id) + '\')">' +
          _esc(_t(c.label)) + '</button>';
      }).join('') +
      '</div>';
  }

  function _renderSearchBar() {
    return '<div class="iq-know-search-wrap">' +
      '<span class="iq-know-search-ico" aria-hidden="true">' + _icon('search') + '</span>' +
      '<input id="iqKnowSearchInput" type="search" class="iq-know-search-input" value="' + _esc(_searchQuery) +
      '" placeholder="' + _esc(_t('Search Tafsir, Hadith, Fiqh, Seerah...')) +
      '" aria-label="' + _esc(_t('Search Islamic knowledge')) +
      '" oninput="window.searchKnowledgeLibrary(this.value)">' +
      '</div>';
  }

  function _renderTopicCard(topic) {
    var entries = _getTopicEntries(topic);
    var trailing = entries.length
      ? '<span class="iq-know-emerald-pill iq-tabular">' + _n(entries.length) + '</span>'
      : '<span class="iq-chevron iq-mirror-icon" aria-hidden="true">&rsaquo;</span>';
    return '<button type="button" class="iq-know-item" data-know-topic="' + _esc(topic.id) +
      '" onclick="window.openKnowledgeTopic(\'' + _esc(topic.id) + '\')">' +
      '<span class="iq-know-item-ico ' + _esc(topic.tone || 'is-emerald') + '">' + _icon(topic.icon || 'book-open') + '</span>' +
      '<span class="iq-know-item-info">' +
      '<span class="iq-know-item-title">' + _esc(_t(topic.title)) + '</span>' +
      '<span class="iq-know-item-sub">' + _esc(_t(topic.sub)) + '</span>' +
      '</span>' +
      trailing +
      '</button>';
  }

  function _renderTafsirCategory() {
    return '<article class="iq-know-hero iq-know-hero--bleed">' +
      '<img class="iq-hero-banner" src="assets/stitch/hero-knowledge-library.jpg" alt="" decoding="async">' +
      '<div class="iq-worship-hero-scrim" aria-hidden="true"></div>' +
      '<div class="iq-know-hero-body">' +
      '<div class="iq-know-hero-top">' +
      '<div style="min-width:0;">' +
      '<span class="iq-know-eyebrow">' + _esc(_t('Ibn Kathir · Classical Tafsir')) + '</span>' +
      '<h2 class="iq-know-hero-title">' + _esc(_t('Quranic Commentary & Context')) + '</h2>' +
      '<p class="iq-worship-hero-sub">' + _esc(_t('Explore verse-by-verse meaning, revelation context, and scholarly reflections.')) + '</p>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</article>' +
      '<div id="tafsirBrowser"></div>';
  }

  function _renderFiqhCategory() {
    var list = (CATEGORY_TOPICS.fiqh || []).map(function(id) {
      return _renderTopicCard(TOPICS[id]);
    }).join('');
    return '<article class="iq-know-hero iq-know-hero--bleed">' +
      '<img class="iq-hero-banner" src="assets/stitch/hero-knowledge-library.jpg" alt="" decoding="async">' +
      '<div class="iq-worship-hero-scrim" aria-hidden="true"></div>' +
      '<div class="iq-know-hero-body">' +
      '<div class="iq-know-hero-top">' +
      '<div style="min-width:0;">' +
      '<span class="iq-know-eyebrow">' + _esc(_t('Fiqh & Rulings')) + '</span>' +
      '<h2 class="iq-know-hero-title">' + _esc(_t('Pillars of Salah & Wudu')) + '</h2>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</article>' +
      '<div class="iq-know-list" id="iqKnowList">' + list + '</div>';
  }

  function _renderModuleList(catId) {
    var ids = CATEGORY_TOPICS[catId] || [];
    var isHeart = catId === 'heart';
    var banner = '<article class="iq-know-hero iq-know-hero--bleed">' +
      '<img class="iq-hero-banner" src="assets/stitch/hero-knowledge-library.jpg" alt="" decoding="async">' +
      '<div class="iq-worship-hero-scrim" aria-hidden="true"></div>' +
      '<div class="iq-know-hero-body">' +
      '<div class="iq-know-hero-top">' +
      '<div style="min-width:0;">' +
      '<span class="iq-know-eyebrow">' + _esc(_t(isHeart ? 'Sunnah & Character' : 'Prophetic Seerah')) + '</span>' +
      '<h2 class="iq-know-hero-title">' + _esc(_t(isHeart ? 'Hadith, Sunnah & Purification' : 'Seerah, Prophets & Companions')) + '</h2>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '</article>';
    return banner + '<div class="iq-know-list" id="iqKnowList">' +
      ids.map(function(id) { return _renderTopicCard(TOPICS[id]); }).join('') +
      '</div>';
  }

  function _renderSearchResults(query) {
    var q = String(query || '').trim().toLowerCase();
    var matches = [];
    var seen = {};
    for (var i = 0; i < SEARCH_POOL_MAP.length; i++) {
      var ref = SEARCH_POOL_MAP[i];
      var list = _getPool(ref.pool);
      var topic = TOPICS[ref.topic];
      if (!topic || !list.length) continue;
      for (var j = 0; j < list.length; j++) {
        var entry = list[j];
        var hay = _entryText(entry).toLowerCase();
        if (hay.indexOf(q) === -1) continue;
        var title = _entryTitle(entry);
        var dedupeKey = ref.topic + '|' + title;
        if (seen[dedupeKey]) continue;
        seen[dedupeKey] = true;
        matches.push({ topic: topic, title: title, snippet: _entrySnippet(entry) });
        if (matches.length >= 30) break;
      }
      if (matches.length >= 30) break;
    }

    if (!matches.length) {
      return '<div class="content-card"><div class="content-english">' +
        _esc(_t('No matching knowledge found for')) + ' &ldquo;' + _esc(query) + '&rdquo;.</div></div>';
    }

    return '<div class="iq-know-list" id="iqKnowSearchResults">' +
      matches.map(function(m) {
        var snippet = String(m.snippet || '').trim();
        if (snippet.length > 90) snippet = snippet.slice(0, 87) + '...';
        return '<button type="button" class="iq-know-item" data-know-topic="' + _esc(m.topic.id) +
          '" onclick="window.openKnowledgeTopic(\'' + _esc(m.topic.id) + '\')">' +
          '<span class="iq-know-item-ico ' + _esc(m.topic.tone || 'is-emerald') + '">' + _icon(m.topic.icon || 'book-open') + '</span>' +
          '<span class="iq-know-item-info">' +
          '<span class="iq-know-item-title">' + _esc(m.title || _t(m.topic.title)) + '</span>' +
          '<span class="iq-know-item-sub">' + _esc(_t(m.topic.title)) + (snippet ? ' &middot; ' + _esc(snippet) : '') + '</span>' +
          '</span>' +
          '</button>';
      }).join('') +
      '</div>';
  }

  function _renderTopicReader(topic) {
    var entries = _getTopicEntries(topic);
    var head = '<div class="iq-know-reader-head" style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">' +
      '<button type="button" class="iq-btn-secondary" onclick="window.closeKnowledgeTopic()">&larr; ' + _esc(_t('Back')) + '</button>' +
      '<h2 class="section-title" style="margin:0;">' + _icon(topic.icon || 'book-open') + ' ' + _esc(_t(topic.title)) + '</h2>' +
      (entries.length ? '<span class="iq-know-emerald-pill iq-tabular" style="margin-inline-start:auto;">' + _n(entries.length) + '</span>' : '') +
      '</div>';

    if (!entries.length) {
      return head + '<div class="content-card"><div class="content-english">' +
        _esc(_t('This topic is loading or not yet available offline.')) + '</div></div>';
    }

    if (topic.grid) {
      return head + '<div class="iq-names-grid">' +
        entries.map(function(o, idx) {
          var ar = (o && o.arabic) ? _esc(o.arabic) : '';
          var roman = (o && (o.name || o.roman || o.title)) ? _esc(o.name || o.roman || o.title) : '';
          var desc = (o && (o.desc || o.text || o.english)) ? _esc(o.desc || o.text || o.english) : '';
          return '<div class="content-card name-card" onclick="if(typeof window.grantDailyXp===\'function\')window.grantDailyXp(2,\'read|' + _esc(topic.id) + '|' + idx + '\')">' +
            '<div style="align-self:flex-end;display:flex;"><span class="iq-num-pill iq-tabular">#' + _n(idx + 1) + '</span></div>' +
            (ar ? '<div class="content-arabic name-an">' + ar + '</div>' : '') +
            (roman ? '<div class="name-roman">' + roman + '</div>' : '') +
            (desc ? '<div class="content-english" style="text-align:center;">' + desc + '</div>' : '') +
            '</div>';
        }).join('') +
        '</div>';
    }

    // Build category filter chips if entries declare .cat (e.g. Prophetic Ways / Sunnah)
    var subCats = [];
    var seenCats = {};
    for (var ci = 0; ci < entries.length; ci++) {
      var cVal = entries[ci] && typeof entries[ci] === 'object' ? entries[ci].cat : null;
      if (cVal && !seenCats[cVal]) {
        seenCats[cVal] = true;
        subCats.push(cVal);
      }
    }
    var filterBar = '';
    var visibleEntries = entries;
    if (subCats.length > 1) {
      var activeSub = (seenCats[_activeSubCat] ? _activeSubCat : 'all');
      filterBar = '<div class="iq-know-subcats" role="tablist" aria-label="' + _esc(_t('Filter category')) + '">' +
        '<button type="button" role="tab" aria-selected="' + (activeSub === 'all' ? 'true' : 'false') + '" class="iq-know-subcat-chip' + (activeSub === 'all' ? ' is-active' : '') + '" onclick="window.setKnowledgeSubCat(\'all\')">' + _esc(_t('All')) + ' (' + _n(entries.length) + ')</button>' +
        subCats.map(function(sc) {
          var isAct = activeSub === sc;
          return '<button type="button" role="tab" aria-selected="' + (isAct ? 'true' : 'false') + '" class="iq-know-subcat-chip' + (isAct ? ' is-active' : '') + '" onclick="window.setKnowledgeSubCat(\'' + _esc(sc).replace(/'/g, '\\\'') + '\')">' + _esc(_t(sc)) + '</button>';
        }).join('') +
        '</div>';
      if (activeSub !== 'all') {
        visibleEntries = entries.filter(function(item) { return item && item.cat === activeSub; });
      }
    }

    return head + filterBar + visibleEntries.map(function(o, idx) {
      var xpAttr = ' onclick="if(typeof window.grantDailyXp===\'function\')window.grantDailyXp(2,\'read|' + _esc(topic.id) + '|' + idx + '\')"';
      if (typeof o === 'string') {
        return '<div class="content-card"' + xpAttr + '><div class="content-english">' + _esc(o) + '</div></div>';
      }
      var title = o.title || o.name || '';
      var catBadge = o.cat ? '<span class="iq-know-cat-badge">' + _esc(_t(o.cat)) + '</span>' : '';
      var arabic = o.arabic || '';
      var translit = o.transliteration || o.roman || '';
      var body = o.desc || o.text || o.english || '';
      var source = o.source || '';
      return '<div class="content-card"' + xpAttr + '>' +
        (catBadge || title ? '<div class="iq-know-card-meta">' + catBadge + (title ? '<div class="iq-card-title">' + _esc(title) + '</div>' : '') + '</div>' : '') +
        (arabic ? '<div class="content-arabic">' + _esc(arabic) + '</div>' : '') +
        (translit ? '<div class="iq-card-translit">' + _esc(translit) + '</div>' : '') +
        (body ? '<div class="content-english">' + _esc(body) + '</div>' : '') +
        (source ? '<div class="content-source">' + _icon('book-open') + ' ' + _esc(source) + '</div>' : '') +
        '</div>';
    }).join('');
  }

  function _buildBodyHtml() {
    if (_activeTopic && TOPICS[_activeTopic]) {
      return _renderTopicReader(TOPICS[_activeTopic]);
    }
    if (_searchQuery && _searchQuery.trim()) {
      return _renderSearchResults(_searchQuery);
    }
    if (_activeCat === 'tafsir') {
      return _renderTafsirCategory();
    }
    if (_activeCat === 'fiqh') {
      return _renderFiqhCategory();
    }
    return _renderModuleList(_activeCat);
  }

  function _afterBodyRender() {
    if (!_activeTopic && !(_searchQuery && _searchQuery.trim()) && _activeCat === 'tafsir' && typeof window.renderTafsirBrowser === 'function') {
      try { window.renderTafsirBrowser(); } catch (e) {}
    }
  }

  function _renderCurrentView() {
    var area = typeof document !== 'undefined' ? document.getElementById('knowledgeLibraryArea') : null;
    if (!area) return;

    var topicCount = Object.keys(TOPICS).length;
    var pageHead = '<header class="iq-practice-page-head">' +
      '<div style="min-width:0;">' +
      '<h1 class="iq-today-title">' + _esc(_t('Knowledge')) + '</h1>' +
      '<p class="iq-today-meta">' + _esc(_t('Tafsir, Fiqh, Sunnah & Seerah')) + '</p>' +
      '</div>' +
      '<span class="iq-practice-xp-pill iq-tabular">' + _n(topicCount) + ' ' + _esc(_t('Topics')) + '</span>' +
      '</header>';

    area.innerHTML = '<section class="iq-know-hub" aria-label="' + _esc(_t('Knowledge Library')) + '">' +
      pageHead +
      _renderSearchBar() +
      _renderSwitcher(_activeCat) +
      '<div id="iqKnowBody">' + _buildBodyHtml() + '</div>' +
      '</section>';

    _afterBodyRender();
  }

  function _renderBodyOnly() {
    var body = typeof document !== 'undefined' ? document.getElementById('iqKnowBody') : null;
    if (!body) { _renderCurrentView(); return; }
    body.innerHTML = _buildBodyHtml();
    _afterBodyRender();
  }

  function _ensureTopicLoaded(topicId) {
    if (!topicId || !TOPICS[topicId] || _inflightLoads[topicId]) return;
    if (typeof window === 'undefined') return;
    var topic = TOPICS[topicId];
    if (_getTopicEntries(topic).length > 0) return;

    var loader = null;
    if (topicId === '40_hadith' && typeof window.ensureHadithLoaded === 'function') {
      loader = window.ensureHadithLoaded();
    } else if (typeof window.ensurePoolsForTab === 'function') {
      loader = window.ensurePoolsForTab(topic.alias || topicId);
    }
    if (!loader || typeof loader.then !== 'function') return;

    _inflightLoads[topicId] = true;
    loader.then(function() {
      _inflightLoads[topicId] = false;
      if (_activeTopic === topicId) _renderBodyOnly();
    }).catch(function() {
      _inflightLoads[topicId] = false;
    });
  }

  function _ensureCategoryLoaded(catId) {
    if (!catId || _catPreloaded[catId] || typeof window === 'undefined') return;
    var ids = CATEGORY_TOPICS[catId] || [];
    if (!ids.length) return;
    _catPreloaded[catId] = true;
    var reqs = [];
    for (var i = 0; i < ids.length; i++) {
      var tid = ids[i];
      var topic = TOPICS[tid];
      if (!topic || _getTopicEntries(topic).length > 0) continue;
      if (tid === '40_hadith' && typeof window.ensureHadithLoaded === 'function') {
        reqs.push(window.ensureHadithLoaded().catch(function() {}));
      } else if (typeof window.ensurePoolsForTab === 'function') {
        reqs.push(window.ensurePoolsForTab(topic.alias || tid).catch(function() {}));
      }
    }
    if (!reqs.length) return;
    Promise.all(reqs).then(function() {
      if (_activeCat === catId && !_activeTopic && !(_searchQuery && _searchQuery.trim())) {
        _renderBodyOnly();
      }
    }).catch(function() {});
  }

  function renderKnowledgeLibrary(catId, rawTabId) {
    var validCats = { tafsir: true, fiqh: true, heart: true, seerah: true };
    if (catId && validCats[catId]) {
      _activeCat = catId;
    } else if (rawTabId && TOPIC_ALIASES[rawTabId] && TOPICS[TOPIC_ALIASES[rawTabId]]) {
      _activeCat = TOPICS[TOPIC_ALIASES[rawTabId]].cat;
    } else if (!_activeCat || !validCats[_activeCat]) {
      _activeCat = 'tafsir';
    }

    if (rawTabId && rawTabId !== _activeCat) {
      var resolved = _resolveTopicId(rawTabId);
      _activeTopic = resolved || null;
    } else {
      _activeTopic = null;
    }

    _activeSubCat = 'all';
    _searchQuery = '';
    if (typeof window !== 'undefined') {
      window._knowledgeCat = _activeCat;
      window._knowledgeTopic = _activeTopic;
    }
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      try { history.pushState({ subview: 'knowledge', topic: null }, ''); } catch (e) {}
    }
    _renderCurrentView();
    if (_activeTopic) _ensureTopicLoaded(_activeTopic);
    else _ensureCategoryLoaded(_activeCat);
  }

  function openKnowledgeTopic(topicId) {
    var resolved = _resolveTopicId(topicId);
    if (!resolved) return;
    _activeTopic = resolved;
    _activeSubCat = 'all';
    _activeCat = TOPICS[resolved].cat || _activeCat;
    _searchQuery = '';
    if (typeof window !== 'undefined') {
      window._knowledgeCat = _activeCat;
      window._knowledgeTopic = _activeTopic;
    }
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      try { history.pushState({ subview: 'knowledge', topic: null }, ''); } catch (e) {}
    }
    _renderCurrentView();
    _ensureTopicLoaded(resolved);
  }

  function setKnowledgeSubCat(subCat) {
    _activeSubCat = subCat || 'all';
    _renderBodyOnly();
  }

  function closeKnowledgeTopic() {
    _activeTopic = null;
    if (typeof window !== 'undefined') {
      window._knowledgeTopic = null;
    }
    if (typeof history !== 'undefined' && typeof history.pushState === 'function') {
      try { history.pushState({ subview: 'knowledge', topic: null }, ''); } catch (e) {}
    }
    _renderCurrentView();
  }

  function searchKnowledgeLibrary(query) {
    _searchQuery = String(query == null ? '' : query);
    _activeTopic = null;
    if (typeof window !== 'undefined') {
      window._knowledgeTopic = null;
    }
    _renderBodyOnly();
  }

  if (typeof window !== 'undefined') {
    window.renderKnowledgeLibrary = renderKnowledgeLibrary;
    window.openKnowledgeTopic = openKnowledgeTopic;
    window.closeKnowledgeTopic = closeKnowledgeTopic;
    window.searchKnowledgeLibrary = searchKnowledgeLibrary;
    window.setKnowledgeSubCat = setKnowledgeSubCat;
  }
})();
