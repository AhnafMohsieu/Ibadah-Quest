/* core/state-schema.js — Pure state schema defaults, tab remap, migration & normalization */
(function() {
  'use strict';

  var STATE_SCHEMA_VERSION = 2;

  // Tab consolidation: remap retired tab ids to their combined parents.
  // Every key verified against data/tab-groups.js — no key here is a live
  // tab id. Deliberately excluded: 'community' (now a live combined tab
  // itself — a stored lastTab of 'community' already means the combined
  // tab), plus 'prophets'/'sahaba'/'women' (still live in Names)
  // and 'science'/'dreams'/'modernhist'/'ancientprophets' (still live),
  // which were never retired and so never appear below.
  // NOTE: 'heart' below is the retired Heart tab; the live 'heart' entry
  // in tab-groups.js is a middle category id, never stored in lastTab
  // (lastTab holds leaf tab ids only), so the remap is safe.
  var TAB_REMAP = {
    purification:'worship-rulings', salahrules:'worship-rulings', sawmrules:'worship-rulings', hajjrules:'worship-rulings', hajj:'worship-rulings',
    zakatrules:'wealth-oaths', trade:'wealth-oaths', inheritance:'wealth-oaths', oaths:'wealth-oaths',
    ikhlas:'virtues', tawakkul:'virtues', patience:'virtues', hope:'virtues', fear:'virtues', loveofallah:'virtues', contentment:'virtues',
    heart:'vices-return', sins:'vices-return', repentance:'vices-return',
    manners:'character-path', zuhd:'character-path', sufism:'character-path', tazkiyah:'character-path', inspirations:'character-path', reflection:'character-path',
    family:'family-life', marriage:'family-life', parenting:'family-life',
    neighbors:'community', brotherhood:'community', sisterhood:'community', ummah:'community', antiracism:'community',
    orphans2:'service', elderly:'service', disabled:'service', poverty:'service', volunteering:'service',
    health:'wellness', tibb:'wellness', mentalhealth:'wellness',
    finance:'charity', zakatcalc:'charity', gratitude:'healthlog',
    rewards:'profile', growth:'progress',
    science:'seerah', civilisation:'seerah', battles:'seerah', dreams:'akhirah'
  };

  function formatDateKey(d) {
    var d2 = d || new Date();
    return d2.getFullYear() + '-' + (d2.getMonth() + 1).toString().padStart(2, '0') + '-' + d2.getDate().toString().padStart(2, '0');
  }

  function freshState(todayKey) {
    var t = todayKey || (typeof today === 'function' ? today() : formatDateKey(new Date()));
    return {
      log:{[t]:{p:{},d:{},v:{}}}, tp:0, td:{}, vc:{}, tj:0, pd:0, pdArchived:0, cs:0, bs:0, lad:t,
      xp:0, lv:1, ua:{}, ur:{}, sd:false, ab:null, tq:0, dq:[], qd:t, sfu:false,
      lbd:null, tdismiss:false, wq:[], mq:[], yq:[], lq:[], wqd:'', mqd:'', yqd:'', lqd:'',
      contentDate:t, duaIdx:[], quranIdx:[], sunnahIdx:[], dhikrIdx:[], dhikrCustom:[], dhikrFavorites:[],
      sitFavs:[], situationalXp:{},
      storiesIdx:[], hadithIdx:[], namesIdx:[], sinsIdx:[], punishmentsIdx:[],
      repentanceIdx:[], seerahIdx:[], tafsirIdx:[], mannersIdx:[],
      aqeedahIdx:[], familyIdx:[], healthIdx:[], financeIdx:[], ummahIdx:[], hajjIdx:[],
      sahabaIdx:[],
      questXP:{daily:0,weekly:0,monthly:0,yearly:0,lifetime:0},
      akhirahIdx:[], prophetsIdx:[], womenIdx:[], knowledgeIdx:[], heartIdx:[],
      jumuahIdx:[], marriageIdx:[], scienceIdx:[], wuduIdx:[], scholarsIdx:[],
      patienceIdx:[], workIdx:[], communityIdx:[], environmentIdx:[], travelIdx:[],
      fiqhIdx:[], arabicIdx:[], tawakkulIdx:[], ikhlasIdx:[], zuhdIdx:[],
      dawahIdx:[], civilisationIdx:[], battlesIdx:[], jannahIdx:[], jahannamIdx:[],
      graveIdx:[], signsIdx:[], dreamsIdx:[], parentingIdx:[], foodIdx:[], tibbIdx:[],
      youthIdx:[], techIdx:[], neighborsIdx:[],
      inspireIdx:[], dhikrCounters:{}, dhikrSessions:[], dhikrStats:{total:{},daily:{},streak:0,bestStreak:0,lastSessionDate:null,badges:[],achievements:[]},
      muhWeek:'', journeys:{}, journeyStats:{completed:[],currentStreaks:{},bestStreaks:{},totalCompleted:0,unlockedTiers:['7day'],history:[]}, gratitudeLog:{}, fastingDays:{}, memorized:0, memorizationList:[],
      morningDone:{}, eveningDone:{}, charity:{daily:0,monthly:0,given:0,monthStart:''},
      quranAudioReciter:7, hadithTTSLang:'ar', tafsirEdition:'ibnkathir', tafsirLookup:{surah:1,ayah:1},
      avatar:'', joinDate:null,
      healthLog:{}, financeLog:{},
      growthSettings:{visible:['garden']},
      theme:'light', seasonalAccent:true, numerals:'auto', bnTermMode:'namaz',
      scriptScale:1, soundEnabled:false, adhanAudio:'off', hijriOffset:0,
      quranScript:'uthmani', quranTranslation:'both',
      khatamGoal:{targetDays:30,pagesRead:0}, quranLastRead:null, hifzSrs:[],
      lastTab:'home', lastCat:null, lastSub:null, introSeen:false,
      onboarding:{complete:false,step:0},
      tour:{complete:false},
      notificationsEnabled:false, notificationLog:{},
      notificationSettings:{quietStart:'22:30',quietEnd:'04:30',prayers:{fajr:true,dhuhr:true,asr:true,maghrib:true,isha:true},offsets:{fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0},dailyCap:6},
      prayerSettings:{lat:23.8103,lng:90.4125,label:'Dhaka',method:1,paused:false,asrSchool:'hanafi',highLat:'middle',fajrAngle:18,ishaAngle:18,offsets:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0},mosqueTimes:{}},
      dhikrTapXpDay:{date:'',xp:0,cycles:0},
      personalGoals:[],
      seasonal:{active:null,ramadanQuests:[],hajjDays:0,eidRewards:[],arafahDone:false},
      xpDaily:{}, combos:{}, milestones:[], achievementShowcase:{featured:[],unlockedAt:{}},
      dailyRatings:{}, dailyReflections:{},
      lastDailyRitual:null, lastDailySummary:null, lastWeeklySummary:null, lastWeeklyConsistency:null,
      healthXpClaimed:{}, ownedTitles:[], activeTitle:null, ownedFrames:[], activeFrame:null,
      lastAllPrayersSurprise:null, dhikrSettings:{haptic:true},
      masjidCheckIns:[], dailyChallengeGoals:{dhikr:500,quranMinutes:20,prayers:5},
      qadaBacklog:{ counts:{ fajr:0, dhuhr:0, asr:0, maghrib:0, isha:0, witr:0 }, includeWitr:false, dailyPace:5, totalLogged:0, todayLogged:{} },
      schemaVersion:STATE_SCHEMA_VERSION, bookmarks:[]
    };
  }

  function migrateState(p, fromVersion) {
    var version = fromVersion || Number(p.schemaVersion) || 1;
    if (version < 2 && p.log && typeof p.log === 'object') {
      for (var dk in p.log) {
        var entry = p.log[dk];
        if (entry && entry.p && entry.p.Fajr && !entry.p.fajr) entry.p.fajr = entry.p.Fajr;
        if (entry && entry.p && entry.p.Fajr) delete entry.p.Fajr;
      }
    }
    p.schemaVersion = STATE_SCHEMA_VERSION;
    return p;
  }

  function normalizeState(value, todayKey) {
    var d = freshState(todayKey);
    var p = value && typeof value === 'object' ? value : d;
    var sourceVersion = Number(p.schemaVersion) || 1;
    for (var k of Object.keys(d)) if (!(k in p)) p[k] = d[k];
    if (p.lastTab && TAB_REMAP[p.lastTab]) p.lastTab = TAB_REMAP[p.lastTab];
    if (p.lastSub && TAB_REMAP[p.lastSub]) p.lastSub = TAB_REMAP[p.lastSub];
    if (p.lastCat === 'creed' || p.lastCat === 'names_main' || p.lastCat === 'library') p.lastCat = 'knowledge';
    if (p.lastCat === 'rewards' || p.lastCat === 'growth') p.lastCat = 'profile_main';
    if (p.growthSettings && Array.isArray(p.growthSettings.visible)) {
      p.growthSettings.visible = ['garden'];
    }
    if (p.lastActiveDate && typeof p.lastActiveDate === 'string') {
      if (!p.lad || p.lastActiveDate > p.lad) p.lad = p.lastActiveDate;
      delete p.lastActiveDate;
    }
    if (!Array.isArray(p.masjidCheckIns)) p.masjidCheckIns = [];
    if (!p.dailyChallengeGoals || typeof p.dailyChallengeGoals !== 'object') {
      p.dailyChallengeGoals = Object.assign({}, d.dailyChallengeGoals);
    } else {
      for (var gk of Object.keys(d.dailyChallengeGoals)) {
        if (!(gk in p.dailyChallengeGoals) || typeof p.dailyChallengeGoals[gk] !== 'number') {
          p.dailyChallengeGoals[gk] = d.dailyChallengeGoals[gk];
        }
      }
    }
    if (!p.qadaBacklog || typeof p.qadaBacklog !== 'object') {
      p.qadaBacklog = JSON.parse(JSON.stringify(d.qadaBacklog));
    } else {
      var qb = p.qadaBacklog;
      if (!qb.counts || typeof qb.counts !== 'object') qb.counts = {};
      ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'witr'].forEach(function(pk) {
        qb.counts[pk] = Math.max(0, Math.floor(Number(qb.counts[pk]) || 0));
      });
      qb.includeWitr = !!qb.includeWitr;
      qb.dailyPace = Math.max(1, Math.min(30, Math.floor(Number(qb.dailyPace) || 5)));
      qb.totalLogged = Math.max(0, Math.floor(Number(qb.totalLogged) || 0));
      if (!qb.todayLogged || typeof qb.todayLogged !== 'object') qb.todayLogged = {};
    }
    if (typeof p.log !== 'object' || typeof p.td !== 'object') return migrateState(p, sourceVersion);
    for (var dk in p.log) {
      var e = p.log[dk];
      if (!e || typeof e !== 'object') p.log[dk] = {p:{},d:{},v:{}};
      else { if (!e.p) e.p = {}; if (!e.d) e.d = {}; if (!e.v) e.v = {}; }
    }
    return migrateState(p, sourceVersion);
  }

  if (typeof window !== 'undefined') {
    window.STATE_SCHEMA_VERSION = STATE_SCHEMA_VERSION;
    window.TAB_REMAP = TAB_REMAP;
    window.StateSchema = {
      STATE_SCHEMA_VERSION: STATE_SCHEMA_VERSION,
      TAB_REMAP: TAB_REMAP,
      formatDateKey: formatDateKey,
      freshState: freshState,
      migrateState: migrateState,
      normalizeState: normalizeState
    };
    window.freshState = freshState;
    window.migrateState = migrateState;
    window.normalizeState = normalizeState;
  }
})();
