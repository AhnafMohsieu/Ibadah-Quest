/* ═══════════════════════════════════════════════════════
   Ibadah Quest — Central Icon Map (Google Noto Emoji)
   Every icon KEY → Noto emoji codepoint. The 128px PNG files live
   in assets/icons/ as emoji_u{code}.png (pre-fetched for offline PWA).
   ═══════════════════════════════════════════════════════ */

/* KEY → emoji character (plain-text contexts: confirm(), placeholders, confetti) */
const IQ_EMOJI = {
  'alert-triangle':'⚠️', 'award':'🏅', 'baby':'👶', 'bar-chart-3':'📊',
  'beads':'📿', 'bell':'🔔', 'book':'📕', 'book-open':'📖', 'bookmarks':'📑',
  'brain':'🧠', 'briefcase':'💼', 'building':'🏢', 'calendar':'📅',
  'calendar-check':'📆', 'calendar-days':'🗓️', 'lightbulb':'💡',
  'map':'🗺️', 'castle':'🏯', 'check':'✅', 'clipboard':'📋',
  'clock':'⏰', 'cloud-sun':'⛅', 'coffin':'⚰️',   'credit-card':'💳',
  'dna':'🧬', 'dollar-sign':'💵', 'droplets':'💧', 'eye':'👁️',
  'flame':'🔥', 'flower':'🌸', 'gem':'💎', 'gift':'🎁',
  'globe':'🌐', 'hand-heart':'🙏', 'handshake':'🤝', 'heart':'❤️',
  'home':'🏠', 'hourglass':'⌛', 'info':'ℹ️', 'kaaba':'🕋',
  'landmark':'🏛️', 'leaf':'🍃', 'lock':'🔒', 'log-out':'🚪',
  'medal':'🏅', 'megaphone':'📣', 'message-circle':'💬', 'microscope':'🔬',
  'monitor':'🖥️', 'moon':'🌙', 'mosque':'🕌', 'palette':'🎨',
  'pencil':'✏️', 'pen-tool':'🖊️', 'plane':'✈️', 'plus':'➕',
  'refresh-cw':'🔄', 'save':'💾', 'scales':'⚖️', 'scroll':'📜',
  'search':'🔍', 'settings':'⚙️', 'shield':'🛡️', 'sparkles':'✨',
  'sprout':'🌱', 'star':'⭐', 'sun':'☀️', 'sunrise':'🌅',
  'sunset':'🌇', 'target':'🎯', 'trash':'🗑️', 'trending-up':'📈',
  'trophy':'🏆', 'user':'🧑', 'users':'👥', 'utensils':'🍴',
  'wallet':'💰', 'x':'❌', 'zap':'⚡', 'anchor':'⚓',
  'cloud-lightning':'⛈️', 'waves':'🌊', 'tree':'🌳', 'circle':'⭕',
  'salad':'🥗', 'rocket':'🚀', 'crescent':'🌙', 'lantern':'🏮',
  'night':'🌃', 'snow':'❄️', 'coin':'🪙', 'door':'🚪',
  'diamond':'💠', 'sword':'⚔️', 'crown':'👑', 'rainbow':'🌈',
  'school':'🏫', 'bin':'🗑️', 'heartbeat':'💓', 'pill':'💊',
  'droplet':'💧', 'leafy':'🥬', 'globe2':'🌍', 'key':'🔑',
  'headphones':'🎧', 'city':'🌆', 'smile':'😄', 'family':'👪',
  'hand':'👋', 'bed':'🛏️', 'stethoscope':'🩺', 'clock2':'🕰️',
  'wave':'🌊', 'fountain':'⛲', 'milk':'🥛'
};

/* KEY → uppercase hex codepoint used to build emoji_u{code}.png filename */
const IQ_CODES = {
  'alert-triangle':'26A0', 'award':'1F3C5', 'baby':'1F476', 'bar-chart-3':'1F4CA',
  'beads':'1F4FF', 'bell':'1F514', 'book':'1F4D5', 'book-open':'1F4D6', 'bookmarks':'1F4D1',
  'brain':'1F9E0', 'briefcase':'1F4BC', 'building':'1F3E2', 'calendar':'1F4C5',
  'calendar-check':'1F4C6', 'calendar-days':'1F5D3', 'lightbulb':'1F4A1',
  'map':'1F5FA', 'castle':'1F3EF', 'check':'2705', 'clipboard':'1F4CB',
  'clock':'23F0', 'cloud-sun':'26C5', 'coffin':'26B0', 'credit-card':'1F4B3',
  'dna':'1F9EC', 'dollar-sign':'1F4B5', 'droplets':'1F4A7', 'eye':'1F441',
  'flame':'1F525', 'flower':'1F338', 'gem':'1F48E', 'gift':'1F381',
  'globe':'1F310', 'hand-heart':'1F64F', 'handshake':'1F91D', 'heart':'2764',
  'home':'1F3E0', 'hourglass':'231B', 'info':'2139', 'kaaba':'1F54B',
  'landmark':'1F3DB', 'leaf':'1F343', 'lock':'1F512', 'log-out':'1F6AA',
  'medal':'1F3C5', 'megaphone':'1F4E3', 'message-circle':'1F4AC', 'monitor':'1F5A5',
  'moon':'1F319', 'mosque':'1F54C', 'palette':'1F3A8', 'pencil':'270F',
  'pen-tool':'1F58B', 'plane':'2708', 'plus':'2795', 'refresh-cw':'1F504',
  'save':'1F4BE', 'scales':'2696', 'scroll':'1F4DC', 'search':'1F50D',
  'settings':'2699', 'shield':'1F6E1', 'sparkles':'2728', 'sprout':'1F331',
  'star':'2B50', 'sun':'2600', 'sunrise':'1F305', 'sunset':'1F307',
  'target':'1F3AF', 'trash':'1F5D1', 'trending-up':'1F4C8', 'trophy':'1F3C6',
  'user':'1F9D1', 'users':'1F465', 'utensils':'1F374', 'wallet':'1F4B0',
  'x':'274C', 'zap':'26A1', 'anchor':'2693', 'cloud-lightning':'26C8',
  'waves':'1F30A', 'tree':'1F333', 'circle':'2B55', 'salad':'1F951',
  'rocket':'1F680', 'crescent':'1F31B', 'lantern':'1F3EE', 'night':'1F303',
  'snow':'2744', 'coin':'1FA99', 'door':'1F6AA', 'diamond':'1F4A0',
  'sword':'2694', 'crown':'1F451', 'rainbow':'1F308', 'school':'1F3EB',
  'bin':'1F5D1', 'heartbeat':'1F493', 'pill':'1F48A', 'droplet':'1F4A7',
  'leafy':'1F96C', 'globe2':'1F30D', 'key':'1F511',
  'headphones':'1F3A7', 'smile':'1F604', 'family':'1F46A', 'city':'1F306',
  'stethoscope':'1FA7A', 'bed':'1F6CF', 'hourglass2':'231B', 'wave':'1F30A',
  'fountain':'26F2', 'milk':'1F95B',
  'microscope':'1F52C', 'hand':'1F44B', 'clock2':'1F570'
};

/* ID → KEY map for every tab, prayer, deed, feature & collection id */
const IQ_IDS = {
  /* Daily prayers + Jummah */
  'fajr':'sunrise', 'dhuhr':'sun', 'asr':'cloud-sun', 'maghrib':'sunset',
  'isha':'moon', 'jummah':'mosque',

  /* Voluntary prayers */
  'tahajjud':'night', 'witr':'moon', 'tarawih':'lantern', 'istikhara':'star',
  'tawbah':'hand-heart', 'hajah':'hand-heart', 'safar':'plane',
  'shukr':'sunrise', 'duha':'sun', 'ishraq':'sunrise', 'awwabin':'sunset',
  'tasbih':'beads', 'tahiyatul_masjid':'mosque', 'tahiyatul_wudu':'droplets',
  'janazah':'coffin', 'kusoof':'cloud-sun', 'khusoof':'moon',
  'istisqa':'cloud-lightning', 'eid_fitr':'sparkles', 'eid_adha':'crown',

  /* Daily tabs (flat ibadah group) */
  'today':'home', 'timer':'clock', 'quests':'scroll', 'journeys':'map',
  'morning':'sunrise', 'evening':'sunset', 'dhikr':'beads', 'situational':'heart',
  'extradeeds':'star', 'volprayers':'moon',
  'wudu':'droplets', 'salah':'mosque', 'fasting':'crescent', 'healthlog':'heartbeat',
  'finance':'wallet',
  'map-pin':'map', 'map-pin-off':'map',

  /* Profile tabs */
  'profile':'user', 'trophies':'trophy', 'progress':'bar-chart-3',
  'stats':'trending-up', 'rewards':'gift', 'growth':'sprout', 'profile_main':'user',

  /* Hadith collections */
  'bukhari':'book', 'muslim':'book-open', 'nawawi':'bookmarks',

  /* ── Knowledge groups (cat chips) ── */
  'knowledge':'book-open', 'ibadah':'mosque', 'library':'book',
  'names_main':'brain', 'allah_names':'moon', 'scholars_names':'book',

  /* quran_sunnah */
  'quran_sunnah':'book-open', 'quran':'book-open', 'tafsir':'book',
  'hadith':'bookmarks', 'sunnahs':'star', 'memorization':'brain',

  /* fiqh */
  'fiqh':'scales', 'purification':'droplets',
  'salahrules':'mosque',   'zakat':'wallet', 'zakatcalc':'coin', 'zakatrules':'wallet',
  'sawmrules':'crescent', 'hajj':'kaaba', 'hajjrules':'kaaba',
  'trade':'handshake', 'inheritance':'scroll', 'oaths':'handshake',

  /* creed / arabic */
  'creed':'book', 'arabic':'pencil', 'aqeedah':'book',

  /* heart */
  'heart':'heart', 'ikhlas':'hand-heart', 'tawakkul':'shield',
  'manners':'handshake', 'patience':'hourglass', 'gratitude':'sun',
  'sins':'alert-triangle', 'repentance':'hand-heart', 'zuhd':'leaf',
  'inspirations':'sparkles', 'sufism':'crescent', 'tazkiyah':'sprout',
  'fear':'cloud-sun', 'hope':'sun', 'loveofallah':'heart',
  'contentment':'smile', 'reflection':'pencil',

  /* society */
  'society':'users', 'family':'family', 'marriage':'gem',
  'parenting':'baby', 'charity':'hand-heart', 'orphans':'baby',
  'work':'briefcase', 'neighbors':'home', 'community':'users',
  'ummah':'globe', 'dawah':'megaphone', 'punishments':'scales',
  'brotherhood':'handshake', 'sisterhood':'users', 'orphans2':'baby',
  'elderly':'family', 'disabled':'user', 'antiracism':'heart',
  'poverty':'hand-heart', 'volunteering':'hand-heart',

  /* life */
  'life':'leaf', 'health':'heartbeat', 'tibb':'leaf', 'food':'utensils',
  'environment':'tree', 'travel':'plane', 'youth':'zap',
  'tech':'monitor', 'technology':'monitor', 'socialmedia':'globe',
  'ethics':'handshake', 'bioethics':'dna', 'modfinance':'dollar-sign',
  'politics':'landmark', 'green':'sprout', 'mentalhealth':'brain',
  'education':'school',

  /* history */
  'history':'clock', 'seerah':'scroll', 'sahaba':'users',
  'prophets':'crescent', 'women':'family', 'stories':'book-open',
  'battles':'sword', 'science':'monitor',

  /* hereafter */
  'hereafter':'moon', 'akhirah':'moon', 'jannah':'sparkles',
  'jahannam':'flame', 'grave':'coffin', 'signs':'clock', 'dreams':'moon',

  /* ── Library groups (tab-groups.js) ── */
  'dynasties':'landmark', 'umayyads':'crescent', 'abbasids':'book-open',
  'andalus':'palette', 'ottomans':'crown', 'mamluks':'shield',
  'seljuks':'moon', 'fatimids':'star', 'ayyubids':'sword',
  'modernhist':'trending-up', 'ancientprophets':'scroll',
  'cities':'building', 'mecca':'kaaba', 'medina':'kaaba',
  'jerusalem':'mosque', 'damascus':'mosque', 'baghdad':'mosque',
  'cairo':'mosque', 'cordoba':'palette', 'istanbul':'crown',
  'bukhara':'book', 'samarkand':'building',
  'arts':'palette', 'calligraphy':'pen-tool', 'architecture':'mosque',
  'geometry':'target', 'poetryart':'pen-tool', 'literature':'book-open',
  'nasheeds':'headphones', 'illumination':'sparkles', 'textiles':'palette',
  'ceramics':'palette', 'woodwork':'leaf', 'wood':'tree',
  'arabic_lang':'pencil', 'arabicgrammar':'pencil', 'vocab':'book-open',
  'rhetoric':'pen-tool', 'morphology':'pencil', 'pronunciation':'megaphone',
  'poetry':'pen-tool', 'proverbs':'lightbulb', 'etymology':'book-open',
  'dialects':'globe', 'scripts':'pencil',
  'philosophy':'brain', 'epistemology':'brain', 'ontology':'globe',
  'logic':'brain', 'kalam':'book', 'reason':'lightbulb',
  'freewill':'shield', 'problemofevil':'alert-triangle',
  'prophethood':'scroll', 'existence':'eye',

  /* Rewards shop (data/shop.js) */
  'r1':'medal', 'r2':'zap', 'r3':'gift', 'r4':'snow',
  'r5':'star', 'r6':'refresh-cw', 'r7':'shield', 'r8':'sword',
  'r9':'star', 'r10':'crown', 'r11':'snow', 'r12':'gem',
  'r13':'star', 'r14':'heart', 'r15':'sparkles', 'r16':'sword',
  'r17':'hand-heart', 'r18':'moon', 'r19':'gem', 'r20':'award',
  'r21':'crown', 'r22':'star', 'r23':'heart', 'r24':'sparkles',
  'r25':'kaaba', 'r26':'hand-heart', 'r27':'star',

  /* Compat aliases — keys used in code that previously resolved to '' (empty icon).
     Values reuse existing codepoints so the offline PNG set is unchanged. */
  'alert':'alert-triangle', 'arrow-left':'log-out',
  'bell-off':'x',
  'download':'save', 'upload':'refresh-cw',
  'snowflake':'snow',
  /* Category-id safety nets (generic renderers fall back to the id as icon key) */
  'core':'home', 'worship':'beads', 'tracking':'bar-chart-3',
  'names':'sparkles',
  'masjid':'mosque', 'compass':'target'
};

/* fallback KEY used when nothing matches */
const IQ_FALLBACK = 'sparkles';

/* Keyword auto-resolve for id strings (deeds, achievements, quests …) */
const IQ_AUTO = [
  ['quran', 'book-open'], ['tafsir', 'book'], ['hadith', 'bookmarks'],
  ['adhkar', 'beads'], ['dhikr', 'beads'], ['wudu', 'droplets'],
  ['fast', 'crescent'], ['sawm', 'crescent'], ['salam', 'handshake'],
  ['mesjid', 'mosque'], ['masjid', 'mosque'], ['pray', 'sunrise'],
  ['tahajjud', 'night'], ['istighfar', 'hand-heart'], ['taubah', 'hand-heart'],
  ['repentance', 'hand-heart'], ['charity', 'hand-heart'], ['sadaqah', 'hand-heart'],
  ['donate', 'hand-heart'], ['volunteer', 'hand-heart'], ['feed', 'utensils'],
  ['parents', 'family'], ['family', 'family'], ['marriage', 'gem'],
  ['parents', 'family'], ['sibling', 'family'], ['neighbor', 'home'],
  ['smile', 'smile'], ['greet', 'handshake'], ['salam', 'handshake'],
  ['kind', 'heart'], ['love', 'heart'], ['patient', 'hourglass'],
  ['gratitude', 'sun'], ['shukr', 'sun'], ['thank', 'hand-heart'],
  ['learn', 'book-open'], ['study', 'book-open'], ['read', 'book-open'],
  ['memorize', 'brain'], ['science', 'monitor'], ['research', 'search'],
  ['walk', 'map'], ['travel', 'plane'], ['journey', 'map'], ['hajj', 'kaaba'],
  ['umrah', 'kaaba'], ['health', 'heartbeat'], ['exercise', 'heartbeat'],
  ['water', 'droplets'], ['drink', 'milk'], ['day', 'sun'], ['streak', 'flame'],
  ['consisten', 'flame'], ['morning', 'sunrise'], ['evening', 'sunset'],
  ['night', 'moon'], ['book', 'book-open'], ['garden', 'sprout'],
  ['enviro', 'tree'], ['plant', 'sprout'], ['clean', 'sparkles'],
  ['money', 'dollar-sign'], ['finance', 'wallet'], ['saving', 'coin'],
  ['give', 'gift'], ['gift', 'gift'], ['music', 'headphones'],
  ['art', 'palette'], ['skill', 'zap'], ['work', 'briefcase'],
  ['discipline', 'shield'], ['forgiveness', 'hand-heart'], ['peace', 'sparkles'],
  ['self', 'user'], ['friend', 'users'], ['edeployment', 'globe'],
  ['salawat', 'star'], ['dua', 'hand-heart'], ['salam', 'handshake'],
  ['ayat', 'book-open'], ['tasbih', 'beads'], ['adhan', 'megaphone'],
  ['share_food', 'utensils'], ['animals', 'flower'], ['trash', 'bin'],
  ['rock', 'trash'], ['oppressed', 'shield'], ['sick', 'heartbeat'],
  ['elder', 'family'], ['orphan', 'baby'], ['anger', 'flame'],
  ['eyes', 'eye'], ['fault', 'eye'], ['backbit', 'alert-triangle'],
  ['tongue', 'message-circle'], ['words', 'message-circle'], ['suspicion', 'eye'],
  ['pride', 'scales'], ['advise', 'message-circle'], ['silent', 'lock'],
  ['invite', 'gift'], ['ilm', 'book-open'], ['teach', 'pencil'],
  ['knowledge', 'book-open'], ['scholar', 'award'], ['sponsor', 'hand-heart'],
  ['reflect', 'search'], ['lec', 'megaphone'], ['dars', 'users'],
  ['relative', 'family'], ['spouse', 'heart'], ['kids', 'baby'],
  ['women', 'family'], ['children', 'baby'], ['miswak', 'key'],
  ['truth', 'scales'],
  ['halal', 'check'], ['clothes', 'heart'], ['perfume', 'flower'],
  ['nails', 'pencil'], ['sleep', 'moon'], ['bed', 'moon'],
  ['bismillah', 'star'], ['eat', 'utensils'], ['praise', 'sun'],
  ['sneeze', 'hand-heart'], ['toilet', 'droplets'], ['home_', 'home'],
  ['pat_head', 'hand-heart'], ['reply', 'message-circle'],
  ['hug', 'hand-heart'], ['visit', 'map'], ['answer', 'message-circle'],
  /* achievements / generic words */
  ['first', 'star'], ['step', 'map'], ['achiever', 'award'],
  ['level', 'trending-up'], ['quest', 'scroll'],
  ['diversif', 'target'], ['flawless', 'gem'], ['hafiz', 'book-open'],
  ['generous', 'gift'], ['champion', 'trophy'], ['master', 'trophy'],
  ['keeper', 'shield'], ['legend', 'award'], ['soul', 'sparkles'],
  ['crown', 'crown'], ['streak', 'flame'], ['scholar', 'book-open'],
  ['warrior', 'sword'], ['guardian', 'shield'], ['seeker', 'target'],
  ['worshipper', 'moon'], ['servant', 'hand-heart'], ['light', 'sparkles'],
  ['bird', 'sunrise'], ['path', 'map'], ['ramadan', 'crescent'],
  ['eid', 'sparkles'], ['night', 'moon'], ['dawn', 'sunrise'],
  ['fajr', 'sunrise'], ['dhuhr', 'sun'], ['asr', 'cloud-sun'],
  ['maghrib', 'sunset'], ['isha', 'moon'], ['jummah', 'mosque'],
  ['witr', 'moon'], ['duha', 'sun'], ['tara', 'lantern'], ['qiyam', 'moon'],
  ['tahajjud', 'night'], ['voluntar', 'star'], ['consistent', 'flame'],
  ['golden', 'gem'], ['celestial', 'moon'], ['pure', 'sparkles'],
  ['friend', 'users'], ['flex', 'zap'], ['gratitude', 'sun']
];

function _iqAutoResolve(key) {
  if (typeof key !== 'string') return '';
  const s = key.toLowerCase();
  for (const kw of IQ_AUTO) {
    if (s.indexOf(kw[0]) !== -1) return kw[1];
  }
  return '';
}

/* Same keyword fallback but ranked by precedence: explicit map → keyword → none */
function _iqResolve(key) {
  if (typeof key !== 'string') key = '';
  return IQ_IDS[key] || _iqAutoResolve(key) || key;
}
function _iqFile(key) {
  const code = IQ_CODES[_iqResolve(key)];
  return code ? 'assets/icons/emoji_u' + code.toLowerCase() + '.png' : '';
}

/* Crisp 24x24 Lucide-style vector SVG paths for every IQ_EMOJI key */
const IQ_SVG_PATHS = {
  'alert-triangle':'<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  'award':'<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  'baby':'<circle cx="12" cy="12" r="9"/><path d="M9 14c1 1.5 5 1.5 6 0"/><line x1="9" y1="10" x2="9.01" y2="10"/><line x1="15" y1="10" x2="15.01" y2="10"/>',
  'bar-chart-3':'<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  'beads':'<circle cx="12" cy="5" r="2"/><circle cx="17.5" cy="8.5" r="2"/><circle cx="17.5" cy="15.5" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="6.5" cy="15.5" r="2"/><circle cx="6.5" cy="8.5" r="2"/>',
  'bell':'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  'book':'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  'book-open':'<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  'bookmarks':'<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  'brain':'<path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.04"/><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.04"/>',
  'briefcase':'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  'building':'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  'calendar':'<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  'calendar-check':'<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/>',
  'calendar-days':'<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  'lightbulb':'<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  'map':'<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>',
  'castle':'<path d="M22 20v-9H2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2Z"/><path d="M18 11V4H6v7"/><path d="M15 22v-4a3 3 0 0 0-3-3 3 3 0 0 0-3 3v4"/><path d="M2 11V7h4v4M18 11V7h4v4"/>',
  'check':'<path d="M20 6 9 17l-5-5"/>',
  'clipboard':'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  'clock':'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  'cloud-sun':'<path d="M12 2v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/><path d="M15.947 12.65a4 4 0 0 0-5.925-4.128"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/>',
  'coffin':'<path d="M9 2h6l3 7-4 13H10L6 9l3-7Z"/>',
  'credit-card':'<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
  'dna':'<path d="M2 15c6.667-6 13.333 0 20-6"/><path d="M9 22c1.798-1.998 2.518-3.995 2.807-5.993"/><path d="M15 2c-1.798 1.998-2.518 3.995-2.807 5.993"/><path d="m17 6-2.5-2.5"/><path d="m14 8-1-1"/><path d="m7 18 2.5 2.5"/>',
  'dollar-sign':'<line x1="12" y1="2" x2="12" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  'droplets':'<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',
  'eye':'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  'flame':'<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  'flower':'<circle cx="12" cy="12" r="3"/><path d="M12 16.5A4.5 4.5 0 1 1 7.5 12 4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 1 1 4.5 4.5 4.5 4.5 0 1 1-4.5 4.5"/>',
  'gem':'<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
  'gift':'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  'globe':'<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  'hand-heart':'<path d="M11 14h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 16"/><path d="m7 20 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><path d="M16 5.5a2.5 2.5 0 0 0-4.4-1.6L11 4.5l-.6-.6A2.5 2.5 0 0 0 6 5.5c0 1.8 2.5 3.6 5 5.5 2.5-1.9 5-3.7 5-5.5Z"/>',
  'handshake':'<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>',
  'heart':'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  'home':'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  'hourglass':'<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  'info':'<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  'kaaba':'<rect x="4" y="5" width="16" height="16" rx="1.5"/><line x1="4" y1="10" x2="20" y2="10"/><rect x="10" y="14" width="4" height="7"/>',
  'landmark':'<line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
  'leaf':'<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  'lock':'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'log-out':'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  'medal':'<path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><path d="M11 12 5.12 2.2"/><path d="m13 12 5.88-9.8"/><circle cx="12" cy="17" r="5"/>',
  'megaphone':'<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  'message-circle':'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  'microscope':'<path d="M6 18h8"/><path d="M3 22h18"/><path d="M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2"/><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/>',
  'monitor':'<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  'moon':'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  'mosque':'<path d="M12 3c-2.5 2-4 4.2-4 6.5V11h8V9.5C16 7.2 14.5 5 12 3Z"/><path d="M4 21V13a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8"/><path d="M2 21h20"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/><line x1="12" y1="1.5" x2="12" y2="3"/>',
  'palette':'<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2Z"/>',
  'pencil':'<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  'pen-tool':'<path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="m2 2 7.586 7.586"/><circle cx="11" cy="11" r="2"/>',
  'plane':'<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  'plus':'<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  'refresh-cw':'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  'save':'<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  'scales':'<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  'scroll':'<path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/>',
  'search':'<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  'settings':'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  'shield':'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
  'sparkles':'<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/>',
  'sprout':'<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8Z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2Z"/>',
  'star':'<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  'sun':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  'sunrise':'<path d="M12 2v8"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m8 6 4-4 4 4"/><path d="M16 18a4 4 0 0 0-8 0"/>',
  'sunset':'<path d="M12 10V2"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m16 6-4 4-4-4"/><path d="M16 18a4 4 0 0 0-8 0"/>',
  'target':'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  'trash':'<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  'trending-up':'<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
  'trophy':'<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  'user':'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  'users':'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  'utensils':'<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  'wallet':'<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  'x':'<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  'zap':'<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  'anchor':'<circle cx="12" cy="5" r="3"/><line x1="12" y1="22" x2="12" y2="8"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/>',
  'cloud-lightning':'<path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"/><path d="m13 12-3 5h4l-3 5"/>',
  'waves':'<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  'tree':'<path d="M12 22v-7"/><path d="M12 15a5 5 0 1 0-5-5c0 2.76 2.24 5 5 5Z"/><path d="M12 15a5 5 0 1 1 5-5c0 2.76-2.24 5-5 5Z"/>',
  'circle':'<circle cx="12" cy="12" r="10"/>',
  'salad':'<path d="M7 21h10"/><path d="M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z"/><path d="M11.38 12a2.4 2.4 0 0 1-.4-4.77 2.4 2.4 0 0 1 3.2-2.77 2.4 2.4 0 0 1 3.47-.63 2.4 2.4 0 0 1 3.37 3.37 2.4 2.4 0 0 1-1.1 3.7 2.51 2.51 0 0 1 .03 1.1"/>',
  'rocket':'<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>',
  'crescent':'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  'lantern':'<path d="M9 4h6"/><path d="M12 2v2"/><path d="M8 7h8l1.5 5.5L16 18H8l-1.5-5.5L8 7Z"/><path d="M9 21h6"/>',
  'night':'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/><path d="M19 3v4"/><path d="M21 5h-4"/>',
  'snow':'<line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/><path d="m20 16-4-4 4-4"/><path d="m4 8 4 4-4 4"/><path d="m16 4-4 4-4-4"/><path d="m8 20 4-4 4 4"/>',
  'coin':'<circle cx="12" cy="12" r="9"/><path d="M12 7v10"/>',
  'door':'<path d="M13 4h3a2 2 0 0 1 2 2v14"/><path d="M2 20h3"/><path d="M13 20h9"/><path d="M10 12v.01"/><path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z"/>',
  'diamond':'<path d="M6 3h12l4 6-10 13L2 9Z"/>',
  'sword':'<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/>',
  'crown':'<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>',
  'rainbow':'<path d="M22 17a10 10 0 0 0-20 0"/><path d="M6 17a6 6 0 0 1 12 0"/><path d="M10 17a2 2 0 0 1 4 0"/>',
  'school':'<path d="m4 6 8-4 8 4"/><path d="m18 10 4 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8l4-2"/><path d="M14 22v-4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v4"/><path d="M18 5v17"/><path d="M6 5v17"/>',
  'bin':'<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',
  'heartbeat':'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l1.5-2.5 2 5 1.5-2.5H20.8"/>',
  'pill':'<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
  'droplet':'<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
  'leafy':'<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/>',
  'globe2':'<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  'key':'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  'headphones':'<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  'city':'<rect x="3" y="8" width="7" height="13"/><rect x="14" y="3" width="7" height="18"/><path d="M6 12h1M6 16h1M17 7h1M17 11h1M17 15h1"/>',
  'smile':'<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
  'family':'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  'hand':'<path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/><path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  'bed':'<path d="M2 4v16"/><path d="M2 8h18a2 2 0 0 1 2 2v10"/><path d="M2 17h20"/><path d="M6 8v9"/>',
  'stethoscope':'<path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/>',
  'clock2':'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  'hourglass2':'<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
  'wave':'<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  'fountain':'<path d="M12 3v9"/><path d="M8 7c0-2.5 4-4 4-4s4 1.5 4 4"/><path d="M4 17h16"/><path d="M6 21h12"/><path d="M7 17c0-3 5-5 5-5s5 2 5 5"/>',
  'milk':'<path d="M8 2h8"/><path d="M9 2v2.789a4 4 0 0 1-.672 2.219l-.656.984A4 4 0 0 0 7 10.212V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9.789a4 4 0 0 0-.672-2.219l-.656-.984A4 4 0 0 1 15 4.788V2"/><path d="M7 15a6.472 6.472 0 0 1 5 0 6.47 6.47 0 0 0 5 0"/>'
};

/* HTML context — crisp vector SVG icon inheriting currentColor */
function iqIcon(key) {
  const k = _iqResolve(key);
  const paths = IQ_SVG_PATHS[k];
  if (!paths) return '';
  const safeLabel = String(key || '').replace(/"/g, '&quot;');
  return '<svg class="iq-icon iq-svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="' + safeLabel + '">' + paths + '</svg>';
}

/* Plain-text context — the emoji character itself */
function iqEmoji(key) {
  return IQ_EMOJI[_iqResolve(key)] || '';
}

/* Resolve the PNG path for a key or id (used when building<img> variants) */
function iqSrc(key) { return _iqFile(key); }

window.IQ_EMOJI = IQ_EMOJI;
window.IQ_CODES = IQ_CODES;
window.IQ_IDS = IQ_IDS;
window.iqIcon = iqIcon;
window.iqEmoji = iqEmoji;
window.iqSrc = iqSrc;