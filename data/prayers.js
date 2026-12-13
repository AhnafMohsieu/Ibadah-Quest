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

const PRAYER_SEGMENTS = {
  fajr:    ['fard', 'sunnah'],
  dhuhr:   ['fard', 'sunnah', 'nafl'],
  asr:     ['fard', 'sunnah'],
  maghrib: ['fard', 'sunnah', 'nafl'],
  isha:    ['fard', 'sunnah', 'witr', 'nafl']
};

const _SEGMENT_BANDS = {
  sunnah: {
    fajr:    [18, 24],
    dhuhr:   [13, 17],
    jummah:  [19, 25],
    asr:     [8,  12],
    maghrib: [12, 16],
    isha:    [14, 18]
  },
  nafl: {
    dhuhr:   [5, 8],
    jummah:  [7, 10],
    maghrib: [4, 7],
    isha:    [3, 6]
  },
  witr: {
    isha:    [32, 42]
  }
};

function getDailyPrayerSegmentXp(id, seg, isFriday, dateKey) {
  if (seg === 'fard') return getDailyPrayerXp(id, isFriday, dateKey);
  const key = (isFriday && id === 'dhuhr') ? 'jummah' : id;
  const segMap = _SEGMENT_BANDS[seg];
  const band = segMap && segMap[key];
  if (!band) return 5;
  const dk = dateKey || (typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10));
  const span = band[1] - band[0] + 1;
  return band[0] + (_iqDayHash(dk + ':pseg:' + key + ':' + seg) % span);
}

if (typeof window !== 'undefined') {
  window.PRAYER_SEGMENTS = PRAYER_SEGMENTS;
  window.getDailyPrayerXp = getDailyPrayerXp;
  window.getDailyPrayerSegmentXp = getDailyPrayerSegmentXp;
}
