(function() {
  const QURAN_API_BASE = 'https://api.quran.com/api/v4/tafsirs/';
  const EDITIONS = [
    { id: 'ibnkathir', name: 'Ibn Kathir', lang: 'en', dir: 'ltr', apiId: 169 }
  ];

  const ALLOWED_TAGS = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'SUP', 'SUB', 'SPAN', 'A']);
  const DROP_SUBTREE_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'FORM', 'LINK', 'META', 'BASE', 'FRAME', 'FRAMESET']);

  function _escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function _decodeEntities(s) {
    return String(s || '')
      .replace(/&#x([0-9a-f]+);?/gi, function(_, hex) { return String.fromCharCode(parseInt(hex, 16) || 0); })
      .replace(/&#([0-9]+);?/g, function(_, dec) { return String.fromCharCode(parseInt(dec, 10) || 0); })
      .replace(/&colon;/gi, ':')
      .replace(/&tab;/gi, '')
      .replace(/&newline;/gi, '');
  }

  function _safeHref(val) {
    var decoded = _decodeEntities(val).replace(/[\u0000-\u0020]+/g, '');
    return /^https?:\/\//i.test(decoded) ? decoded : null;
  }

  function _serializeNode(node) {
    if (!node) return '';
    if (node.nodeType === 3) return _escHtml(node.nodeValue || '');
    if (node.nodeType !== 1) return '';
    var tag = String(node.tagName || '').toUpperCase();
    if (DROP_SUBTREE_TAGS.has(tag)) return '';
    var inner = '';
    var kids = node.childNodes || [];
    for (var i = 0; i < kids.length; i++) inner += _serializeNode(kids[i]);
    if (!ALLOWED_TAGS.has(tag)) return inner;
    var low = tag.toLowerCase();
    if (low === 'br') return '<br>';
    var attrs = '';
    if (node.getAttribute) {
      var dir = node.getAttribute('dir');
      if (dir && /^(ltr|rtl|auto)$/i.test(dir)) attrs += ' dir="' + dir.toLowerCase() + '"';
      var lang = node.getAttribute('lang');
      if (lang && /^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*$/.test(lang)) attrs += ' lang="' + _escHtml(lang) + '"';
      if (low === 'a') {
        var href = _safeHref(node.getAttribute('href'));
        if (href) attrs += ' href="' + _escHtml(href) + '" rel="noopener noreferrer" target="_blank"';
      }
    }
    return '<' + low + attrs + '>' + inner + '</' + low + '>';
  }

  function _sanitizeFallback(raw) {
    // Fail-closed allowlist tokenizer for non-DOM environments (e.g., Node tests)
    var s = String(raw || '');
    var prev;
    do {
      prev = s;
      s = s.replace(/<(script|style|noscript|iframe|object|embed|svg|math|template|form|frame|frameset)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
      s = s.replace(/<(script|style|iframe|object|embed|svg|math|template|form|link|meta|base|frame|frameset)\b[^>]*\/?>/gi, '');
    } while (s !== prev);
    var out = '';
    var re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
    var lastIdx = 0;
    var m;
    while ((m = re.exec(s)) !== null) {
      if (m.index > lastIdx) out += _escHtml(s.slice(lastIdx, m.index));
      var closing = m[1] === '/';
      var tag = m[2].toUpperCase();
      var attrStr = m[3] || '';
      if (ALLOWED_TAGS.has(tag)) {
        var low = tag.toLowerCase();
        if (closing) {
          if (low !== 'br') out += '</' + low + '>';
        } else if (low === 'br') {
          out += '<br>';
        } else {
          var safeAttrs = '';
          if (low === 'a') {
            var hm = attrStr.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
            var safe = hm ? _safeHref(hm[1] || hm[2] || hm[3] || '') : null;
            if (safe) safeAttrs += ' href="' + _escHtml(safe) + '" rel="noopener noreferrer" target="_blank"';
          }
          out += '<' + low + safeAttrs + '>';
        }
      }
      lastIdx = re.lastIndex;
    }
    if (lastIdx < s.length) out += _escHtml(s.slice(lastIdx));
    return out;
  }

  function sanitizeRichText(html) {
    if (html == null) return '';
    var raw = String(html);
    if (/<script|<iframe|\bon[a-z]+\s*=|javascript:|vbscript:|&#x0*9;script/i.test(raw)) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[Tafsir] Stripped unsafe markup from upstream tafsir');
      }
    }
    if (typeof DOMParser === 'function') {
      try {
        var doc = new DOMParser().parseFromString(raw, 'text/html');
        if (doc && doc.body) {
          var res = '';
          for (var i = 0; i < doc.body.childNodes.length; i++) res += _serializeNode(doc.body.childNodes[i]);
          return res;
        }
      } catch (e) {}
    }
    return _sanitizeFallback(raw);
  }

  function fetchJSON(url) {
    var ctl = null, timer = null;
    try {
      if (typeof AbortController !== 'undefined') {
        ctl = new AbortController();
        timer = setTimeout(function() { try { ctl.abort(); } catch (e) {} }, 12000);
      }
    } catch (e) {}
    var req = ctl ? fetch(url, { signal: ctl.signal }) : fetch(url);
    function done() { if (timer) { try { clearTimeout(timer); } catch (e) {} } }
    return req.then(function(r) {
      done();
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }, function(err) { done(); throw err; });
  }

  function getTafsir(editionId, surah, ayah) {
    const key = surah + ':' + ayah;
    const ed = EDITIONS.find(e => e.id === editionId && e.apiId);
    if (!ed) return Promise.reject(new Error('Unknown edition'));
    const url = QURAN_API_BASE + ed.apiId + '/by_ayah/' + key;
    return ContentCache.get('taf-' + editionId + '-' + key).then(cached => {
      if (cached) return { text: cached, lang: ed.lang, dir: ed.dir };
      return fetchJSON(url).then(j => {
        const text = j && j.tafsir && j.tafsir.text;
        if (!text) throw new Error('No tafsir');
        return ContentCache.put('taf-' + editionId + '-' + key, text).then(() => ({ text: text, lang: ed.lang, dir: ed.dir }));
      });
    });
  }

  window.TafsirLibrary = { EDITIONS: EDITIONS, getTafsir: getTafsir, sanitizeRichText: sanitizeRichText };
})();
