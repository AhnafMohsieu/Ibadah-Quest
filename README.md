# Ibadah Quest

[![Live App](https://img.shields.io/badge/live-demo-005F34?style=flat-square)](https://ahnafmohsieu.github.io/Ibadah-Quest/) [![Android APK](https://img.shields.io/badge/Android-APK-147A46?style=flat-square)](https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-Android.apk) [![License](https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey?style=flat-square)](LICENSE)

> **Prayer · Deeds · Knowledge · Growth** — an online Islamic worship tracker, PWA, and Capacitor mobile app (English, Bangla, Arabic with full RTL).

<p align="center">
  <a href="https://ahnafmohsieu.github.io/Ibadah-Quest/">
    <img src="docs/screenshots/mobile.png?v=20261215" alt="Ibadah Quest mobile dashboard with prayer tracking and XP progress" width="340">
  </a>
</p>

---

## Core Experience (5-Pillar Navigation)

- **Today**
  - Log **Fajr, Dhuhr, Asr, Maghrib, and Isha** as **On Time**, **Qada**, or **Missed**, with daily shuffled XP rewards, segment breakdowns (`Fard`, `Sunnah`, `Witr`, `Nafl`), and a Qada recovery checklist (`3 Qul`, `100× Istighfar`, `10× Ayatul Kursi`) featuring inline Surah & verse previews.
  - Live **Prayer Times & Qibla Compass** slide-over sheet powered by `adhan@4.4.6` (city presets, GPS, Hanafi/Shafi'i Asr, High-Latitude rules, Hijri offset), **Masjid Check-ins**, **Voluntary Prayers**, **Extra Good Deeds**, and **Daily Challenges**.
- **Quests**
  - Daily quests, streak milestones, and **Ranks** (`Levels 1–999` with 999 unique rank titles, moderate exponential XP curve, and next-5-level XP roadmap).
- **Practice**
  - **Dhikr:** Focused Tasbih counter with presets, progress tracking, haptics toggle, and daily XP caps.
  - **Dua:** Unified **Morning**, **Evening**, **Daily Duas**, and **Situational** supplications with step-by-step back navigation & swipe gesture support.
  - **Quran:** Complete `114` Surahs & `30` Juz (Uthmani & Indo-Pak scripts, English & Bangla translations), verse bookmarks, audio recitation bar, and **Khatam Planner** (`604` pages with `+4 XP/page` + `+100 XP` completion bonus).
  - **Hadith:** Bundled and auto-cached authentic collections (*Sahih al-Bukhari*, *Sahih Muslim*, *40 Hadith Nawawi*, *Sunan Abi Dawud*, *Jami at-Tirmidhi*, *Sunan an-Nasa'i*, *Sunan Ibn Majah*, *Muwatta Malik*, *Hadith Qudsi*) with Arabic audio & source verification.
- **Knowledge**
  - Searchable library organized into **Tafsir** (Ibn Kathir browser), **Fiqh** (jurisprudence, Aqeedah, `99 Names of Allah`, Wudu), **Sunnah** (Prophetic ways, virtues, family, community, wellness, Jumu'ah), and **Seerah** (Prophets, Companions, Scholars, Hereafter).
- **Profile**
  - Collectible **Achievement Showcase** & **Trophy Cabinet**, **Spiritual Garden**, **Analytics** (weekly comparisons & smart insights), **Zakat Calculator**, **Cloud Sync** (Supabase Auth + PostgreSQL RLS), JSON/CSV backup & restore, and **Theme/Language/Reminder Settings**.

---

## Download & Install

- **Android (`.apk`):** [Download Ibadah-Quest-Android.apk](https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-Android.apk) and tap to install directly (no Play Store needed).
- **iPhone / iPad (No App Store / No PC Needed):** Open [Ibadah Quest](https://ahnafmohsieu.github.io/Ibadah-Quest/) in **Safari** -> **Share** -> **Add to Home Screen** for full-screen app mode.
- **iPhone / iPad (Sideload `.ipa`):** Download [Ibadah-Quest-iOS-unsigned.ipa](https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest/download/Ibadah-Quest-iOS-unsigned.ipa) and install with a free Apple ID via AltStore, SideStore, or Sideloadly.
- **Web / PWA:** [https://ahnafmohsieu.github.io/Ibadah-Quest/](https://ahnafmohsieu.github.io/Ibadah-Quest/)

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **UI & Styling** | Vanilla JavaScript (IIFE modules) + CSS Design System (`styles/main.css`) |
| **Prayer & Qibla** | Bundled `adhan@4.4.6` (MIT) + Hijri calendar |
| **Storage & Sync** | IndexedDB + `localStorage` (`iq9_user_*`) + Supabase Auth & PostgreSQL RLS |
| **PWA & Native** | Service Worker (`sw.js`, `core/precache-manifest.js`) + Capacitor (`android/`, `ios/`) |
| **Fonts & i18n** | Bundled `Amiri Quran`, `Noto Sans Arabic`, `Hind Siliguri` (EN, BN, AR/RTL) |
| **Fonts & i18n** | Bundled `Amiri Quran`, `Noto Sans Arabic`, `Hind Siliguri` (EN, BN, AR/RTL) |
| **Charts & QA** | Canvas 2D API, Node.js test runner (`node --test`), ESLint |

---

## Getting Started

### Run Locally

```bash
# Recommended for PWA / Service Worker testing
npx serve .
# or
python -m http.server 8000
```

### Verification & Tooling

```bash
npm test                 # Run unit & contract test suite (node --test)
npm run check-syntax     # Parse all JS files as classic scripts
npm run check-precache   # Verify sw.js & core/precache-manifest.js coverage
npm run lint             # Run ESLint across core, data, features, and scripts
npm run prepare:native   # Build web bundle into www/ for Capacitor
```

---

## Project Structure

```text
IQ/
├── index.html                   # Single-page app shell & 5-pillar viewports
├── manifest.json                # Web App Manifest & PWA widget definitions
├── sw.js                        # Service worker (cache-first core + CDN runtime cache)
├── capacitor.config.json        # Capacitor Android / iOS wrapper configuration
├── core/                        # Boot, state, XP, prayers, rendering & storage engine
│   ├── actions.js               # App facade, modals, Khatam & Qada info actions
│   ├── dynamic.js               # Dynamic UI renderers (Quran, Hadith, Analytics, Profile)
│   ├── static.js                # Worship switchers, Dhikr counter, unified Dua views
│   ├── render-prayers.js        # Prayer cards, Qada penalties & Prayer/Qibla sheet
│   ├── state.js                 # State schema, xpFor/lvFrom/lvTitle, migrations
│   ├── tabs.js                  # 5-pillar routing, back-gesture & history stack
│   ├── storage.js / backup.js / recovery.js / cloud-sync.js
│   └── xp.js / prayers.js / dhikr.js / quests.js / precache-manifest.js
├── data/                        # Static data, translations, 999 level titles & pools
│   ├── levels.js                # 999 unique level titles (LEVELS + LEVEL_TITLES)
│   ├── tab-groups.js            # 5-pillar tab definitions
│   ├── panel-sections.js        # Section-to-panel mapping
│   ├── hadith-collections.js    # Bundled Bukhari, Muslim & 40 Hadith Nawawi
│   ├── i18n.js / icons.js / prayers.js / quests.js / achievements.js
│   └── pools/                   # Quran, Bangla/Indo-Pak scripts, Tafsir, Fiqh, Seerah
├── features/                    # Modular feature & analytics scripts
│   ├── iq-shell.js              # Sunlit Courtyard hero, sheets, notification drawer
│   ├── knowledge-library.js     # Unified Tafsir, Fiqh, Sunnah & Seerah browser
│   ├── hadith-library.js        # Background pre-loader & normalizer for Hadith collections
│   ├── journeys.js              # Quests & Next-5 Ranks progression view
│   ├── qada-consistency.js      # Qada backlog & prayer consistency insights
│   ├── analytics/               # Weekly comparisons, smart insights & Canvas charts
│   └── widgets/                 # PWA widget data providers
├── styles/main.css              # Complete Sunlit Courtyard theme & responsive layout CSS
├── assets/                      # Icons, fonts, Stitch artwork & bundled vendor libs
├── scripts/                     # Syntax check, precache verifier & Capacitor bundle prep
├── supabase/                    # SQL migrations & schema policies for Cloud Sync
├── tests/                       # 570+ unit, routing, schema, security & UI contract tests
├── docs/                        # Audit notes, architecture docs, user guide & screenshots
├── android/ & ios/              # Native Capacitor projects
└── .github/workflows/           # CI checks & Android release build workflows
```

---

## Architecture & Contributing

- Modules use an IIFE pattern exposing clean hooks on `window.*` and `window.App` (no bundler required).
- Whenever adding new JS/CSS/assets loaded by `index.html`, update `core/precache-manifest.js`, bump `MANIFEST_REV` in `sw.js`, and verify with `npm run check-precache`.
- See [CONTRIBUTING.md](CONTRIBUTING.md) for local workflow, coding guidelines, and PR checklist.

## License

All rights reserved. See [LICENSE](LICENSE). The code and content are published for viewing and evaluation only.
