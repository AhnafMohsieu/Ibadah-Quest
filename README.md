<div align="center">
  <a href="https://ahnafmohsieu.github.io/Ibadah-Quest/">
    <img src="docs/github-banner.svg" alt="Ibadah Quest — Offline-First Islamic Worship Tracker" width="100%" />
  </a>

  <br />
  <br />

  <p>
    <a href="https://ahnafmohsieu.github.io/Ibadah-Quest/">
      <img src="https://img.shields.io/badge/LAUNCH_WEB_APP-054944?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Launch Web App" />
    </a>
    <a href="https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest">
      <img src="https://img.shields.io/badge/ANDROID_&_iOS_BUILDS-0A7A72?style=for-the-badge&logo=android&logoColor=white" alt="Mobile Builds" />
    </a>
    <a href="https://github.com/AhnafMohsieu/Ibadah-Quest/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/AhnafMohsieu/Ibadah-Quest/ci.yml?branch=main&style=for-the-badge&label=CI&color=147A46" alt="CI Status" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/LICENSE-ALL_RIGHTS_RESERVED-334155?style=for-the-badge" alt="License" />
    </a>
  </p>

  <p>
    <strong>Prayer · Deeds · Quran · Knowledge · Growth</strong><br />
    An offline-first, zero-telemetry Islamic worship tracker for Web, Android, and iPhone — in <strong>English</strong>, <strong>বাংলা</strong>, and <strong>العربية (RTL)</strong>.
  </p>
</div>

---

## Live Preview

<p align="center">
  <a href="https://ahnafmohsieu.github.io/Ibadah-Quest/">
    <img src="docs/screenshots/mobile.png" alt="Ibadah Quest mobile dashboard with daily prayer tracking, next prayer countdown, and XP progress" height="390" />
    &nbsp;&nbsp;&nbsp;
    <img src="docs/screenshots/desktop.png" alt="Ibadah Quest desktop workspace with five-pillar navigation, prayer cards, and daily quests" height="390" />
  </a>
</p>

---

## Five Pillars Inside the App

| Pillar | What You Can Do |
| --- | --- |
| **Today** | Log Fajr, Dhuhr, Asr, Maghrib, and Isha (On Time, Qada, or Missed) with Fard/Sunnah/Witr/Nafl XP breakdowns, Qada recovery checklists (3 Qul, 100x Istighfar, 10x Ayatul Kursi), offline prayer times (`adhan@4.4.6`), Qibla compass, Masjid check-ins, voluntary prayers, and daily challenges. |
| **Quests** | Track daily, weekly, monthly, yearly, and lifetime quests, habit journeys, consistency streaks, and a 999-level spiritual rank path across 33 curved milestone titles. |
| **Practice** | **Tasbih Dhikr** counter with presets & haptics, **Morning/Evening/Situational Duas**, full **114-Surah / 30-Juz Quran** (Uthmani & Indo-Pak script, EN/BN translations, audio recitations, bookmarks, Khatam planner), **Hadith** (Bukhari, Muslim, 40 Nawawi bundled + 6 collections on demand), **Fasting**, **Charity & Zakat Calculator**, and **Hifz SRS**. |
| **Knowledge** | Searchable offline-capable library covering **Tafsir Ibn Kathir**, **Fiqh & Aqeedah**, **99 Names of Allah**, **Sunnah & Character**, and **Seerah** (Prophets, Companions, Scholars). |
| **Profile** | Achievement Showcase, 304-badge Trophy Cabinet, Spiritual Garden, 30-day Canvas analytics, Guest Mode or optional **Supabase Cloud Sync** (PKCE + RLS), JSON/CSV backup & restore, and Light / Dark / OLED Night themes. |

---

## Download & Install

No Play Store or App Store required:

| Platform | How to Install |
| --- | --- |
| **Web / Desktop PWA** | Open [**ahnafmohsieu.github.io/Ibadah-Quest**](https://ahnafmohsieu.github.io/Ibadah-Quest/) and click **Install App** in your browser bar. |
| **Android (`.apk`)** | Download the latest build from [**GitHub Releases**](https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest) and tap to install, or install directly via Chrome PWA. |
| **iPhone / iPad (Instant)** | Open [**Ibadah Quest**](https://ahnafmohsieu.github.io/Ibadah-Quest/) in **Safari** → tap **Share** → **Add to Home Screen**. |
| **iPhone / iPad (Sideload)** | Download `Ibadah-Quest-iOS-unsigned.ipa` from [**GitHub Releases**](https://github.com/AhnafMohsieu/Ibadah-Quest/releases/latest) and install with AltStore, SideStore, or Sideloadly. |

---

## Architecture, Privacy & Quality

| Layer | Implementation |
| --- | --- |
| **Frontend & Motion** | Zero-bundler Vanilla JavaScript, modular CSS design tokens, WAAPI motion engine, WCAG 2.2 AA verified contrast & keyboard navigation |
| **Offline-First Storage** | `IndexedDB` + `localStorage` + manifest-driven Service Worker (`sw.js`) — works locally in Guest Mode with zero tracking or ads |
| **Optional Cloud Sync** | Supabase Auth (PKCE OAuth + Email/Password) & PostgreSQL Row-Level Security (`auth.uid() = user_id`), revision conflict guards, and self-service `delete_my_account` RPC |
| **Prayer & Calendar Engine** | Offline `adhan@4.4.6` astronomical engine (with polar-latitude ordering guard), Qibla bearing, and adjustable Hijri calendar |
| **Mobile Wrapper** | Capacitor 9 (Android & iOS) with haptics, local notifications, edge-to-edge system bars, and deep-link auth callback |
| **Automated Verification** | **672 Node.js tests**, Playwright mobile & desktop layout smoke tests, JS syntax & precache manifest verification, ESLint, and CI security scans |

---

## Privacy, Terms & Security

- **Privacy Policy:** [ahnafmohsieu.github.io/Ibadah-Quest/privacy.html](https://ahnafmohsieu.github.io/Ibadah-Quest/privacy.html)
- **Terms of Service:** [ahnafmohsieu.github.io/Ibadah-Quest/terms.html](https://ahnafmohsieu.github.io/Ibadah-Quest/terms.html)
- **Security Policy:** [SECURITY.md](SECURITY.md) (private vulnerability reporting enabled)
- **License:** All rights reserved — see [LICENSE](LICENSE). Published for viewing and evaluation only.
