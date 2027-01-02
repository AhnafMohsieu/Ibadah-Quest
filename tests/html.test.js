'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const tabs = fs.readFileSync(path.join(root, 'data', 'tab-groups.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles', 'main.css'), 'utf8');
const renderDynamic = fs.readFileSync(path.join(root, 'core', 'dynamic.js'), 'utf8');
const renderQuranSrc = fs.readFileSync(path.join(root, 'core', 'render-quran.js'), 'utf8');
const renderHadithSrc = fs.readFileSync(path.join(root, 'core', 'render-hadith.js'), 'utf8');
const renderStatic = fs.readFileSync(path.join(root, 'core', 'static.js'), 'utf8');
const renderPrayers = fs.readFileSync(path.join(root, 'core', 'render-prayers.js'), 'utf8');
const renderCalendar = fs.readFileSync(path.join(root, 'core', 'calendar.js'), 'utf8');
const renderTabs = fs.readFileSync(path.join(root, 'core', 'tabs.js'), 'utf8');
const renderAll = renderDynamic + renderStatic + renderPrayers + renderCalendar;
const actions = fs.readFileSync(path.join(root, 'core', 'actions.js'), 'utf8');
const dhikr = fs.readFileSync(path.join(root, 'core', 'dhikr.js'), 'utf8');
const iqShell = fs.readFileSync(path.join(root, 'features', 'iq-shell.js'), 'utf8');

test('index.html has the streamlined feature containers', () => {
  assert.ok(html.includes('id="gardenArea"'));
  assert.ok(!html.includes('id="muhasabahEntry"'));
  assert.ok(!html.includes('id="muhasabahModal"'));
  assert.ok(html.includes('id="panel-journeys"'));
  assert.ok(html.includes('id="journeyArea"'));
  assert.ok(html.includes('id="panel-knowledge"'));
  assert.ok(html.includes('id="knowledgeLibraryArea"'));
  assert.ok(html.includes('id="panel-overview"'));
  assert.ok(html.includes('id="overviewArea"'));
});

test('situational dhikr favorites distinguish pinned and unpinned states', () => {
  assert.ok(renderStatic.includes("isFav ? iqIcon('star') : iqIcon('bookmark')"));
  assert.ok(renderStatic.includes('aria-label="${isFav ? \'Remove from favorites\' : \'Add to favorites\'}"'));
});

test('index.html loads the feature scripts in order without retired features', () => {
  const i1 = html.indexOf('data/journeys.js');
  const i2 = html.indexOf('features/garden.js');
  const i3 = html.indexOf('features/journeys.js');
  const i4 = html.indexOf('features/knowledge-library.js');
  assert.ok(i1 > -1 && i2 > -1 && i3 > -1 && i4 > -1);
  assert.ok(i1 < i2 && i2 < i3 && i3 < i4);
  assert.ok(i4 < html.indexOf('core/actions.js'));
  for (const retired of ['features/muhasabah.js', 'features/gallery.js', 'features/health.js', 'features/personal-goals.js']) {
    assert.ok(!html.includes(retired), retired + ' script must be removed');
  }
});

test('leaderboard panel is removed', () => {
  assert.ok(!html.includes('panel-leaderboard'));
});

test('Journeys tab is wired into the ibadah group', () => {
  assert.ok(tabs.includes("id: 'journeys'"));
});

test('index.html declares the PWA manifest and theme color', () => {
  assert.ok(html.includes('<link rel="manifest" href="manifest.json">'));
  assert.ok(html.includes('<meta name="theme-color" content="#054944">'));
});

test('index.html does NOT load Tailwind CDN', () => {
  assert.ok(!html.includes('tailwindcss'));
});

test('index.html theme-color uses iQ AA emerald-teal header base', () => {
  assert.ok(html.includes('content="#054944"'));
});

test('main.css uses Noor & Rhythm AA teal-emerald tokens', () => {
  assert.ok(css.includes('--accent: #07635d'));
  assert.ok(css.includes('--bg: #f2fbf8'));
});

test('index.html registers the service worker and update banner', () => {
  assert.ok(html.includes("navigator.serviceWorker.register('sw.js?v=73')"));
  assert.ok(html.includes("'SKIP_WAITING'"));
  assert.ok(html.includes('swUpdateBanner'));
});

test('index.html CSP permits the app\'s remote fetch and media hosts', () => {
  const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(csp, 'CSP meta tag must exist');
  const connect = csp[1].match(/connect-src ([^;]+)/);
  assert.ok(connect, 'connect-src directive must exist');
  for (const host of ['https://api.aladhan.com', 'https://cdn.jsdelivr.net', 'https://api.quran.com']) {
    assert.ok(connect[1].includes(host), 'connect-src must allow ' + host);
  }
  assert.ok(/media-src [^;]*https:\/\/verses\.quran\.com/.test(csp[1]),
    'media-src must allow verses.quran.com audio');
});

test('hadith/dhikr audio, offline fonts, and adhan modules wired cleanly', () => {
  assert.ok(html.includes('<script src="core/content-cache.js?v=1"></script>'));
  assert.ok(html.includes('<script src="core/audio.js?v=4"></script>'));
  assert.ok(html.includes('<script src="data/hadith-normalize.js?v=1"></script>'));
  assert.ok(html.includes('<script src="features/hadith-library.js?v=3" defer></script>'));
  assert.ok(html.includes('<script src="features/tafsir-library.js?v=4" defer></script>'));
  assert.ok(html.includes('styles/tokens.css?v=3'));
  assert.ok(html.includes('styles/main.css?v=79'));
  assert.ok(html.includes('features/daily-content.js?v=5'));
  assert.ok(html.includes('features/notifications.js?v=3'));
  assert.ok(html.includes('assets/vendor/adhan.umd.min.js'));
  assert.ok(!html.includes('fonts.googleapis.com'), 'Google Fonts CDN removed for offline privacy');
  assert.ok(!html.includes('cdn.jsdelivr.net/npm/chart.js'), 'Chart.js CDN removed in favor of offline Canvas charts');
  assert.ok(html.indexOf('core/content-cache.js') < html.indexOf('core/state.js'), 'cache module loads before state');
  assert.ok(html.indexOf('core/audio.js') < html.indexOf('core/static.js'), 'audio module loads before renderers');
  assert.ok(html.indexOf('features/tafsir-library.js') > html.indexOf('core/static.js'), 'deferred features load after renderers');
});

test('modal queue advances via callback contract, not dom polling', () => {
  const dialogsSrc = fs.readFileSync(path.join(root, 'core', 'dialogs.js'), 'utf8');
  assert.ok(dialogsSrc.includes('fn(runNextModal)'), 'each queued modal receives its continuation');
  assert.ok(dialogsSrc.includes('win._iqModalDone = null; setTimer(cb, 300)'), 'closeToastOverlay consumes the done-hook after the ~300ms gap');
  assert.ok(actions.includes(', 10000)') && dialogsSrc.includes('10000'), '10s watchdog force-advance retained');
});

test('shell surfaces use clean borders and rounded corners', () => {
  assert.ok(css.includes('backdrop-filter'));
  assert.ok(css.includes('border-radius'));
  assert.ok(css.includes('.bnav-btn.active'));
});



test('cards use clean borders and accent colors', () => {
  assert.ok(css.includes('.card-item:hover') || css.includes('.card-item'));
  assert.ok(css.includes('background: var(--card-bg)') || css.includes('.content-card'));
  const cardClasses = ['.card-item', '.vol-card', '.deed-card', '.content-card', '.prayer-card', '.spiritual-card'];
  assert.ok(cardClasses.some((sel) => {
    const idx = css.indexOf(sel);
    return idx > -1 && css.slice(idx, idx + 400).includes('var(--card-border)');
  }));
});

test('redesign keeps core markers and PWA meta intact', () => {
  assert.ok(html.includes('rel="manifest"'));
  assert.ok(html.includes('gardenArea'));
  assert.ok(tabs.includes("id: 'journeys'"));
});

test('Noor & Rhythm tokens support Light, Dark, and OLED Night themes cleanly', () => {
  const tokensCss = fs.readFileSync(path.join(root, 'styles', 'tokens.css'), 'utf8');
  assert.ok(css.includes('--bg: #f2fbf8'));
  assert.ok(css.includes('--accent: #07635d'));
  assert.ok(tokensCss.includes('html[data-theme="dark"]'));
  assert.ok(tokensCss.includes('html[data-theme="night"]'));
  assert.ok(actions.includes('iqSetTheme'));
  assert.ok(html.includes('styles/tokens.css?v=3'));
  assert.ok(!fs.existsSync(path.join(root, 'core', 'themes.js')), 'legacy core/themes.js remains deleted');
});

test('app shell has tab content container', () => {
  assert.ok(html.includes('id="mainContent"'), 'tab content container missing');
});

test('tab controller: switchTab dispatches renderTab', () => {
  assert.ok(actions.includes('switchTab') || renderTabs.includes('function switchTab'), 'switchTab function missing');
  assert.ok(actions.includes("App.switchTab") || renderTabs.includes('window.switchTab = switchTab'), 'App.switchTab export missing');
  assert.ok(actions.includes('renderTab') || renderTabs.includes('function renderTab'), 'renderTab dispatch missing');
  assert.ok(renderAll.includes('renderTop') || renderTabs.includes('renderTopBar'), 'renderTop function missing');
});

test('intro overlay uses CSS vars for theme accent', () => {
  assert.ok(css.includes('.intro-bismillah'), 'intro-bismillah class missing');
  assert.ok(css.includes('.intro-btn'), 'intro-btn class missing');
  assert.ok(css.includes('var(--accent)'), 'intro must reference a theme CSS var');
});

test('theme-accent is defined as a CSS var and used in component styles', () => {
  assert.ok(css.includes('--accent:'), '--accent CSS var not defined');
  assert.ok(css.includes('var(--accent)'), 'theme var not used anywhere in CSS');
});

test('theme families have animation transitions in CSS', () => {
  assert.ok(css.includes('transition'), 'transition property missing');
  assert.ok(css.includes('var(--transition)') || css.includes('transition:'), 'transition token missing');
});

test('index.html removes retired armor/heart growth containers and uses unified knowledgeLibraryArea', () => {
  assert.ok(!html.includes('id="armorArea"'), 'armorArea should be removed');
  assert.ok(!html.includes('id="growthHeartArea"'), 'growthHeartArea should be removed');
  assert.ok(html.includes('id="knowledgeLibraryArea"'), 'knowledgeLibraryArea missing');
  assert.ok(!html.includes('features/spiritual-growth/'), 'spiritual-growth extra widgets removed');
});

test('streamlined spiritual growth keeps one peaceful garden in panel-overview', () => {
  assert.ok(html.includes('id="gardenArea"'), 'gardenArea missing');
  assert.ok(html.slice(html.indexOf('id="panel-overview"'), html.indexOf('id="panel-trophies"')).includes('id="gardenArea"'),
    'gardenArea must live in panel-overview');
  for (const retired of ['lanternArea', 'mosqueArea', 'boatArea', 'keysArea', 'ramadanArea', 'laylatArea']) {
    assert.ok(!html.includes(`id="${retired}"`), `retired widget container ${retired} must be removed`);
  }
});

test('spiritual and garden cards get aligned grid sizing', () => {
  assert.ok(css.includes('.garden-tree svg'), 'garden SVG needs explicit sizing');
  assert.ok(css.includes('min-width: 0') || css.includes('min-width:0'), 'spiritual-info needs min-width guard');
  assert.ok(css.includes('align-items: stretch') && css.includes('.growth-tab-grid'), 'growth grid needs stretch alignment');
});

test('99 Names tab renders premium golden centered name cards', () => {
  const fnIdx = renderAll.indexOf('function renderNames');
  assert.ok(fnIdx > -1, 'renderNames must exist');
  const body = renderAll.slice(fnIdx, fnIdx + 1200);
  assert.ok(body.includes('name-card'), 'names must use scoped name-card class');
  assert.ok(body.includes('"content-arabic name-an"'), 'arabic must get centered golden styling');
  assert.ok(body.includes('name-roman'), 'transliterated name must be rendered');
  assert.ok(body.includes('content-card name-card'), 'card must combine content-card and name-card');
});

test('99 Names name-card styles exist', () => {
  assert.ok(css.includes('.name-card'), 'name-card style missing');
  assert.ok(css.includes('.name-an'), 'arabic name style missing');
  assert.ok(css.includes('.name-roman'), 'transliterated name style missing');
  const anIdx = css.indexOf('.name-card .name-an');
  assert.ok(anIdx > -1, 'arabic golden style missing');
  assert.ok(css.slice(anIdx, anIdx + 300).includes('var(--accent)'), 'arabic must use accent token');
  assert.ok(css.slice(anIdx, anIdx + 300).includes('text-align: center'), 'arabic must be centered');
});

test('dhikr reset button renders icon without leaked concatenation text', () => {
  const fnIdx = renderAll.indexOf('function renderDhikrCounter');
  assert.ok(fnIdx > -1, 'renderDhikrCounter must exist');
  const fnEnd = renderAll.indexOf('\n  function ', fnIdx + 20);
  const body = renderAll.slice(fnIdx, fnEnd > -1 ? fnEnd : fnIdx + 3000);
  assert.ok(body.includes("App.resetDhikr()"), 'reset button must call resetDhikr');
  assert.ok(body.includes("${iqIcon('refresh-cw')}") && body.includes("_t('Reset')"), 'reset icon and localized label must interpolate cleanly');
  assert.ok(body.includes('refresh-cw'), 'refresh icon referenced');
});

test('dhikr tap grants per-tap XP, completion bonus, and auto-resets counter', () => {
  const fnIdx = dhikr.indexOf('function tapDhikr');
  assert.ok(fnIdx > -1, 'tapDhikr must exist in core/dhikr.js');
  const endIdx = dhikr.indexOf('function checkDhikrBadges', fnIdx);
  const body = dhikr.slice(fnIdx, endIdx > -1 ? endIdx : fnIdx + 3200);
  assert.ok(body.includes('let gain = 1'), 'per-tap dhikr XP +1 missing');
  assert.ok(body.includes('gain += 20'), 'dhikr completion bonus +20 missing');
  assert.ok(body.includes('S.dhikrCounters[idx] = 0'), 'counter must auto-reset on completion');
  assert.ok(body.includes('applyXpDelta(gain'), 'xp must flow through applyXpDelta (level recompute lives there)');
});

test('fasting toggle grants 50 XP on day checked and revokes on uncheck', () => {
  const fnIdx = renderAll.indexOf('function toggleFasting');
  assert.ok(fnIdx > -1, 'toggleFasting must exist');
  const body = renderAll.slice(fnIdx, fnIdx + 700);
  assert.ok(body.includes('applyXpDelta(50)'), 'fasting day must grant 50 XP via applyXpDelta');
  assert.ok(body.includes('spendXp(50)'), 'unchecking must revoke XP clamped at zero via spendXp');
});

test('retired health.js is removed from disk', () => {
  assert.ok(!fs.existsSync(path.join(root, 'features', 'health.js')), 'features/health.js must be deleted');
  assert.ok(!html.includes('id="panel-healthlog"'), 'panel-healthlog must be removed');
});

test('prayer sheet renders its countdown and times grid inside #iqPrayerSheet', () => {
  assert.ok(html.includes('id="iqPrayerSheet"'), 'prayer slide-over sheet present');
  assert.ok(html.includes('id="iqPrayerSheetBody"'), 'prayer sheet body present');
  assert.ok(html.includes('id="timerArea"'), 'countdown area present');
  assert.ok(html.includes('id="prayerNamesArea"'), 'prayer names area present');
  assert.ok(html.includes('id="prayerTimesArea"'), 'prayer times grid area present');
  assert.ok(renderAll.includes("prayertimes: renderPrayerTimes"),
    'renderPrayerTimes must be wired into PANEL_RENDERERS');
  assert.ok(css.includes('.prayer-times-grid') && css.includes('.pt-card'),
    'prayer times grid styles present');
});

test('top-bar: orphan renderTip call is removed from renderTab', () => {
  assert.ok(!actions.includes('window.renderTip()') && !renderTabs.includes('window.renderTip()'), 'orphan renderTip() must not be called');
  assert.ok(!actions.includes('renderTip();') && !renderTabs.includes('renderTip();'), 'renderTip reference must be gone');
  assert.ok(actions.includes('window.renderTopBar();') || renderTabs.includes('window.renderTopBar();'), 'renderTopBar still called from renderTab');
});

test('top-bar: updateTopBar delegates to renderTopBar (single writer)', () => {
  const fnIdx = actions.indexOf('function updateTopBar');
  const fnIdxTabs = renderTabs.indexOf('function updateTopBar');
  const idx = fnIdx > -1 ? fnIdx : fnIdxTabs;
  const src = idx > -1 ? (fnIdx > -1 ? actions : renderTabs) : '';
  assert.ok(idx > -1, 'updateTopBar must exist');
  assert.ok(src.includes('window.renderTopBar'), 'updateTopBar must call renderTopBar');
  assert.ok(!src.includes("getElementById('tbXP')"), 'updateTopBar must not write pills directly');
  assert.ok(!src.includes("getElementById('tbStreak')"), 'updateTopBar must not write streak directly');
});

test('decluttered Home hero prioritizes daily worship cues while topbar keeps level/XP telemetry', () => {
  for (const id of ['tbLevel','tbTitle','tbXP','tbStreak','iqHeroChallenge','prayerArea','iqFeedArea']) {
    assert.ok(html.includes(`id="${id}"`), `missing hero/telemetry id ${id}`);
  }
  assert.ok(html.includes('Ibadah Quest'), 'app title must be present');
  assert.ok(!html.includes('id="bonusArea"') && !html.includes('id="comboDisplay"'), 'clutter bonus/combo divs removed');
});

test('hero renderers are real and wired into renderDynamic', () => {
  assert.ok(renderAll.includes("getElementById('xpBar')"), 'renderLv must update xpBar');
  assert.ok(renderAll.includes("getElementById('lvTitle')"), 'renderLv must update lvTitle');
  assert.ok(renderAll.includes('STREAK_MSGS'), 'renderStr must use STREAK_MSGS');
  assert.ok(renderAll.includes("getElementById('bestStr')"), 'renderStr must update bestStr');
  assert.ok(renderAll.includes("getElementById('headerCrescent')"), 'renderLv must fill the moon');
  assert.ok(renderAll.includes("getElementById('streakFire')"), 'renderStr must fill the flame');
  assert.ok(renderAll.includes("lv: renderLv"), 'renderLv wired into PANEL_RENDERERS');
  assert.ok(renderAll.includes("str: renderStr"), 'renderStr wired into PANEL_RENDERERS');
  assert.ok(renderAll.includes("topbar: renderTopBar"), 'renderTopBar wired into PANEL_RENDERERS');
});

test('hero+topbar refresh on home tab', () => {
  const homeCall = actions.slice(actions.indexOf("name === 'home'"));
  assert.ok(homeCall.includes('window.renderTopBar();') || renderTabs.includes('window.renderTopBar();'), 'renderTab(home) calls renderTopBar');
});

test('3-dot drawer removes multi-theme/dark-mode controls from drawer footer', () => {
  assert.ok(!html.includes('Cycle Theme'), 'Cycle Theme button must be removed from 3-dot drawer');
  assert.ok(!actions.includes('toggleTheme') && !actions.includes('setTheme'), 'theme switcher actions removed from App facade');
});

test('sanctuary hero styles exist cleanly', () => {
  assert.ok(css.includes('.iq-sanctuary-hero'), 'sanctuary hero style missing');
  assert.ok(css.includes('.xp-inner'), 'xp bar style missing');
  assert.ok(css.includes('.best-num'), 'best number style missing');
});

test('worship-first Home keeps hero-strip streamlined and sanctuary panels intact without left rail', () => {
  const stripIdx = html.indexOf('class="hero-strip"');
  assert.ok(stripIdx > -1, 'hero-strip wrapper missing');
  assert.ok(html.includes('id="dateLine"'), 'dateLine missing');
  assert.ok(html.includes('id="iqHeroChallenge"') && html.includes('id="prayerArea"'), 'sanctuary hero panels missing');
  assert.ok(!html.includes('id="iqLeftRail"'), 'retired desktop navigation rail must be removed');
  assert.ok(css.includes('.hero-strip'), 'hero-strip styles missing');
});

test('bottom nav dock exists as 5-tab floating pill without center FAB', () => {
  assert.ok(html.includes('id="bnav"'), 'bottom nav missing');
  for (const c of ['ibadah', 'quests', 'worship', 'knowledge', 'profile_main']) {
    assert.ok(html.includes(`data-cat="${c}"`), `bottom nav missing ${c}`);
  }
  assert.ok(!html.includes('data-cat="library"'), 'library must be removed from bottom dock');
  assert.ok(!html.includes('id="bnavCenterFab"'), 'retired center challenge button must be removed');
  assert.ok(html.includes('class="bnav-btn'), 'bnav-btn class missing');
  assert.ok(css.includes('.bnav'), 'bnav styles missing');
  assert.ok(css.includes('.bnav-btn'), 'bnav-btn styles missing');
  assert.ok(css.includes('.bnav{position:fixed'), 'bottom nav must be fixed so it is visible on phones');
  assert.ok(css.includes('padding-bottom: calc(84px + env(safe-area-inset-bottom, 0px))'),
    'shell must reserve clearance for the fixed bottom nav');
});

test('boot post-defer hook re-renders only deferred panels (no full double-render)', () => {
  // render/dynamic.js must define + export a deferred-only renderer.
  assert.ok(renderDynamic.includes('function renderDeferred'), 'renderDeferred must exist');
  assert.ok(renderDynamic.includes('window.renderDeferred = renderDeferred'), 'renderDeferred must be exported');
  assert.ok(renderDynamic.includes('DEFERRED_PANELS'), 'renderDeferred must use a deferred-panel list');
  // actions.js postDeferHook must call renderDeferred, not renderAll (which would
  // re-render the ~13 already-correct direct panels a second time).
  assert.ok(actions.includes('window.renderDeferred'), "actions must call window.renderDeferred in postDeferHook");
  const hookIdx = actions.indexOf('postDeferHook = function');
  const hookEnd = actions.indexOf('\n      };', hookIdx);
  const body = actions.slice(hookIdx, hookEnd);
  assert.ok(body.includes('renderDeferred'), 'postDeferHook must use renderDeferred');
});

test('focus-visible and reduced-motion polish present', () => {
  assert.ok(css.includes(':focus-visible'), 'focus-visible rings missing');
  assert.ok(css.includes('prefers-reduced-motion'), 'reduced-motion guard missing');
  assert.ok(css.includes('#deedArea .deed-card'), 'desktop 2-col deed grid missing');
});

test('mobile drawer & MPA nav preserve responsive padding and grid structure', () => {
  const mqIdx = css.indexOf('@media (max-width: 600px)');
  assert.ok(mqIdx > -1, 'mobile media query must exist');
  const mobileBlock = css.slice(mqIdx, mqIdx + 600);
  assert.ok(mobileBlock.includes('gap:'), 'mobile gap must exist');
  const ptGridIdx = css.indexOf('.prayer-times-grid');
  assert.ok(ptGridIdx > -1, '.prayer-times-grid must exist');
});

test('phone layout prevents horizontal overflow', () => {
  const phoneBlock = css.slice(css.lastIndexOf('@media (max-width: 600px)'));
  assert.ok(phoneBlock.includes('overflow-x:clip'),
    'phone layout must clip horizontal overflow');
});

test('phone sweep: 44px touch floor and component target bumps', () => {
  const phoneBlock = css.slice(css.lastIndexOf('@media (max-width: 600px)'));
  assert.ok(phoneBlock.includes('button:not(.carousel-dot):not(.bnav-btn):not(.iq-quick-pill){min-height:44px;min-width:44px'),
    'global 44px interactive floor missing');
  assert.ok(phoneBlock.includes('.verify-btn{min-height:44px;padding:10px 16px}'),
    'verify buttons must reach 44px');
  assert.ok(phoneBlock.includes('.quest-check{width:40px;height:40px}'),
    'fasting checkbox must reach 40px');
  assert.ok(phoneBlock.includes('.cal-nav button{min-width:44px;min-height:44px}'),
    'calendar nav buttons must reach 44px');
  assert.ok(phoneBlock.includes('.filter-btn{min-height:40px}'),
    'stats range chips must reach 40px');
  assert.ok(phoneBlock.includes('.growth-tab-toggle{min-height:36px}'),
    'growth toggles must reach 36px');
  assert.ok(phoneBlock.includes('input[type="date"]'),
    'date inputs must be covered by the 16px rule');
});

test('phone sweep: calendar and finance labels stop overflowing', () => {
  const phoneBlock = css.slice(css.lastIndexOf('@media (max-width: 600px)'));
  assert.ok(phoneBlock.includes('.cal-grid{grid-template-columns:repeat(7,minmax(0,1fr))'),
    'calendar grid must squeeze to viewport');
  assert.ok(phoneBlock.includes('.cal-day{min-height:36px;font-size:0.72rem}'),
    'calendar day cells must fit');
  assert.ok(phoneBlock.includes('.finance-item-label{white-space:normal;overflow-wrap:break-word}'),
    'finance labels must wrap');
});

test('3-tier tab bars are removed from SPA canvas and remodeled into 3-dot drawer', () => {
  assert.ok(!html.includes('tier-nav-container'), 'tier-nav-container must be removed from index.html');
  assert.ok(!html.includes('tier1-tabs'), 'tier1-tabs must be removed from index.html');
  assert.ok(!html.includes('id="tier2Tabs"'), 'tier2Tabs must be removed from index.html');
  assert.ok(!html.includes('id="tier3Tabs"'), 'tier3Tabs must be removed from index.html');
  assert.ok(!html.includes('features/nav-collapse.js'), 'nav-collapse script must be removed');
  assert.ok(!fs.existsSync(path.join(root, 'features', 'nav-collapse.js')), 'features/nav-collapse.js must be deleted');
  assert.ok(!css.includes('.tier-nav-container'), 'unused .tier-nav-container CSS must be removed');
  assert.ok(!css.includes('.nav-compact'), 'unused .nav-compact CSS must be removed');
});

test('Mood feature is fully removed', () => {
  const achievements = fs.readFileSync(path.join(root, 'data', 'achievements.js'), 'utf8');
  const stateSrc = fs.readFileSync(path.join(root, 'core', 'state.js'), 'utf8') +
    fs.readFileSync(path.join(root, 'core', 'state-schema.js'), 'utf8');
  const iconsSrc = fs.readFileSync(path.join(root, 'data', 'icons.js'), 'utf8');
  assert.ok(!tabs.includes("label: 'Mood'"), 'tab-groups must not list a Mood tab');
  assert.ok(!html.includes('panel-mood'), 'index.html must not have panel-mood');
  assert.ok(!html.includes('moodArea'), 'index.html must not have moodArea');
  assert.ok(!html.includes('pools/mood.js'), 'index.html must not load pools/mood.js');
  assert.ok(!html.includes('features/mood.js'), 'index.html must not load features/mood.js');
  assert.ok(!renderTabs.includes('panel-mood'), 'tabs.js must not reference panel-mood');
  assert.ok(!renderDynamic.includes('renderMoodTab'), 'dynamic.js must not call renderMoodTab');
  assert.ok(!stateSrc.includes('moodLog'), 'state.js must not have moodLog');
  assert.ok(!achievements.includes('Mood Tracker') && !achievements.includes('Reflection') && !achievements.includes('Gratitude Journal') && !achievements.includes('FirstReflection'),
    'achievements must not have mood/reflection/gratitude-journal entries');
  assert.ok(!iconsSrc.includes("'mood':'rainbow'") && !iconsSrc.includes("'great':'sun'") && !iconsSrc.includes("['mood', 'cloud-sun']"),
    'icons.js must not have mood mappings');
  assert.ok(!css.includes('.mood-btn') && !css.includes('.mood-streak'), 'main.css must not have mood styles');
  assert.ok(!fs.existsSync(path.join(root, 'features', 'mood.js')), 'features/mood.js must be deleted');
  assert.ok(!fs.existsSync(path.join(root, 'data', 'pools', 'mood.js')), 'data/pools/mood.js must be deleted');
});

test('situational dhikr panel is wired in worship section', () => {
  const relatable = fs.readFileSync(path.join(root, 'data', 'relatable-dhikr.js'), 'utf8');
  assert.ok(html.includes('id="panel-situational"'), 'panel-situational missing from index.html');
  assert.ok(html.includes('id="situationalArea"'), 'situationalArea div missing');
  assert.ok(html.includes('data/relatable-dhikr.js'), 'relatable-dhikr.js script tag missing');
  assert.ok(renderAll.includes('renderSituationalDhikr'), 'renderSituationalDhikr must exist');
  assert.ok(renderTabs.includes("situational:'renderSituationalDhikr'"), 'lazy render must map situational');
  assert.ok(relatable.includes('SITUATIONAL_DHIKR'), 'SITUATIONAL_DHIKR data must exist');
  assert.ok(css.includes('.situational-grid'), 'situational-grid CSS missing');
  assert.ok(css.includes('.situational-card'), 'situational-card CSS missing');
});

test('index.html has no duplicate element ids', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  assert.deepEqual(dupes, [], 'duplicate ids found: ' + dupes.join(', '));
});

test('retired healthlog panel is removed from index.html and tab-groups', () => {
  assert.ok(!tabs.includes("id: 'healthlog'"), 'healthlog tab removed from tab-groups');
  assert.ok(!html.includes('id="panel-healthlog"'), 'panel-healthlog removed from index.html');
  assert.ok(!html.includes('id="healthlogArea"'), 'healthlogArea removed from index.html');
});

test('small phones get compact stacked bnav labels and hero polish', () => {
  const i = css.indexOf('@media (max-width: 360px)');
  assert.ok(i > -1, '360px block missing');
  const b = css.slice(i, i + 900);
  assert.ok(b.includes('.bnav-label{font-size:var(--fs-2xs);}'),
    'bnav labels must shrink on small phones');
});

test('calm rendering: no fade replay, finite shimmers, no layout transitions', () => {
  const i = css.indexOf('.tab-panel.active {');
  assert.ok(i > -1, 'tab-panel.active rule missing');
  assert.ok(!css.slice(i, i + 120).includes('animation'),
    'tab switch must not replay a fade animation');
  assert.ok(!html.includes('animation:fadeIn'),
    'inline critical CSS must not replay fade either');
  assert.ok(css.includes('xpShimmer 2s ease-in-out 3'),
    'xp shimmer must be finite');
  assert.ok(css.includes('skeleton-shimmer 1.5s ease-in-out 3'),
    'skeleton shimmer must be finite');
  assert.ok(!css.includes('pulse 1.2s infinite') && !css.includes('pulse 1.2s 3'),
    'audio play pulse animation must be disabled');
  assert.ok(!css.includes('muhPulse 2s ease-in-out infinite') && !css.includes('muhPulse 2s ease-in-out 3'),
    'pending-entry pulse animation must be disabled');
  assert.ok(!css.includes('pulseGlow 1.6s ease-in-out infinite') && !css.includes('pulseGlow 1.6s ease-in-out 3'),
    'dhikr play glow animation must be disabled');
  assert.ok(css.includes('.skeleton, .xp-inner::after { animation: none; }'),
    'reduced-motion must kill shimmers');
  assert.ok(css.includes('transition: background 120ms ease, color 120ms ease;'),
    'body transition must be 120ms');
  for (const sel of ['.t2-btn {', '.cat-chip {']) {
    const j = css.indexOf(sel);
    assert.ok(j > -1, sel + ' rule missing');
    const body = css.slice(j, j + 800);
    assert.ok(!body.includes('transition: all') && !body.includes('transition:all'),
      sel + ' must not use transition:all');
  }
});

test('display type scales fluidly', () => {
  for (const s of ['.stat-num{font-size:clamp(1.4rem,7vw,2rem)}',
    '.insight-card-num{font-size:clamp(1.15rem,6vw,1.6rem)}',
    '.best-num{font-size:clamp(1rem,5vw,1.3rem)}',
    '.stat-num,.tb-stat{font-size:clamp(1rem,5vw,1.25rem)}']) {
    assert.ok(css.includes(s), 'missing fluid rule ' + s);
  }
  assert.ok(html.includes('font-size:clamp(2rem,12vw,3rem)'),
    'timer countdown must be fluid');
});

test('coarse pointers force mobile shell ONLY below tablet width', () => {
  const i = css.indexOf('@media (pointer:coarse) and (max-width: 767px)');
  assert.ok(i > -1, 'width-guarded coarse mobile block missing');
  const b = css.slice(i, i + 900);
  assert.ok(b.includes('nav.bnav{display:flex;}'), 'mobile coarse must show bnav');
  assert.ok(b.includes('#dateLine{display:block;}'), 'mobile coarse must show date line');
});

test('tablet and laptop screens use full multi-column layout instead of mobile width', () => {
  assert.ok(css.includes('width: 100%') && css.includes('align-self: stretch'), '.tab-content must stretch full container width');
  assert.ok(css.includes('.iq-feed-list') && css.includes('repeat(2, minmax(0, 1fr))'), 'tablet+ must use multi-column feed grid');
  assert.ok(css.includes('repeat(3, minmax(0, 1fr))'), 'desktop must use 3-column feed grid');
  assert.ok(css.includes('repeat(5, minmax(0, 1fr))'), 'tablet+ must lay out 5 daily prayers across one row');
});

test('date line refreshes on category switch', () => {
  assert.ok(html.includes('id="dateLine"'), 'dateLine div missing from index.html');
  assert.ok(renderTabs.includes('window.renderDateLine'), 'renderDateLine must be exported');
  assert.ok(renderTabs.includes('renderDateLine()'), 'switchCategory must refresh the date line');
  assert.ok(css.indexOf('#dateLine{display:none') < css.indexOf('@media (max-width: 767px)'),
    'base dateLine rule must precede the 767 block or cascade hides it');
});

test('intro dismissal persists synchronously with a mirror flag', () => {
  assert.ok(actions.includes("localStorage.setItem('iq_intro_seen', '1')"),
    'startJourney must write the mirror flag');
  assert.ok(actions.includes("localStorage.getItem('iq_intro_seen')"),
    'initApp must check the mirror flag');
  assert.ok(css.includes('height:100dvh') || css.includes('height: 100dvh'),
    'intro overlay must use dynamic viewport height');
  assert.ok(css.includes('.intro-btn{min-height:48px') || css.includes('min-height:48px'),
    'intro button must meet 48px target');
  const dataTransferSrc = fs.readFileSync(path.join(root, 'core', 'data-transfer.js'), 'utf8');
  assert.ok(dataTransferSrc.includes("removeItem('iq_intro_seen')"),
    'wipe/import paths must clear the mirror flag');
});

test('nav & FAB clearance keep MPA sizing language', () => {
  assert.ok(css.includes('bottom:calc(104px + env(safe-area-inset-bottom,0px))'),
    'FAB must clear the bottom nav');
});

test('boot watchdog offers force-refresh when stuck', () => {
  assert.ok(html.includes('window.__iqBootT0'),
    'boot timestamp marker missing');
  assert.ok(html.includes('window.__iqReload'),
    'reload handler missing');
  assert.ok(html.includes('window.__iqFreshStart'),
    'fresh-start handler missing');
  assert.ok(html.includes('caches.delete') || html.includes('caches.keys'),
    'fresh start must purge service-worker caches');
  assert.ok(html.includes("ov.classList.remove('show')"),
    'watchdog must retreat if boot lands late');
});

test('guide detail rows share one card language', () => {
  function fnBody(src, name) { const i = src.indexOf('function ' + name); assert.ok(i > -1, name + ' must exist'); let j = src.indexOf('\n  function ', i + 10); if (j === -1) j = src.length; return src.slice(i, j); }
  const salah = fnBody(renderStatic, 'renderSalah');
  assert.ok(salah.includes('<div class="content-card"><div class="iq-card-row-head">'), 'salah rows must use the shared iq-card-row-head structure');
  assert.ok(!salah.includes('flex-direction:row;align-items:flex-start'), 'salah must not keep its bespoke row style');
  const ed = fnBody(renderStatic, 'renderExtraDeeds');
  const vp = fnBody(renderStatic, 'renderVolPrayers');
  assert.ok(ed.includes('<div class="iq-card-title">'), 'extradeeds titles use shared iq-card-title class');
  assert.ok(vp.includes('<div class="iq-card-title">'), 'volprayers titles use shared iq-card-title class');
  assert.ok(!ed.includes('font-weight:700;color:var(--accent);'), 'no darker gold titles remain in extradeeds');
  assert.ok(!vp.includes('font-weight:700;color:var(--accent);'), 'no darker gold titles remain in volprayers');
});

test('tracking rows share one card and header language', () => {
  function fnBody2(src, name) { const i = src.indexOf('function ' + name); assert.ok(i > -1, name + ' must exist'); let j = src.indexOf('\n  function ', i + 10); if (j === -1) j = src.length; return src.slice(i, j); }
  const grat = fnBody2(renderStatic, 'renderGratitude');
  assert.ok(!grat.includes('var(--card2)'), 'gratitude must not use undefined --card2');
  assert.ok(grat.includes("Today's entries"), 'gratitude count header kept');
  const mem = fnBody2(renderStatic, 'renderMemorization');
  assert.ok(!mem.includes('margin-top:20px'), 'memorization header uses shared spacing');
  const finance = fs.readFileSync(path.join(root, 'features', 'finance.js'), 'utf8');
  assert.ok(!finance.includes('margin-top:16px'), 'finance headers use shared spacing');
  assert.ok(!finance.includes('margin-top:20px'), 'finance wisdom header uses shared spacing');
  assert.ok(css.includes('.fin-balance-amount { font-size: var(--fs-2xl); font-weight: 800; color: var(--accent-dark);'),
    'finance balance joins the shared stat rhythm');
});

test('intro subtitle is centered like the bismillah', () => {
  const i = css.indexOf('\n.intro-subtitle {');
  assert.ok(i > -1, 'intro-subtitle rule missing');
  const body = css.slice(i, i + 400);
  assert.ok(body.includes('text-align:center') || body.includes('text-align: center'),
    'intro subtitle must be centered');
  assert.ok(html.includes('In the Name of Allah,<br>The Most Merciful'),
    'intro subtitle must break after Allah so THE MOST MERCIFUL sits on its own line');
  const wmIdx = css.indexOf('.iq-wordmark {');
  assert.ok(wmIdx > -1 && css.slice(wmIdx, wmIdx + 220).includes('text-align: center'),
    'intro IQ wordmark must be center-aligned');
  assert.ok(css.includes('.intro-card-frame') && css.includes('max-width: none') && css.includes('overflow: hidden'),
    'intro-card-frame must fill full screen without scroll');
});

test('prayer card icons sit in fixed boxes so rows align', () => {
  const i = css.indexOf('.card-grid .card-item .card-icon {');
  assert.ok(i > -1, 'card-icon rule missing');
  const body = css.slice(i, i + 250);
  assert.ok(body.includes('height:44px') || body.includes('height: 44px'),
    'card icon box must have a fixed height');
});

test('prayer cards stay on one 5-column row on phones and touch devices', () => {
  const i600 = css.lastIndexOf('@media (max-width: 600px)');
  assert.ok(i600 > -1, 'phone block missing');
  const phoneBlock = css.slice(i600, i600 + 2500);
  assert.ok(phoneBlock.includes('#prayerArea .card-grid{display:grid;grid-template-columns:repeat(5, minmax(0, 1fr))'),
    'prayer grid must lay out 5 prayers in 1 row on phones');
  const i = css.indexOf('@media (pointer:coarse)');
  assert.ok(i > -1, 'coarse block missing');
  assert.ok(css.slice(i, i + 1500).includes('#prayerArea .card-grid{display:grid;grid-template-columns:repeat(5, minmax(0, 1fr))'),
    'prayer grid must lay out 5 prayers in 1 row on touch devices');
});

test('interpretation tab mounts the tafsir browser', () => {
  assert.ok(html.includes('<script src="features/tafsir-browser.js?v=3" defer></script>'),
    'browser script tag missing');
  const st = fs.readFileSync(path.join(root, 'core', 'state-schema.js'), 'utf8');
  assert.ok(st.includes('tafsirLookup:{surah:1,ayah:1}'),
    'freshState must carry the lookup');
});

test('SP1: equal prayer cards, info hit area, FAB a11y', () => {
  const calGutter = '.cal-header .cal-nav:last-child{padding-right:64px}';
  assert.ok(!css.includes(calGutter), 'calendar header must stay symmetric without corner FAB gutter');
  const fiveCol = '#prayerArea .card-grid{display:grid;grid-template-columns:repeat(5, minmax(0, 1fr));gap:4px;}';
  assert.strictEqual(css.split(fiveCol).length, 3, 'prayer cards must use a 5-column single row in both phone blocks');
  assert.ok(css.includes(".card-grid .card-item .card-info-btn::after { content:''; position:absolute; top:-17px; right:-3px; bottom:-3px; left:-17px; }"),
    'info button needs a 44px hit area');
  assert.ok(html.includes('aria-label="Quick actions"'), 'FAB main button needs an accessible name');
  assert.ok(html.includes('aria-expanded="false"'), 'FAB main button must expose its expanded state');
  const fabSrc = fs.readFileSync(path.join(root, 'features', 'fab.js'), 'utf8');
  assert.ok(fabSrc.includes("setAttribute('aria-expanded'"), 'toggleFAB must sync aria-expanded');
});

test('SP1: info buttons are labelled and keyboard-operable', () => {
  const labelledMatches = (renderPrayers + renderStatic).match(/aria-label="Details: /g) || [];
  assert.strictEqual(labelledMatches.length, 5, 'all five info-button templates must be labelled');
  assert.ok(renderPrayers.includes('<button type="button" class="card-info-btn"'), 'prayer info button uses semantic <button>');
  assert.ok(actions.includes("'.card-item, .vol-card, .card-info-btn'"),
    'keydown handler must cover info buttons');
});

test('SP2: dormant features self-init and bind the real scroller', () => {
  const fabSrc = fs.readFileSync(path.join(root, 'features', 'fab.js'), 'utf8');
  const pullSrc = fs.readFileSync(path.join(root, 'features', 'pull-refresh.js'), 'utf8');
  assert.ok(fabSrc.includes('init._done'), 'FAB init must be idempotent');
  assert.ok(fabSrc.includes("document.querySelector('.app')"), 'FAB must bind the real scroller');
  assert.ok(fabSrc.includes('\n  init();'), 'FAB must self-init at module load');
  assert.ok(pullSrc.includes('init._done'), 'pull-refresh init must be idempotent');
  assert.ok(pullSrc.includes("document.querySelector('.app')"), 'pull-refresh must resolve the real scroller');
  assert.ok(!pullSrc.includes('window.scrollY'), 'pull-refresh must not gate on window.scrollY');
  assert.ok(pullSrc.includes('\n  init();'), 'pull-refresh must self-init at module load');
});

test('SP2: swipe nav is wired and legacy drawer helpers are removed from iq-shell.js', () => {
  assert.ok(html.includes('features/swipe-nav.js?v=2'), 'swipe-nav must be script-tagged');
  assert.ok(!iqShell.includes('openIqDrawer'), 'legacy openIqDrawer must be removed from iq-shell.js');
  assert.ok(!iqShell.includes('renderIqDrawerTabs'), 'legacy renderIqDrawerTabs must be removed from iq-shell.js');
  assert.ok(iqShell.includes('openPrayerQiblaSheet'), 'features/iq-shell.js must export openPrayerQiblaSheet');
});

test('SP2: scroll reset helper exists in tabs.js', () => {
  assert.ok(renderTabs.includes('_scrollAppTop') || renderTabs.includes("document.querySelector('.app')"), 'scroll reset helper must exist in tabs.js');
});

test('SP2: haptics helper + call sites', () => {
  const xpSrc = fs.readFileSync(path.join(root, 'core', 'xp.js'), 'utf8');
  const prayersSrc = fs.readFileSync(path.join(root, 'core', 'prayers.js'), 'utf8');
  const questsSrc = fs.readFileSync(path.join(root, 'core', 'quests.js'), 'utf8');
  assert.ok(xpSrc.includes('window.iqHaptic = iqHaptic'), 'iqHaptic must be exported from xp.js');
  assert.ok(xpSrc.includes('dhikrSettings'), 'iqHaptic must reuse the haptic setting');
  assert.ok(xpSrc.includes('iqHaptic([30, 50, 30])'), 'level-up must use the triple buzz');
  assert.ok(renderStatic.includes('window.iqHaptic(10)'), 'static toggles must fire haptics');
  assert.ok(prayersSrc.includes('window.iqHaptic(10)'), 'prayer toggles must fire haptics');
  assert.ok(questsSrc.includes('window.iqHaptic(10)'), 'quest toggle must fire haptics');
});

test('Sunlit Courtyard 5-tab shell removes legacy drawer/rail/subtabs and adds iqPrayerSheet', () => {
  for (const retiredId of ['iqLeftRail', 'iqDrawer', 'iqDrawerBackdrop', 'segmentPageHeader', 'iqSubtabsBar', 'bnavCenterFab']) {
    assert.ok(!html.includes(`id="${retiredId}"`), `retired shell element ${retiredId} must be removed`);
  }
  assert.ok(html.includes('id="topBar"'), 'unified topBar missing');
  assert.ok(html.includes('id="iqHeroChallenge"'), 'floating hero challenge summary missing');
  assert.ok(html.includes('id="iqFeedArea"'), 'daily challenges feed container missing');
  assert.ok(html.includes('id="iqNotifDrawer"'), 'notifications drawer missing');
  assert.ok(html.includes('id="iqPrayerSheet"'), 'prayer & qibla slide-over sheet missing');
  assert.ok(html.includes('id="iqChallengeSheet"'), 'challenge progress ring slide-over sheet missing');
  assert.ok(html.includes('id="iqMasjidSheet"'), 'masjid check-ins slide-over sheet missing');
  assert.ok(html.includes('id="panel-knowledge"') && html.includes('id="knowledgeLibraryArea"'), 'unified knowledge library panel missing');
  assert.ok(html.includes('id="panel-overview"') && html.includes('id="overviewArea"'), 'unified overview panel missing');
  assert.ok(html.includes('features/knowledge-library.js?v=1'), 'knowledge-library script missing');
  assert.ok(html.includes('features/masjid-checkins.js?v=3'), 'masjid-checkins script v=3 missing');
  assert.ok(html.includes('features/iq-shell.js?v=11'), 'iq-shell script v=11 missing');
  assert.ok(html.includes('core/prayers.js?v=7'), 'core/prayers.js script v=7 missing');
  assert.ok(html.includes('core/render-prayers.js?v=11'), 'render-prayers.js script v=11 missing');
  assert.ok(html.includes('core/static.js?v=13'), 'core/static.js script v=13 missing');
  assert.ok(html.includes('core/dynamic.js?v=38'), 'dynamic.js script v=38 missing');
  assert.ok(html.includes('core/render-quran.js?v=2'), 'render-quran.js script v=2 missing');
  assert.ok(html.includes('core/render-hadith.js?v=2'), 'render-hadith.js script v=2 missing');
  assert.ok(html.includes('core/tabs.js?v=20'), 'core/tabs.js script v=20 missing');
  assert.ok(html.includes('features/daily-summary.js?v=4'), 'daily-summary script v=4 missing');
  assert.ok(html.includes('core/actions.js?v=33'), 'core/actions.js script v=33 missing');
  assert.ok(renderPrayers.includes('computeNextPrayer'), 'render-prayers.js must expose computeNextPrayer');
  assert.ok(renderPrayers.includes('updatePrayerSettings'), 'render-prayers.js must expose updatePrayerSettings');
  assert.ok(renderPrayers.includes('togglePrayerPause'), 'render-prayers.js must expose togglePrayerPause');
  assert.ok(renderQuranSrc.includes('logQuranMinutes'), 'render-quran.js must offer Quran reading quick log');
  assert.ok(renderQuranSrc.includes('adjustQuranFont') && renderQuranSrc.includes('setQuranTint'), 'render-quran.js must offer Quran Sanctuary typography and tint controls');
  assert.ok(renderHadithSrc.includes('function renderHadith') && renderHadithSrc.includes('window.renderHadith = renderHadith'), 'render-hadith.js must define and export renderHadith');
  assert.ok(renderStatic.includes('iq-worship-hero') && renderStatic.includes('iq-know-hub'), 'static.js must render Stitch Worship hero and Knowledge Hub');
  assert.ok(iqShell.includes('logQuranMinutes') && iqShell.includes('updateDailyChallengeGoals'), 'iq-shell.js must expose logQuranMinutes and updateDailyChallengeGoals');
  assert.ok(html.includes('class="iq-top-brand"') && html.includes('<strong>IQ</strong>'), 'top-left brand must render uppercase IQ');
  const heroIdx = html.indexOf('class="hero-strip"');
  const sanctIdx = html.indexOf('class="iq-sanctuary-hero"');
  const prayerIdx = html.indexOf('id="prayerArea"');
  const heroChallengeIdx = html.indexOf('id="iqHeroChallenge"');
  const carIdx = html.indexOf('id="dailyCarousel"');
  const dateIdx = html.indexOf('id="dateLine"');
  const heroCloseIdx = html.indexOf('<!-- /hero-strip -->');
  assert.ok(heroIdx > -1 && dateIdx > heroIdx && dateIdx < heroCloseIdx, 'dateLine must live cleanly inside hero-strip');
  assert.ok(sanctIdx > heroCloseIdx && heroChallengeIdx > sanctIdx && prayerIdx > heroChallengeIdx, 'Home Sanctuary hero leads with Focus & Daily Prayers');
  assert.ok(carIdx > prayerIdx, 'Reflection carousel follows primary worship hero');
  assert.ok(!html.includes('id="topCatNav"'), 'desktop topBar center tabs removed');
  assert.ok(renderTabs.includes('.bnav-btn'), 'core/tabs.js must sync bottom nav buttons');
  assert.ok(html.includes('<h2 class="iq-sheet-title">Masjid Check-ins</h2>'), 'masjid sheet title must use Title Case');
  for (const ov of ['id="iqNotifDrawer"', 'id="iqPrayerSheet"', 'id="iqChallengeSheet"', 'id="iqMasjidSheet"']) {
    const start = html.indexOf(ov);
    assert.ok(start > -1 && html.slice(start, start + 180).includes('inert'), ov + ' must carry initial inert attribute');
  }
  assert.ok(css.includes('.iq-sheet-overlay'), 'slide-over sheet overlay CSS missing');
});

test('guided tour overlay, quick guide sheet, desktop rail, and script are wired cleanly', () => {
  assert.ok(html.includes('id="iqTourOverlay"'), 'tour overlay element must exist');
  assert.ok(html.includes('id="iqQuickGuideSheet"'), 'quick guide sheet must exist');
  assert.ok(html.includes('id="iqGuideBtn"'), 'top bar quick guide button must exist');
  assert.ok(html.includes('id="iqDesktopRail"'), 'desktop navigation rail must exist');
  assert.ok(html.includes('features/guided-tour.js'), 'tour script must be loaded');
  assert.ok(fs.existsSync(path.join(root, 'features', 'guided-tour.js')), 'features/guided-tour.js must exist on disk');
});

test('5-tab bottom nav covers all five destinations', () => {
  for (const cat of ['ibadah', 'quests', 'worship', 'knowledge', 'profile_main']) {
    assert.ok(html.includes('data-cat="' + cat + '"'), 'bnav destination missing: ' + cat);
  }
});

test('Sunlit Courtyard clean CSS defines core primitives without !important hacks', () => {
  assert.ok(!css.includes('!important'), 'styles/main.css must contain zero !important override hacks');
  for (const cls of [
    '.iq-hero-emerald-card',
    '.iq-single-switcher',
    '.iq-overview-garden-card',
    '.iq-overview-modules-card',
    '.iq-module-toggle-card',
    '.iq-sheet-overlay',
    '.iq-badge',
    '.ach-card'
  ]) {
    assert.ok(css.includes(cls), 'missing Sunlit Courtyard style: ' + cls);
  }
});

test('top bar keeps crest, XP bar, and streak; boot uses theme-aware skeleton placeholders', () => {
  assert.ok(html.includes('id="iqTbCrest"') && html.includes('id="iqTbXpFill"') && html.includes('id="tbStreak"'), 'top bar crest/XP/streak missing');
  assert.ok(!html.includes('id="tbSyncBadge"'), 'tbSyncBadge removed from streamlined topBar');
  assert.ok(renderDynamic.includes('renderSyncBadge'), 'core/dynamic.js must define renderSyncBadge');
  assert.ok(renderDynamic.includes("iq:cloud-status"), 'core/dynamic.js must subscribe to iq:cloud-status');
  assert.ok(!html.includes('<body class="loading">'), 'blank body.loading veil should be removed');
  assert.ok(html.includes("localStorage.getItem('iqTheme')"), 'early theme restore script missing in head');
  assert.ok(html.includes('class="skeleton skeleton-prayer"'), 'initial prayer skeleton placeholders missing');
});
