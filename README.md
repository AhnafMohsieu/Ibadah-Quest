# Ibadah Quest

[![Live App](https://img.shields.io/badge/live-demo-005F34?style=flat-square)](https://ahnafmohsieu.github.io/Ibadah-Quest/) [![Android APK](https://img.shields.io/badge/Android-APK-147A46?style=flat-square)](https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-Android.apk) [![License](https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey?style=flat-square)](LICENSE)

> **Prayer, Deeds, Knowledge, and Growth.** An offline-first Islamic worship tracker for Android, iPhone, and the web in English, Bangla, and Arabic.

<p align="center">
  <a href="https://ahnafmohsieu.github.io/Ibadah-Quest/">
    <img src="docs/screenshots/mobile.png" alt="Ibadah Quest mobile dashboard with prayer tracking and XP progress" height="360">
    &nbsp;&nbsp;
    <img src="docs/screenshots/desktop.png" alt="Ibadah Quest desktop view with five-pillar navigation and worship tracker" height="360">
  </a>
</p>

## What Is Inside

The app is organized around five main sections at the bottom of your screen:

- **Today** lets you log Fajr, Dhuhr, Asr, Maghrib, and Isha as On Time, Qada, or Missed. Each prayer gives daily XP with a clear breakdown across Fard, Sunnah, Witr, and Nafl. Qada prayers include a recovery checklist (3 Qul, 100x Istighfar, and 10x Ayatul Kursi) with clickable Surah and verse previews so you know exactly what to recite. You also get offline prayer times, a Qibla compass, Masjid check-ins, voluntary prayers, extra good deeds, and daily challenges.
- **Quests** tracks your daily goals, streaks, and your rank journey across 999 levels (with 33 curved milestone titles), showing exactly how much XP you need for the next level and the next five ranks ahead.
- **Practice** brings together **Dhikr** (with a focused Tasbih counter, presets, and haptics), **Dua** (combining Morning Adhkar, Evening Adhkar, Daily Duas, and Situational supplications with easy back buttons and swipe gestures), **Quran** (all 114 Surahs and 30 Juz in Uthmani or Indo-Pak script with English and Bangla translations, bookmarks, audio playback, and a Khatam Planner that rewards XP per page), and **Hadith** (starter subsets of Sahih al-Bukhari, Sahih Muslim, and 40 Hadith Nawawi bundled for fast access, with Arabic text fetched on demand, Arabic audio playback, and additional collections loaded on demand).
- **Knowledge** gives you a searchable library split into **Tafsir** (Ibn Kathir commentary), **Fiqh** (everyday rulings, Aqeedah, 99 Names of Allah, and Wudu), **Sunnah** (Prophetic character, family, community, wellness, and Jumu'ah), and **Seerah** (lives of the Prophets, Companions, and Scholars).
- **Profile** holds your Achievement Showcase, Trophy Cabinet, Spiritual Garden, weekly analytics, Zakat calculator, optional Cloud Sync (via Supabase), JSON/CSV backup and restore, and theme or language settings.

## Download and Install

You do not need the Play Store or App Store to use Ibadah Quest on your phone:

- **Android (`.apk`):** [Download Ibadah-Quest-Android.apk](https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-Android.apk) and tap to install directly.
- **iPhone and iPad (Instant Install):** Open [Ibadah Quest](https://ahnafmohsieu.github.io/Ibadah-Quest/) in **Safari**, tap **Share**, and choose **Add to Home Screen**. It opens full-screen like a native app with your progress saved offline.
- **iPhone and iPad (Sideload `.ipa`):** Download [Ibadah-Quest-iOS-unsigned.ipa](https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-iOS-unsigned.ipa) and install it with a free Apple ID using AltStore, SideStore, or Sideloadly.
- **Web Browser:** [https://ahnafmohsieu.github.io/Ibadah-Quest/](https://ahnafmohsieu.github.io/Ibadah-Quest/)

## Tech Stack

| Area | Built With |
| --- | --- |
| Interface and Motion | Vanilla JavaScript, custom CSS (`styles/tokens.css`, `styles/main.css`), and zero-dependency WAAPI motion engine (`core/motion.js`) |
| Prayer Times and Qibla | Offline `adhan@4.4.6` and Hijri calendar calculations |
| Storage and Sync | Offline-first IndexedDB and `localStorage`, with optional Supabase Auth + PostgreSQL RLS cloud sync |
| Mobile Packaging | Service Worker (`sw.js`) and Capacitor (`android/`, `ios/`) |
| Fonts and Languages | `Source Sans 3`, `Fredoka`, `Source Code Pro`, `Amiri Quran`, `Noto Sans Arabic`, `Hind Siliguri` (English, Bangla, Arabic RTL) |
| Charts and Testing | Canvas 2D API, Node.js test runner (`node --test`), Playwright smoke test, and ESLint |

## Running Locally

Serve the folder with any local static server so the service worker and scripts load properly:

```bash
npx serve .
# or
python -m http.server 8000
```

Run checks and tests:

```bash
npm test                 # Run unit and contract tests
npm run test:browser     # Run Playwright browser smoke test
npm run check-syntax     # Check syntax across all JS files
npm run check-precache   # Verify sw.js and precache manifest coverage
npm run lint             # Run ESLint
npm run build:spa-check  # Run syntax, precache, and test checks together
npm run prepare:native   # Build the www/ bundle for Capacitor
npm run cap:sync         # Prepare www/ and sync native Capacitor projects
```

## Environment Variables

The web/PWA client runs directly as static files with no build-time `.env` required. Optional environment variables for signed Android release builds are documented in [`docs/android.env.example`](docs/android.env.example).

## Project Layout

<details>
<summary>View repository structure</summary>

```text
Ibadah-Quest/
├── index.html                   App shell and 5-pillar viewports
├── manifest.json                Web App Manifest and widget metadata
├── sw.js                        Service worker and cache manifest
├── capacitor.config.json        Capacitor Android and iOS configuration
├── core/                        State, XP, prayers, renderers, storage, motion, and routing
│   ├── actions.js               Boot orchestration, hash routing, delegation, and window.App facade
│   ├── dialogs.js               Modal dialogs and confirmation flows
│   ├── info-modals.js           Khatam, Qada recovery, and info popups
│   ├── settings.js              Theme, language, numeral, and prayer preference settings
│   ├── data-transfer.js         JSON/CSV backup export and restore
│   ├── motion.js                Zero-dependency rolling digits, WAAPI springs, and SVG rings
│   ├── dynamic.js               Render orchestration, Quests, Analytics, and Profile
│   ├── render-quran.js          Quran reader, audio player, bookmarks, and preferences
│   ├── render-hadith.js         Hadith collections browser and Arabic TTS
│   ├── static.js                Practice switchers, Dhikr counter, and Dua views
│   ├── render-prayers.js        Prayer cards, Qada penalties, and Qibla sheet
│   ├── state.js                 State schema, level math, and migrations
│   ├── tabs.js                  Tab routing, history stack, and back gestures
│   └── ...
├── data/                        Translations, 33 milestone titles (levels 1–999), quests, and content pools
│   ├── levels.js                33 curved milestone titles spanning levels 1–999
│   ├── tab-groups.js            Navigation tab groups
│   ├── panel-sections.js        Section to panel mappings
│   ├── hadith-collections.js    Bundled starter subsets (Bukhari 307, Muslim 497, Nawawi 42)
│   └── pools/                   Quran, Indo-Pak script, Bangla translation (Taisirul Quran), Tafsir, Fiqh, and Seerah
├── features/                    Feature modules, analytics, and widgets
│   ├── analytics/               Charts, trend analysis, weekly comparisons, and insights
│   └── widgets/                 Home-screen widget data providers and schemas
├── styles/                      Design tokens (`tokens.css`), main layout (`main.css`), and sections (`sections.css`)
├── assets/                      Icons, fonts, artwork, and vendor scripts
├── scripts/                     Build, syntax, and precache verification scripts
├── supabase/                    Database migrations and Row-Level Security policies
├── tests/                       Unit, routing, schema, and UI contract tests
├── docs/                        User guide, changelog, signing notes, screenshots, and archived reports
├── android/ & ios/              Native Capacitor projects
└── .github/workflows/           CI checks and direct APK / IPA release builds
```

</details>

## Development Notes

Code is written as plain script modules using IIFEs with explicit exports on `window` and `window.App`, with no bundler step. Whenever files loaded by `index.html` are added or renamed, update `core/precache-manifest.js` and bump `MANIFEST_REV` in `sw.js` (see [`.github/CONTRIBUTING.md`](.github/CONTRIBUTING.md) for the full internal checklist).

## License

All rights reserved. See [LICENSE](LICENSE). The code and content are published for viewing and evaluation only.
