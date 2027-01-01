/* core/state-compaction.js — Pure state compaction helpers (dhikr sessions, daily XP, logs) */
(function() {
  'use strict';

  var DAY_MS = 86400000;

  function defaultFormatDateKey(d) {
    var d2 = d || new Date();
    return d2.getFullYear() + '-' + (d2.getMonth() + 1).toString().padStart(2, '0') + '-' + d2.getDate().toString().padStart(2, '0');
  }

  function createStateCompactor(deps) {
    var d = deps || {};
    var now = typeof d.now === 'function' ? d.now : function() { return Date.now(); };
    var formatDateKey = typeof d.formatDateKey === 'function' ? d.formatDateKey : defaultFormatDateKey;

    function compactDhikrSessions(state, nowMs) {
      var sessions = state && state.dhikrSessions;
      if (!Array.isArray(sessions) || sessions.length < 100) return state;
      var currentMs = typeof nowMs === 'number' ? nowMs : now();
      var cutoff = currentMs - 7 * DAY_MS;
      var getTs = function(s) {
        if (typeof s.ts === 'number') return s.ts;
        if (typeof s.timestamp === 'number') return s.timestamp;
        if (s.date) {
          var parsed = new Date(s.date + 'T00:00:00').getTime();
          if (!isNaN(parsed)) return parsed;
        }
        return 0;
      };
      var recent = sessions.filter(function(s) { return getTs(s) >= cutoff; });
      var old = sessions.filter(function(s) { return getTs(s) < cutoff; });
      if (old.length === 0) return state;
      var aggregates = {};
      for (var i = 0; i < old.length; i++) {
        var s = old[i];
        var ts = getTs(s);
        var dateKey = s.date || (ts > 0 ? new Date(ts).toISOString().slice(0, 10) : 'archived');
        var typeKey = s.type !== undefined ? s.type : (s.dhikrId !== undefined ? s.dhikrId : 'unknown');
        var key = dateKey + ':' + typeKey;
        if (!aggregates[key]) aggregates[key] = { date: dateKey, type: typeKey, dhikrId: typeKey, ts: ts, count: 0 };
        aggregates[key].count += (s.count || 1);
      }
      state.dhikrSessions = recent.concat(Object.values(aggregates));
      return state;
    }

    function compactXpDaily(state, nowMs) {
      var daily = state && state.xpDaily;
      if (!daily || typeof daily !== 'object') return state;
      var currentMs = typeof nowMs === 'number' ? nowMs : now();
      var cutoff = currentMs - 14 * DAY_MS;
      var keep = {};
      var archived = typeof daily._archived === 'number' ? daily._archived : 0;
      var keys = Object.keys(daily);
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (key.charAt(0) === '_') continue;
        var dateStr = key.indexOf('|') !== -1 ? key.split('|').pop() : key.split(':')[0];
        var dateMs = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(dateStr + 'T00:00:00').getTime() : NaN;
        if (dateMs >= cutoff) {
          keep[key] = daily[key];
        } else {
          archived += (typeof daily[key] === 'number' ? daily[key] : 0);
        }
      }
      if (archived > 0) keep._archived = archived;
      state.xpDaily = keep;
      return state;
    }

    function compactLogs(state, nowMs) {
      if (!state || !state.log || typeof state.log !== 'object') return { archivedPerfectDays: 0 };
      var currentMs = typeof nowMs === 'number' ? nowMs : now();
      var cutoff = formatDateKey(new Date(currentMs - 365 * DAY_MS));
      var perfectDays = 0;
      var keys = Object.keys(state.log);
      for (var i = 0; i < keys.length; i++) {
        var dk = keys[i];
        if (dk < cutoff) {
          var entry = state.log[dk] || {};
          var prayed = Object.values(entry.p || {}).filter(function(v) { return v; }).length;
          if (prayed >= 5) perfectDays++;
          delete state.log[dk];
        }
      }
      state.pdArchived = (state.pdArchived || 0) + perfectDays;
      state.pd = (state.pdArchived || 0) + Object.keys(state.log).filter(function(dateKey) {
        return Object.values((state.log[dateKey] && state.log[dateKey].p) || {}).filter(function(v) { return v; }).length >= 5;
      }).length;
      return { archivedPerfectDays: perfectDays };
    }

    function compactStorage(state, nowMs) {
      if (!state || typeof state !== 'object') return state;
      compactDhikrSessions(state, nowMs);
      compactXpDaily(state, nowMs);
      return state;
    }

    return {
      compactDhikrSessions: compactDhikrSessions,
      compactXpDaily: compactXpDaily,
      compactLogs: compactLogs,
      compactStorage: compactStorage
    };
  }

  if (typeof window !== 'undefined') {
    var defaultCompactor = createStateCompactor();
    defaultCompactor.create = createStateCompactor;
    window.createStateCompactor = createStateCompactor;
    window.StateCompaction = defaultCompactor;
    window.compactStorage = function(state, nowMs) {
      var target = state !== undefined ? state : window.S;
      return defaultCompactor.compactStorage(target, nowMs);
    };
  }
})();
