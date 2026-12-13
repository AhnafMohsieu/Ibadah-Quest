const VOLUNTARY = [
  { id:'tahajjud',         name:'Tahajjud (Night Prayer)',  xp:118, cat:'Night Prayers' },
  { id:'tarawih',          name:'Tarawih (Ramadan)',        xp:102, cat:'Night Prayers' },
  { id:'ishraq',           name:'Ishraq (Sunrise)',         xp:36,  cat:'Daily Voluntary' },
  { id:'duha',             name:'Duha (Forenoon)',          xp:31,  cat:'Daily Voluntary' },
  { id:'awwabin',          name:'Awwabin (Maghrib–Isha)',   xp:16,  cat:'Daily Voluntary' },
  { id:'tasbih',           name:'Salatul Tasbih',           xp:70,  cat:'Daily Voluntary' },
  { id:'tahiyatul_masjid', name:'Tahiyatul Masjid',         xp:19,  cat:'Daily Voluntary' },
  { id:'tahiyatul_wudu',   name:'Tahiyatul Wudu',           xp:7,   cat:'Daily Voluntary' },
  { id:'istikhara',        name:'Salatul Istikhara',        xp:46,  cat:'Occasional Prayers' },
  { id:'tawbah',           name:'Salatul Tawbah',           xp:41,  cat:'Occasional Prayers' },
  { id:'hajah',            name:'Salatul Hajah',            xp:23,  cat:'Occasional Prayers' },
  { id:'shukr',            name:'Salatul Shukr',            xp:13,  cat:'Occasional Prayers' },
  { id:'safar',            name:'Salatul Safar',            xp:10,  cat:'Occasional Prayers' },
  { id:'kusoof',           name:'Kusoof (Solar Eclipse)',   xp:63,  cat:'Special Sunnah' },
  { id:'khusoof',          name:'Khusoof (Lunar Eclipse)',  xp:57,  cat:'Special Sunnah' },
  { id:'istisqa',          name:'Istisqa (Rain Prayer)',    xp:51,  cat:'Special Sunnah' }
];

/* Non-overlapping daily XP bands: Tahajjud always #1, all 16 distinct, shuffles every day */
const _VOL_XP_BANDS = {
  tahajjud:         [112, 128],
  tarawih:          [96, 109],
  tasbih:           [67, 73],
  kusoof:           [61, 66],
  khusoof:          [55, 60],
  istisqa:          [49, 54],
  istikhara:        [44, 48],
  tawbah:           [39, 43],
  ishraq:           [34, 38],
  duha:             [30, 33],
  hajah:            [22, 25],
  tahiyatul_masjid: [18, 21],
  awwabin:          [15, 17],
  shukr:            [12, 14],
  safar:            [9,  11],
  tahiyatul_wudu:   [6,  8]
};

function _iqVolHash(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getDailyVolXp(id, dateKey) {
  const band = _VOL_XP_BANDS[id];
  if (!band) {
    const vp = VOLUNTARY.find(x => x.id === id);
    return vp ? vp.xp : 20;
  }
  const dk = dateKey || (typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10));
  const span = band[1] - band[0] + 1;
  return band[0] + (_iqVolHash(dk + ':vol:' + id) % span);
}

if (typeof window !== 'undefined') {
  window.getDailyVolXp = getDailyVolXp;
}
