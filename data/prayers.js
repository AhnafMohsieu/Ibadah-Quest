const PRAYERS = [
  { id:'fajr',    name:'Fajr',    time:'Dawn',      xp:78 },
  { id:'dhuhr',   name:'Dhuhr',   time:'Noon',      xp:36, fri:{ name:'Jummah', xp:102 } },
  { id:'asr',     name:'Asr',     time:'Afternoon', xp:29 },
  { id:'maghrib', name:'Maghrib', time:'Sunset',    xp:46 },
  { id:'isha',    name:'Isha',    time:'Night',     xp:59 }
];

/* Deterministic daily XP bands (strictly distinct, Fajr highest regular prayer, shuffles each day) */
const _PRAYER_XP_BANDS = {
  fajr:    [72, 88],
  isha:    [54, 66],
  maghrib: [42, 51],
  dhuhr:   [34, 41],
  asr:     [26, 33],
  jummah:  [95, 115]
};

function _iqDayHash(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getDailyPrayerXp(id, isFriday, dateKey) {
  const key = (isFriday && id === 'dhuhr') ? 'jummah' : id;
  const band = _PRAYER_XP_BANDS[key];
  if (!band) {
    const pr = PRAYERS.find(x => x.id === id);
    return pr ? pr.xp : 30;
  }
  const dk = dateKey || (typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10));
  const span = band[1] - band[0] + 1;
  return band[0] + (_iqDayHash(dk + ':prayer:' + key) % span);
}

if (typeof window !== 'undefined') {
  window.getDailyPrayerXp = getDailyPrayerXp;
}
