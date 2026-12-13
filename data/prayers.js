const PRAYERS = [
  { id:'fajr',    name:'Fajr',    time:'Dawn',      xp:62 },
  { id:'dhuhr',   name:'Dhuhr',   time:'Noon',      xp:33, fri:{ name:'Jummah', xp:73 } },
  { id:'asr',     name:'Asr',     time:'Afternoon', xp:26 },
  { id:'maghrib', name:'Maghrib', time:'Sunset',    xp:41 },
  { id:'isha',    name:'Isha',    time:'Night',     xp:52 }
];

/* Deterministic daily XP bands (balanced proportions, Fajr highest regular Fard, shuffles each day) */
const _PRAYER_XP_BANDS = {
  fajr:    [58, 66],
  isha:    [48, 56],
  maghrib: [38, 45],
  dhuhr:   [30, 36],
  asr:     [24, 29],
  jummah:  [68, 78]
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
    fajr:    [16, 22],
    dhuhr:   [10, 14],
    jummah:  [16, 20],
    asr:     [7,  11],
    maghrib: [11, 15],
    isha:    [14, 18]
  },
  nafl: {
    dhuhr:   [3, 5],
    jummah:  [5, 8],
    maghrib: [3, 6],
    isha:    [4, 7]
  },
  witr: {
    isha:    [36, 44]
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
