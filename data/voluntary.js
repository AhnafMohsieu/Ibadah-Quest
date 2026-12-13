const VOLUNTARY = [
  { id:'tahajjud',         name:'Tahajjud (Night Prayer)',  xp:72, cat:'Night Prayers' },
  { id:'tarawih',          name:'Tarawih (Ramadan)',        xp:64, cat:'Night Prayers' },
  { id:'ishraq',           name:'Ishraq (Sunrise)',         xp:24, cat:'Daily Voluntary' },
  { id:'duha',             name:'Duha (Forenoon)',          xp:21, cat:'Daily Voluntary' },
  { id:'awwabin',          name:'Awwabin (Maghrib–Isha)',   xp:15, cat:'Daily Voluntary' },
  { id:'tasbih',           name:'Salatul Tasbih',           xp:43, cat:'Daily Voluntary' },
  { id:'tahiyatul_masjid', name:'Tahiyatul Masjid',         xp:17, cat:'Daily Voluntary' },
  { id:'tahiyatul_wudu',   name:'Tahiyatul Wudu',           xp:9,  cat:'Daily Voluntary' },
  { id:'istikhara',        name:'Salatul Istikhara',        xp:30, cat:'Occasional Prayers' },
  { id:'tawbah',           name:'Salatul Tawbah',           xp:27, cat:'Occasional Prayers' },
  { id:'hajah',            name:'Salatul Hajah',            xp:19, cat:'Occasional Prayers' },
  { id:'shukr',            name:'Salatul Shukr',            xp:13, cat:'Occasional Prayers' },
  { id:'safar',            name:'Salatul Safar',            xp:11, cat:'Occasional Prayers' },
  { id:'janazah',          name:'Janazah (Funeral)',        xp:48, cat:'Special Events' },
  { id:'kusoof',           name:'Kusoof (Solar Eclipse)',   xp:39, cat:'Special Events' },
  { id:'khusoof',          name:'Khusoof (Lunar Eclipse)',  xp:36, cat:'Special Events' },
  { id:'istisqa',          name:'Istisqa (Rain Prayer)',    xp:33, cat:'Special Events' },
  { id:'eid_fitr',         name:'Eid al-Fitr Prayer',       xp:58, cat:'Special Events' },
  { id:'eid_adha',         name:'Eid al-Adha Prayer',       xp:53, cat:'Special Events' }
];

/* Non-overlapping daily XP bands: Tahajjud always #1, all 19 distinct, motivating yet below top 5-prayer totals */
const _VOL_XP_BANDS = {
  tahajjud:         [68, 76],
  tarawih:          [62, 67],
  eid_fitr:         [56, 61],
  eid_adha:         [51, 55],
  janazah:          [46, 50],
  tasbih:           [42, 45],
  kusoof:           [38, 41],
  khusoof:          [35, 37],
  istisqa:          [32, 34],
  istikhara:        [29, 31],
  tawbah:           [26, 28],
  ishraq:           [23, 25],
  duha:             [20, 22],
  hajah:            [18, 19],
  tahiyatul_masjid: [16, 17],
  awwabin:          [14, 15],
  shukr:            [12, 13],
  safar:            [10, 11],
  tahiyatul_wudu:   [8,  9]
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
