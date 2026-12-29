/* core/motion.js — Zero-dependency rolling digits (NumberFlow-style), WAAPI spring micro-interactions,
 * sliding nav indicator, and animated SVG progress rings & checkmarks.
 * Respects prefers-reduced-motion, supports Western/Bangla/Arabic-Indic numerals, zero glows/gradients.
 */
(function() {
  'use strict';

  var DIGIT_RE = /[0-9\u09E6-\u09EF\u0660-\u0669]/;
  var SPRING_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

  function _extractNumeric(str) {
    if (str == null) return NaN;
    var norm = String(str)
      .replace(/[\u09E6-\u09EF]/g, function(ch) { return String(ch.charCodeAt(0) - 0x09E6); })
      .replace(/[\u0660-\u0669]/g, function(ch) { return String(ch.charCodeAt(0) - 0x0660); })
      .replace(/[^0-9.-]/g, '');
    return norm ? parseFloat(norm) : NaN;
  }

  function createMotion(deps) {
    var d = deps || {};
    var win = d.window !== undefined ? d.window : (typeof window !== 'undefined' ? window : null);
    var doc = d.document !== undefined ? d.document : (typeof document !== 'undefined' ? document : null);
    var _prevValues = new WeakMap();
    var _prevRingOff = new WeakMap();

    function prefersReducedMotion() {
      if (typeof d.prefersReducedMotion === 'function') return !!d.prefersReducedMotion();
      try {
        var mm = d.matchMedia || (win && win.matchMedia);
        if (typeof mm === 'function') return !!mm('(prefers-reduced-motion: reduce)').matches;
      } catch (e) {}
      return false;
    }

    function _canAnimate(el) {
      return !!(el && typeof el.animate === 'function' && !prefersReducedMotion());
    }

    /**
     * NumberFlow-style rolling digit transition.
     * Animates only digits that changed, preserving Bangla/Arabic-Indic/Western scripts.
     */
    function rollNumber(el, nextText, opts) {
      if (!el) return;
      var text = String(nextText == null ? '' : nextText);
      var prev = _prevValues.get(el);
      if (prev === undefined && el.getAttribute) {
        var attrPrev = el.getAttribute('data-iq-nf');
        if (attrPrev !== null) prev = attrPrev;
      }
      if (prev === text) return;
      _prevValues.set(el, text);
      if (el.setAttribute) el.setAttribute('data-iq-nf', text);

      // Instant update on first paint, reduced motion, or minimal DOM fakes
      if (prev === undefined || prefersReducedMotion() || !doc || typeof doc.createElement !== 'function') {
        el.textContent = text;
        return;
      }

      var direction = (opts && opts.direction) || 'auto';
      if (direction === 'auto') {
        var prevNum = _extractNumeric(prev);
        var nextNum = _extractNumeric(text);
        if (!isNaN(prevNum) && !isNaN(nextNum)) {
          direction = nextNum >= prevNum ? 'up' : 'down';
        } else {
          direction = 'up';
        }
      }

      var chars = Array.from(text);
      var prevChars = Array.from(prev);
      var duration = (opts && typeof opts.duration === 'number') ? opts.duration : 240;
      var frag = doc.createDocumentFragment ? doc.createDocumentFragment() : null;
      var wrap = doc.createElement('span');
      wrap.className = 'iq-nf-track';

      for (var i = 0; i < chars.length; i++) {
        var ch = chars[i];
        var oldCh = prevChars[prevChars.length - (chars.length - i)];
        var isDigit = DIGIT_RE.test(ch);
        var changed = isDigit && ch !== oldCh;
        var slot = doc.createElement('span');
        slot.className = isDigit ? 'iq-nf-digit' : 'iq-nf-char';
        slot.textContent = ch;
        if (changed && typeof slot.animate === 'function') {
          var fromY = direction === 'down' ? '-58%' : '58%';
          slot.animate(
            [
              { transform: 'translateY(' + fromY + ')', opacity: 0.25 },
              { transform: 'translateY(0)', opacity: 1 }
            ],
            { duration: duration, easing: SPRING_EASE }
          );
        }
        wrap.appendChild(slot);
      }

      el.textContent = '';
      if (frag) {
        frag.appendChild(wrap);
        el.appendChild(frag);
      } else {
        el.appendChild(wrap);
      }
    }

    /**
     * Crisp tactile press-and-release spring for buttons, prayers, and dhikr taps.
     */
    function springTap(el, opts) {
      if (!_canAnimate(el)) return null;
      var scaleDown = (opts && opts.scaleDown) || 0.94;
      var scaleUp = (opts && opts.scaleUp) || 1.025;
      var duration = (opts && opts.duration) || 260;
      return el.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(' + scaleDown + ')', offset: 0.28 },
          { transform: 'scale(' + scaleUp + ')', offset: 0.72 },
          { transform: 'scale(1)' }
        ],
        { duration: duration, easing: SPRING_EASE }
      );
    }

    /**
     * Subtle pop-in spring for badges, completed prayer checks, and pills.
     */
    function springPop(el, opts) {
      if (!_canAnimate(el)) return null;
      var duration = (opts && opts.duration) || 280;
      return el.animate(
        [
          { transform: 'scale(0.92)', opacity: 0.6 },
          { transform: 'scale(1.03)', opacity: 1, offset: 0.65 },
          { transform: 'scale(1)', opacity: 1 }
        ],
        { duration: duration, easing: SPRING_EASE }
      );
    }

    /**
     * Spring entrance for modal cards and bottom sheets.
     */
    function animateSheet(el, opts) {
      if (!_canAnimate(el)) return null;
      var distance = (opts && typeof opts.distance === 'number') ? opts.distance : 14;
      var duration = (opts && opts.duration) || 240;
      return el.animate(
        [
          { transform: 'translateY(' + distance + 'px) scale(0.985)', opacity: 0 },
          { transform: 'translateY(0) scale(1)', opacity: 1 }
        ],
        { duration: duration, easing: SPRING_EASE }
      );
    }

    /**
     * Sliding active pill indicator inside a horizontal nav bar (e.g. #bnav).
     */
    function syncNavIndicator(navEl, activeBtn) {
      if (!navEl || !activeBtn || !doc || typeof doc.createElement !== 'function') return false;
      var width = activeBtn.offsetWidth || 0;
      var left = activeBtn.offsetLeft || 0;
      if (width <= 0) return false;
      var pill = navEl.querySelector ? navEl.querySelector('.iq-bnav-indicator') : null;
      var isNew = false;
      if (!pill) {
        pill = doc.createElement('span');
        pill.className = 'iq-bnav-indicator';
        pill.setAttribute('aria-hidden', 'true');
        if (navEl.insertBefore && navEl.firstChild) navEl.insertBefore(pill, navEl.firstChild);
        else if (navEl.appendChild) navEl.appendChild(pill);
        isNew = true;
      }
      if (isNew || prefersReducedMotion()) {
        pill.style.transition = 'none';
      } else {
        pill.style.transition = 'transform 260ms ' + SPRING_EASE + ', width 260ms ' + SPRING_EASE;
      }
      pill.style.width = width + 'px';
      pill.style.transform = 'translateX(' + left + 'px)';
      return true;
    }

    /**
     * Smooth SVG stroke-dashoffset ring fill (Today focus ring, circular gauges).
     */
    function animateRing(circleEl, pct, radius) {
      if (!circleEl) return;
      var r = typeof radius === 'number' ? radius : (parseFloat(circleEl.getAttribute && circleEl.getAttribute('r')) || 41);
      var clamped = Math.min(100, Math.max(0, Number(pct) || 0));
      var c = 2 * Math.PI * r;
      var targetOff = c - (clamped / 100) * c;
      var prevOff = _prevRingOff.get(circleEl);
      if (prevOff === undefined && circleEl.getAttribute) {
        var existing = parseFloat(circleEl.getAttribute('stroke-dashoffset'));
        if (!isNaN(existing)) prevOff = existing;
      }
      _prevRingOff.set(circleEl, targetOff);
      if (circleEl.setAttribute) {
        circleEl.setAttribute('stroke-dasharray', c.toFixed(2));
        circleEl.setAttribute('stroke-dashoffset', targetOff.toFixed(2));
      }
      if (_canAnimate(circleEl) && prevOff !== undefined && Math.abs(prevOff - targetOff) > 0.5) {
        circleEl.animate(
          [
            { strokeDashoffset: prevOff.toFixed(2) },
            { strokeDashoffset: targetOff.toFixed(2) }
          ],
          { duration: 480, easing: SPRING_EASE }
        );
      }
    }

    /**
     * Smooth progress bar width fill.
     */
    function animateBar(barEl, pct) {
      if (!barEl || !barEl.style) return;
      var clamped = Math.min(100, Math.max(0, Number(pct) || 0));
      barEl.style.width = clamped + '%';
    }

    /**
     * Animated SVG stroke draw for checkmarks.
     */
    function drawCheck(svgEl) {
      if (!_canAnimate(svgEl)) return null;
      var path = svgEl.querySelector ? svgEl.querySelector('polyline, path') : null;
      if (!path) return null;
      var len = typeof path.getTotalLength === 'function' ? path.getTotalLength() : 28;
      return path.animate(
        [
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDasharray: len, strokeDashoffset: 0 }
        ],
        { duration: 260, easing: SPRING_EASE }
      );
    }

    return {
      SPRING_EASE: SPRING_EASE,
      prefersReducedMotion: prefersReducedMotion,
      rollNumber: rollNumber,
      springTap: springTap,
      springPop: springPop,
      animateSheet: animateSheet,
      syncNavIndicator: syncNavIndicator,
      animateRing: animateRing,
      animateBar: animateBar,
      drawCheck: drawCheck
    };
  }

  if (typeof window !== 'undefined') {
    var defaultMotion = createMotion();
    defaultMotion.create = createMotion;
    window.createMotion = createMotion;
    window.IQMotion = defaultMotion;
  }
})();
