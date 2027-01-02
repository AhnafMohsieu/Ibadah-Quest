# Ibadah Quest — Pre-Launch Audit Report

> **Audit Status:** **Phase 1, 2 & Phase 3 Repo Remediation COMPLETE (Batches 1–15 on `fix/audit-phase3`).** **4/4 Blockers**, **9/10 Highs** (1 partial awaiting Turnstile sitekey), **22/23 Mediums** (1 partial: `MED-19` hidden-panel deferral done; optional bundler remains), and **9/12 Lows** resolved or partially hardened in repo. **Launch Verdict: CONDITIONAL GO once owner completes live ops items** (deploy `004_hardening_and_delete_account.sql` + Spend Cap + Turnstile sitekey/Dashboard toggle + Auth dashboard hardening + Android release keystore secrets + merge `fix/audit-phase3` to `main`).

---

## Attacker's View — Could a Hacker, Scammer, or Bot Get Me in Trouble or Harm My Users?

**Short answer: Yes, right now there are 3 confirmed ways users can be harmed or have accounts stolen, and 2 unblocked bot/cost abuse paths once you launch publicly.** None of the Supabase Auth server-side limits could be tested live (read-only rules), so nothing below is marked `blocked`.

Here are the **5 most plausible ways a stranger, scammer, or bot could abuse Ibadah Quest**:

1. **Email bombing & locking out real users from sign-up / password reset (`EP-01`, `EP-05`, `HIGH-08`) — `untested` *(repo side: `open`; live Supabase limits unverified)***
   - **What they do:** Anyone can copy the public Supabase `anon` key from `core/cloud-auth.js:6` and fire automated requests at `/auth/v1/signup` and `/auth/v1/recover` with strangers' emails. There is zero CAPTCHA in the app.
   - **What it costs you:** On Supabase's built-in emailer (very low hourly limit, ~2–4 emails/hour project-wide), one bot blocks **all real users** from signing up or resetting passwords. On custom SMTP without CAPTCHA, bots can send spam from your domain, hurt deliverability/blacklist your domain, and run up email bills.
   - **What to switch on first:** Enable **Cloudflare Turnstile** (or hCaptcha) in Supabase Auth + client form, tighten per-IP/per-email rate limits in Supabase Dashboard, and set email-volume alerts before switching to custom SMTP.

2. **Database bloat attack filling Supabase storage (`DB-01`..`DB-04`, `HIGH-09`) — `open` *(in repo SQL migrations; live DB unverified)***
   - **What they do:** A stranger creates one free account and loops `POST /rest/v1/user_states` sending huge JSONB payloads (10+ MB each) or inserts unlimited `dhikr_sessions` / `daily_logs` rows. The SQL migrations contain **no max size check** and **no row-count limit**.
   - **What it costs you:** On Supabase Free (500 MB database cap), one account can freeze saves for everyone in minutes; on Pro with overages enabled, it drives up database disk and egress costs.
   - **What to switch on first:** Add a `CHECK (pg_column_size(state) <= 524288)` constraint (512 KB max) and text-length checks in a new migration, enforce per-user row caps via Postgres trigger, and turn on **Supabase spend cap** / billing alerts.

3. **Account takeover via XSS (Tafsir API, Toast, or Shared Backup JSON) (`HIGH-05`, `HIGH-06`, `HIGH-07`) — `open` *(actively reproduced in local Chromium)***
   - **What they do:** Crafted HTML in `api.quran.com` Tafsir responses, a mosque name typed/imported into Masjid Check-ins, or a malicious backup `.json` file executes JavaScript inside your app origin (CSP `'unsafe-inline'` does not stop it) and steals `iq_supabase_auth` tokens — or wipes the user's PIN lock (`iq_sec_default`) and injects an attacker's session token so the victim unknowingly uploads prayers to the attacker's account.
   - **What it costs you:** Compromised user accounts, stolen religious habit/location/Zakat data, and severe reputational harm.
   - **What to switch on first:** Replace Tafsir regex sanitizer with a DOM allowlist parser, render `toast()` text via `textContent` / `escapeHTML`, restrict backup restore to an explicit allowlist + `10 MB` cap.

4. **Shared-device & browser-cache private data leak into the next user's cloud account (`BLK-01`, `BLK-04`, `MED-07`) — `open` *(reproduced locally: Chromium for `BLK-01`, Node SW VM for `BLK-04`)***
   - **What they do:** No hacker even needed — on a shared family phone, school PC, or mosque kiosk, User A clicks **Sign Out** (and even if they unchecked *"Keep me signed in"*, that checkbox is ignored), leaving their prayers, location, and Zakat inputs in `localStorage`/`IndexedDB` **AND** leaving their raw Supabase `user_states` JSON permanently cached inside Service Worker `CacheStorage('iq-cdn-v1')` (`BLK-04`). When User B creates a new account, the app **silently uploads User A's data into User B's Supabase account**.
   - **What it costs you:** Serious privacy breach (religious practice is sensitive/special-category personal data in regions like the EU/UK) and loss of user trust.
   - **What to switch on first:** Exclude Supabase/API hosts from `sw.js` `iq-cdn-v1` caching immediately (and purge `iq-cdn-v1` on Sign-Out & Delete All Data), wipe local user-scoped state on Sign-Out, stamp `_cloudUserId` so `pullState` never seeds User B from User A's data, and wire `#cloudAuthRemember` to `sessionStorage`.

5. **Credential stuffing & hijacked mobile update link (`EP-02`, `MED-14`, `MED-15`) — `untested` *(repo side: `open` for password strength, CAPTCHA & update URL validation)***
   - **What they do:** Bots try leaked email/password lists against `/auth/v1/token?grant_type=password` (the app currently allows 6-character passwords with no leaked-password check visible in repo and no CAPTCHA). Separately, if your GitHub Pages `version.json` is ever altered, Android/iOS users can be prompted to open an unvalidated `apkUrl` pointing to malware.
   - **What it costs you:** Takeover of user accounts with weak passwords, or malware warnings / legal exposure if an update link is abused.
   - **What to switch on first:** Raise minimum password length (`>= 8`–`12` chars), enable **leaked-password protection** & MFA for your Supabase admin account, add Turnstile CAPTCHA, and lock `apkUrl` in `native-bridge.js` to `https://github.com/AhnafMohsieu/Ibadah-Quest/releases/`.

*(For full technical details, detection signals, and residual risks, see `HIGH-05`–`HIGH-09`, `BLK-01`, `MED-13`–`MED-16`, and Pass 7 Supabase checks.)*

---

## Summary of Findings (49 Audited — Repo Phase 3 Complete; Live Owner Ops Remaining)

| ID | Severity | Area | Title | Confirmed? | Status |
|---|---|---|---|---|---|
| BLK-01 | Blocker | 9. Supabase & user data / 11. Privacy | Sign-Out leaves User A's private worship state on disk and automatically uploads it into a new User B's Supabase account on next sign-in | Confirmed by running (`audit-evidence/pass2-browser-walk.json`) | Fixed & verified (Batch 1) |
| BLK-02 | Blocker | 1. Bugs & logic / Data loss | Session expiry mid-flow silently destroys unsynced local prayers when user re-authenticates (`pullState` overwrites `S`) | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 1) |
| BLK-03 | Blocker | 1. Bugs & logic / Data loss | Two open browser tabs silently clobber each other's logged prayers (no `storage` listener; blind last-write-wins overwrite) | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 2) |
| BLK-04 | Blocker | 11. PWA / 9. Supabase & privacy | `sw.js` caches every cross-origin `GET` (incl. private Supabase `user_states`) in persistent `iq-cdn-v1`, surviving Sign-Out & Delete All Data and serving stale cloud state | Confirmed by running Node SW VM (`audit-evidence/pass10-sw-cache-proof.json`) | Fixed & verified (Batch 1) |
| HIGH-01 | High | 1. Bugs & logic / Roles | Local guest mode is unreachable: Welcome & Quick Setup force a non-dismissible Cloud Sign-In wall | Confirmed by running (`audit-evidence/pass2-high01-auth-wall.png`) | Fixed & verified (Batch 4) |
| HIGH-02 | High | 1. Bugs & logic / Navigation | Zakat Calculator, Charity/Finance Tracker, and Hifz/SRS Memorization are unreachable because `LEGACY_TAB_REMAP` redirects them to `dhikr` | Confirmed by running (`audit-evidence/pass2-high02-charity-remap.png`) | Fixed & verified (Batch 4) |
| HIGH-03 | High | 1. Bugs & logic / XP caps | `compactXpDaily()` deletes every `xpDaily` key on every page load (`:` vs `|` delimiter bug), resetting all daily XP caps | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 4) |
| HIGH-04 | High | 3. UI states & accessibility | WCAG 2.2 AA critical/serious failures: `role="tab"` without `tablist`, nested interactive header controls, and tap targets `< 24×24px` (`6×6px` dots, `12px` XP btn) | Confirmed by running `axe-core@4.10.2` (`audit-evidence/pass4-visual-a11y.json`) | Fixed & verified (Batch 6 — `0` axe-core violations across 9 routes/themes) |
| HIGH-05 | High | 4. Security & privacy / XSS | `TafsirLibrary.sanitizeRichText()` regex sanitizer bypassed by `<img src="x"onerror=...>`, `<scr<script></script>ipt>`, `<script >`, `java&#x09;script:` — executes under CSP | Confirmed by running (`audit-evidence/pass5-security-proofs.json`) | Fixed & verified (Batch 3) |
| HIGH-06 | High | 4. Security & privacy / XSS | DOM XSS via unescaped user input in `toast()` `innerHTML` sink (`masjid-checkins.js:94` executed `<img onerror>`, variant `auth.js:888`) | Confirmed by running (`audit-evidence/pass5-security-proofs.json`) | Fixed & verified (Batch 3) |
| HIGH-07 | High | 4. Security & privacy / Storage | Backup restore writes arbitrary JSON keys directly into `localStorage` & `IndexedDB` (wipes `iq_sec_default` PIN, can overwrite `iq_supabase_auth`), zero file-size cap | Confirmed by running (`audit-evidence/pass5-security-proofs.json`) | Fixed & verified (Batch 3) |
| HIGH-08 | High | 5. Abuse & attackers / Bots | Zero CAPTCHA/bot protection on public `/signup`, `/recover`, and `/token` Auth forms — built-in SMTP DoS or custom SMTP spam/bill risk | Code read only (Pass 6; live Supabase limits unverified) | Partial — client hook ready (Batch 7; needs owner Turnstile sitekey + CSP + Supabase Dashboard toggle) |
| HIGH-09 | High | 5. Abuse & attackers / DB bloat | Supabase migrations lack `pg_column_size(state)` JSONB caps, text length checks, and row-count limits — one account can fill the 500 MB DB | Code read only (Pass 6, `001..002.sql`; live DB unverified) | Fixed in repo (Batch 5 — `004_hardening_and_delete_account.sql` local only; apply on staging/live + enable Spend Cap) |
| HIGH-10 | High | 9. Supabase & user data / Legal | "Delete Everything" deletes only `user_states` (orphans `auth.users`, `profiles`, `daily_logs`, `dhikr_sessions`) and ignores failure response while reporting cleared | Confirmed by running (`audit-evidence/pass2-browser-walk.json`) + code read | Fixed in repo & verified (Batch 5 — client aborts wipe on error + calls `delete_my_account` RPC; deploy `004` SQL to live DB) |
| MED-01 | Medium | 8. Launch readiness / Docs | Docs, onboarding copy, and code contradict each other on offline-first / no-account vs `ONLINE_ONLY` / mandatory Supabase login | Code read + runtime (`core/offline.html`) | Fixed & verified (Batch 13 — `ONLINE_ONLY = false`; aligned `offline.html`, `privacy.html`, `index.html`, `manifest.json`, `package.json`, `docs/user-guide.md`) |
| MED-02 | Medium | 1. Bugs & logic / UI dead end | "Component Gallery" button in Profile > Settings calls missing `#panel-gallery` / `renderComponentGallery`, blanking the screen | Confirmed by running (`audit-evidence/pass2-med02-blank-gallery.png`) | Fixed & verified (Batch 8 — button & dead references removed) |
| MED-03 | Medium | 1. Bugs & logic / Routing | In-page `#/<cat>/<tab>` URL hash navigation has no `hashchange` handler and triggers `goBackTab()`, navigating backwards instead of opening the route | Confirmed by running (`audit-evidence/pass2-browser-walk.json`) | Fixed & verified (Batch 8 — `hashchange` + `popstate` guard) |
| MED-04 | Medium | 1. Bugs & logic / Auth form | After Sign-Up with email confirmation pending, submit button changes to `"Sign In & Sync"` without re-rendering form, so clicking it re-submits `'signup'` | Confirmed by running (`audit-evidence/pass2-browser-walk.json`) | Fixed & verified (Batch 8 — re-renders Sign-In form preserving email & banner) |
| MED-05 | Medium | 1. Bugs & logic / Broken button | `resetDhikr()` passes callback as `msg` arg to `iqConfirmDialog`, printing raw JS code and failing to reset counts `>= 5` | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 9 — 5-arg `iqConfirmDialog`) |
| MED-06 | Medium | 1. Bugs & logic / Sync race | `CloudSync.pushState()` drops edits made while a push is in flight (`busy: true`) and reports `syncState: "synced"` | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 2) |
| MED-07 | Medium | 1. Bugs & logic / Auth form | `"Keep me signed in on this device"` checkbox (`#cloudAuthRemember`) is ignored; `persistSession: true` is hardcoded | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 9 — `sessionStorage` adapter wired to `#cloudAuthRemember`) |
| MED-08 | Medium | 1. Bugs & logic / Back button | `iqHandleBackGesture()` omits Quick Guide, Prayer Tap Sheet & Guided Tour, and lets invisible passive `#toastOverlay` swallow Back | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 9 — guards `iq-modal-open` + closes Tour/PrayerTap/QuickGuide) |
| MED-09 | Medium | 1. Bugs & logic / Validation | Zakat Calculator accepts negative liabilities (inflating Zakat due) and silently replaces `0` bullion price with stale defaults | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 10 — rejects negatives & `<=0` active metal price) |
| MED-10 | Medium | 3. UI states & accessibility | WCAG 2.2 AA color contrast fails on Quick Guide header (`2.41:1`) and Dark/Night themes (`#127442` -> `2.89:1`–`3.41:1`, white on `#1b8f54` -> `4.11:1`) | Confirmed by running `axe-core@4.10.2` (`audit-evidence/pass4-visual-a11y.json`) | Fixed & verified (Batch 6 — `0` contrast violations in Light/Dark/Night/Quick Guide) |
| MED-11 | Medium | 2. Visual & layout / i18n | `"Today's Quests"`, `"Reminders"`, `"MISSED"` stay English in AR/BN; Arabic RTL shows `d٠`, `%٠`, `٥:٢٠a` mixed BiDi & truncated nav `"الملف الش..."` | Confirmed by screenshots (`pass4-360-ar-rtl-today.png`, `pass4-360-bn-today.png`) | Fixed & verified (Batch 11 — AR/BN keys, short AR `الملف`, `<bdi dir="ltr">` wrap) |
| MED-12 | Medium | 2. Visual & layout / UX | Brand-new users opening the app in the evening immediately see bright red `MISSED` badges stamped on 4 prayers before Day 1 onboarding finishes | Confirmed by screenshots (`pass4-360-light-today.png`, `pass4-1440-light-today.png`) | Fixed & verified (Batch 10 — Day-0 shows neutral `EARLIER` badge) |
| MED-13 | Medium | 4. Security & privacy / Headers | CSP `script-src 'self' 'unsafe-inline'` permits inline XSS; `privacy.html` & `404.html` lack CSP; GitHub Pages cannot emit HSTS/`nosniff`/`frame-ancestors` | Confirmed by running (`index.html:6`, `audit-evidence/pass5-security-proofs.json`) | Fixed in repo (Batch 11 & 13 — dropped unused `wss://`, added CSP + referrer policy to `privacy.html`/`404.html`/`terms.html`/`offline.html`; GitHub Pages header limits remain) |
| MED-14 | Medium | 4. Security & privacy / Updates | Capacitor `checkForAppUpdate()` opens `remote.apkUrl` without validating `https:` scheme or allowed host (`github.com` / `ahnafmohsieu.github.io`) | Code read only (Pass 5, `features/native-bridge.js:211-221`) | Fixed & verified (Batch 11 — `_validateApkUrl` enforces `https://github.com/AhnafMohsieu/Ibadah-Quest/releases/`) |
| MED-15 | Medium | 5. Abuse & attackers / Auth & Ops | Weak 6-char password minimum, no client 429 rate-limit UX, and no kill switch, ban runbook, or spike alerts for Auth/DB compromise | Code read only (Pass 6) | Fixed in repo (Batch 7 — 8-char floor, 429 UX + warn, runbook; Dashboard toggles pending owner) |
| MED-16 | Medium | 5. Abuse & attackers / Legal | Missing Terms of Service & minimum age policy for religious/location cloud data; `privacy.html` directs users to public GitHub Issues; no `security.txt` | Code read only (Pass 6, `privacy.html:120`) | Fixed & verified (Batch 13 — added `terms.html`, `.well-known/security.txt`, 13+/16+ EEA age notice & private email contact in `privacy.html`) |
| MED-17 | Medium | 9. Supabase & auth / OAuth | Supabase client omits `flowType: 'pkce'`, defaulting OAuth & password recovery links to implicit `#access_token=` URL fragments | Code read only (Pass 7, `core/cloud-auth.js:91-97`) | Fixed & verified (Batch 7 — `flowType: 'pkce'`) |
| MED-18 | Medium | 9. Supabase & data integrity | Normalized mirror bugs: `profiles.display_name` never sent, `dhikr_sessions.phrase` always `""`, same-ms `ts_` PK collision (`21000`), silent error swallow & non-atomic writes | Confirmed in `pass2-browser-walk.json:1750-1778` + code read | Fixed & verified (Batch 2) |
| MED-19 | Medium | 7. Performance & bloat / CWV | Cold load ships `359.9 KB` gz unminified JS (`63` blocking scripts), `133` requests, `53.6s` slow-3G DCL, `CLS = 0.2738` (poor), `7,876` DOM nodes, `616/787` imgs missing dims | Confirmed by running (`pass8-perf-readiness.json`, `pass8-network-perf.json`) | Partial (Batch 15 — deferred hidden 304-badge Trophy Cabinet DOM off boot + pre-paint boot gate; optional JS minification/bundler remains post-launch) |
| MED-20 | Medium | 10. Worship accuracy / High-lat | Tromso (`69.6°N`) winter `2026-12-21` with `PolarCircleResolution.AqrabYaum` puts `Asr 10:52` before `Sunrise 10:57` & `Dhuhr 11:32` | Confirmed by running (`pass9-worship-bench.json`) | Fixed & verified (Batch 10 — monotonic order guard + polar masjid warning banner) |
| MED-21 | Medium | 11. Mobile / Capacitor | Debug-signed APK fallback without keystore secrets, unsigned iOS IPA, missing Android location manifest perms, zero deep-link OAuth round-trip | Code read only (Pass 10, `.github/workflows/build-mobile.yml`, `AndroidManifest.xml`) | Fixed in repo (Batch 15 — Android location perms, `ibadahquest://auth-callback` + `appUrlOpen` PKCE handler, CI blocks publishing unsigned debug APK to `latest`; owner keystore secrets pending) |
| MED-22 | Medium | 11. PWA / Service Worker | Manual `MANIFEST_REV = 120` vs `sw.js?v=71`, `skipWaiting()` bypasses `showUpdateBanner`, silent per-URL precache fallback, unbounded `version.json?t=` cache entries | Code read + SW VM (`pass10-sw-cache-proof.json`) | Fixed & verified (Batch 1 & 12 — removed install `skipWaiting()`, excluded `version.json`, logged precache fallback skips, bumped `MANIFEST_REV = 122`) |
| MED-23 | Medium | 6. Network / 11. Supply chain | Opening Hadith tab triggers `preloadRemoteCollections()` (15 parallel jsDelivr calls) on floating `@1` tag with zero SRI | Code read only (Pass 10, `core/render-hadith.js:156`, `features/hadith-library.js:5,103`) | Fixed & verified (Batch 12 — removed tab-open burst preload; collections & Arabic backfill load strictly on click) |
| LOW-01 | Low | 8. Launch readiness / Lint | `npm run lint` passes `--quiet --ignore-pattern tests`, hiding `1,315` ESLint warnings (`no-undef`, `eqeqeq`, `no-empty`) and skipping `tests/` | Confirmed by running (`audit-evidence/pass2-build-lint-test.log`) | Deferred (non-blocking post-launch tooling cleanup with `LOW-08` ESLint v9 upgrade) |
| LOW-02 | Low | 3. UI states & accessibility | Achievement badge toasts set `pointer-events: auto` on full-viewport `#toastOverlay`, swallowing navigation clicks for ~2.9s per badge | Confirmed by running (`audit-evidence/pass2-ui-click-walk.json`) | Fixed & verified (Batch 14 — `#toastOverlay` keeps `pointer-events: none` on non-modal toasts) |
| LOW-03 | Low | 1. Bugs & logic / Counters | `S.combos.fajr` and `S.combos.prayers` increment on check and never roll back on immediate uncheck | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 14 — same-day combo snapshot & rollback on uncheck) |
| LOW-04 | Low | 1. Bugs & logic / Timezone | `compactDhikrSessions()` uses UTC `toISOString().slice(0, 10)` instead of local date key, shifting dates back 1 day in UTC+ timezones | Confirmed by running (`audit-evidence/pass3-check1-results.json`) | Fixed & verified (Batch 14 — local `formatDateKey(new Date(ts))`) |
| LOW-05 | Low | 1. Bugs & logic / Links | `render-hadith.js:95` builds `sunnah.com/nawawi/...` (unconfirmed slug mismatch vs `nawawi40`); `404.html:8,89` hardcodes `/Ibadah-Quest/` & prod URL | Code read + runtime href inspect (Pass 3) | Fixed & verified (Batch 12 & 13 — mapped `nawawi`->`nawawi40`, `qudsi`->`qudsi40`; relative paths in `404.html`) |
| LOW-06 | Low | 3. UI states & accessibility | Auth errors lack `role="alert"`/`aria-describedby`; duplicate `banner`/`main` landmarks on overlays, missing `<main>` on `privacy.html`/`404.html`, heading skips | Confirmed by running `axe-core@4.10.2` (`audit-evidence/pass4-visual-a11y.json`) | Fixed & verified (Batch 6; `dua`/`hadith`/`badges` `h1` & screen-reader manual check unverified) |
| LOW-07 | Low | 2. Visual & layout / Tokens | `1,435` hardcoded hex colors outside `tokens.css`, `30` raw `z-index` values up to `100000`, and `44` Settings controls at `34px` (`<44px` AAA target) | Confirmed by running (CSS scan + `audit-evidence/pass4-visual-a11y.json`) | Deferred (non-blocking visual token consolidation) |
| LOW-08 | Low | 4. Security & privacy / Tooling | Supabase JWTs stored in `localStorage` (XSS-amplified); `eslint` `^8.57.1` is EOL major; `api.aladhan.com` fallback receives 2dp rounded coords (disclosed) | Code read + `npm outdated` (Pass 5) | Mitigated (XSS vectors `HIGH-05`/`HIGH-06` fixed; ESLint v9 upgrade deferred post-launch) |
| LOW-09 | Low | 5. Abuse & attackers / Ops & License | `sync-queue.js` retries every 30s indefinitely with no max retry count on 400/403 errors; third-party religious text/audio attribution & license check recommended | Code read only (Pass 6) | Fixed & verified (Batch 13 & 14 — max 5 retries, stops on permanent 4xx errors, attribution in `terms.html`) |
| LOW-10 | Low | 9. Supabase & data / Schema | `exportData()` omits `iq_content_error_reports`; `003` lacks explicit `REVOKE` from `anon`/`public`; `001..002` lack `CHECK` constraints for non-negative ints & `theme` | Code read only (Pass 7) | Fixed in repo (Batch 5 — export fixed + `004` SQL local only) |
| LOW-11 | Low | 7. Bloat / 8. Launch readiness | Dead `core/helpers.js` & `#onboardingOverlay`, duplicate `146.1 KB` app icon, leftover `console.log` (`actions.js:351`), false *"Nothing is sent"* doc, missing Aladhan/update timeouts, `window.__iq*` hooks | Confirmed by running (`pass8-perf-readiness.json`) + code read | Fixed in repo (Batch 13 & 14 — fixed `docs/user-guide.md`, added 12s `AbortController` timeouts to Aladhan & update fetches; dead-file removal optional) |
| LOW-12 | Low | 10. Worship / 11. PWA & PIN | 400-day `current_streak` cap (`prayers.js:189`), S9:1 transliteration typo (`'anhattum`, flag for scholar), Quran pool license notes, tabular Hijri `0..+2d` drift, no `storage.persist()`, 4-digit PIN cracked in `126.85 ms` | Confirmed by running (`pass9-deep-worship.json`, `pass10-pwa-mobile-capacity.json`) | Fixed in repo (Batch 14 — raised streak cap to 3650d, called `navigator.storage.persist()`, relabeled PIN as casual screen lock; S9:1 transliteration flagged for scholar review) |

---

## Findings

### Blocker

#### BLK-01 — Sign-Out leaves User A's private worship data on disk and automatically uploads it into a new User B's Supabase account on next sign-in
- **Severity:** Blocker
- **Category:** 9. Supabase: database and user data safety / 11. PWA, mobile and privacy (Cross-user data leak on shared device)
- **File & Line:** `core/data-transfer.js:203-233`, `features/auth.js:811-820`, `core/cloud-sync.js:9-23`, `core/cloud-sync.js:269-277`
- **What's wrong:**
  1. `logout()` in `core/data-transfer.js:203-233` flushes pending pushes, calls `cloudSync.signOut()`, removes `sessionStorage` unlock flags, and re-opens `#introOverlay` — **without clearing `window.S`, `localStorage.getItem('iq9_user_default')`, `iq_zakat_inputs`, `iq9_preimport_*`, or `IndexedDB` (`ibadah-quest` store `state` key `'default'`)**.
  2. Immediately after User A signs out, any subsequent person sharing the browser/device can inspect `localStorage` or `IndexedDB` and read User A's complete religious habit logs, Qada debt, city/coordinates, journal/masjid check-ins, and Zakat/charity records.
  3. Worse: when User B registers or signs into a **new** Supabase account (with zero existing rows in `public.user_states`) on that browser, `submitCloudAuth()` (`features/auth.js:813`) calls `CloudSync.pullState(window.S)`. In `core/cloud-sync.js:269-277`, `pullState` sees `!res.data` for User B, checks `hasMeaningfulLocalData(fallbackState)` — which returns `true` because `window.S` still holds **User A's** worship history — and **immediately executes `await pushState(fallbackState)`, uploading User A's private state into User B's `user_states`, `profiles`, `daily_logs`, and `dhikr_sessions` rows in Supabase**!
- **How to reproduce:**
  1. Sign in as `usera@local.invalid`, log Fajr prayer (`XP = 26`), and open **Profile -> Settings -> Sign Out**.
  2. Inspect `localStorage.getItem('iq9_user_default')`: observe User A's full JSON state (`xp: 26`, `log`, location, etc.) is still stored in cleartext.
  3. Click **Already have an account? Cloud Sync or Restore** and sign in as a brand-new account `userb@local.invalid` (whose `GET /rest/v1/user_states?user_id=eq.<userB_id>` returns 0 rows / `PGRST116`).
  4. Observe the client automatically sends `POST /rest/v1/user_states?on_conflict=user_id`, `POST /rest/v1/profiles`, `POST /rest/v1/daily_logs`, and `POST /rest/v1/dhikr_sessions` containing User A's state under `user_id: <userB_id>`, and User B lands on Today viewing User A's prayers and XP.
- **Attacker / Cross-User Request & Payload:**
  - Triggered automatically on normal UI login by User B (`POST https://qiglgufwxevdzoenbvqu.supabase.co/rest/v1/user_states?on_conflict=user_id` with body `{ "user_id": "<userB_uuid>", "state": { ...UserA_private_state... }, "schema_version": 2 }`).
  - **Realistic worst case:** On any shared family phone/tablet, school/mosque/library computer, or second-hand device where User A clicked **Sign Out**, the next person who creates an account inherits and permanently copies User A's private religious logs, missed prayers/Qada, location, and Zakat/financial figures into their own cloud account.
- **Expected vs Actual:**
  - **Expected:** Signing out of a cloud account wipes local user-scoped state (`window.S`, `iq9_user_default`, `IndexedDB` `'default'`, `iq_zakat_inputs`, `iq9_preimport_*`, `iq_sec_default`) after `flushPending()` succeeds (or scopes local storage keys by authenticated `user.id` and refuses to seed User B's cloud state from data tagged with User A's `_cloudUserId`).
  - **Actual:** Local state uses a single shared `'default'` key that survives sign-out and auto-seeds the next account that logs in.
- **Proposed fix (minimal):**
  1. Stamp `S._cloudUserId = user.id` whenever state is pulled from or pushed to a cloud user.
  2. In `logout()` (`core/data-transfer.js:215-225`), after `flushPending()` completes (or after explicit user confirmation if offline/unsynced changes exist), reset local `'default'` state (`_performResetAll()` + clear `iq_zakat_inputs` and `iq_sec_default`).
  3. In `pullState(fallbackState)` (`core/cloud-sync.js:269-275`), never seed a new cloud account if `fallbackState._cloudUserId && fallbackState._cloudUserId !== user.id`; reset to `freshState()` instead.
- **Confirmed by:** Running in Chromium against local PostgREST mock in Pass 2 (`audit-evidence/pass2-browser-walk.json`: `afterLogoutResidual.residualXp === 26`, `crossUserLeakToUserB.userBSeededWithUserAData === true`, `userBCloudXp === 26`).
- **Status:** **Fixed & verified (Batch 1, `fix/audit-phase3`).** Re-verified in Chromium against production `www/` (`afterLogoutXp: 0`, `zakatCleared: true`, `userBXp: 0`, `dbUserB: null`) + `tests/cloud-sync.test.js` & `tests/logout-isolation.test.js`. Detection: `console.warn('[CloudSync] Blocked cross-user seed attempt...')`.

#### BLK-02 — Session expiry mid-flow silently destroys unsynced local prayers on re-authentication
- **Severity:** Blocker
- **Category:** 1. Bugs and logic (Data loss / session expiring mid-flow)
- **File & Line:** `features/auth.js:811-820`, `core/cloud-sync.js:243-291`
- **What's wrong:** When a user's Supabase JWT expires (`401 JWT expired`) while they are using the app, local worship edits continue saving to `window.S` and `localStorage` with `retryPending: true` (`syncState: 'error'`). When the user signs back in to refresh the session, `submitCloudAuth()` (`features/auth.js:813`) unconditionally calls `CloudSync.pullState(window.S)`. `pullState()` (`core/cloud-sync.js:279-290`) discards `fallbackState` and replaces `window.S` with the older cloud row (`res.data.state`) without merging, flushing pending edits, or warning the user.
- **How to reproduce:**
  1. Sign in with baseline cloud state (`tp: 0` prayers logged today).
  2. Expire the session (`POST /rest/v1/user_states` returns `401 { code: "PGRST301", message: "JWT expired" }`).
  3. Log `Fajr`, `Dhuhr`, and `Asr` (`localTpWhileExpired: 3`, `syncState: "error"`, `retryPending: true`).
  4. Re-authenticate via Sign-In (`submitCloudAuth('signin')`).
  5. Observe `window.S.tp === 0` and `prayersRemainingAfterReauth === 0`.
- **Expected vs Actual:**
  - **Expected:** On re-authentication for the same `user.id`, unsynced local edits (`retryPending` / newer local timestamp) are preserved, merged, or offered as a conflict choice before overwriting `window.S`.
  - **Actual:** All unsynced prayers logged during the expired-session window are silently overwritten by the stale cloud snapshot.
- **Proposed fix (minimal):** Before replacing `window.S` in `pullState(fallbackState)` (`core/cloud-sync.js:279`), compare `fallbackState._cloudUserId === user.id` and check `queue.isRetryPending()` or `fallbackState._localDirtyAt > remoteUpdatedAt`; if local has unsynced changes, push/merge local state (or prompt user Keep Local vs Use Cloud) instead of discarding it.
- **Confirmed by:** Running in Chromium against local PostgREST mock in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_35_SessionExpiryDataLossOnReauth`: `localTpWhileExpired: 3` -> `tpAfterReauth: 0`).
- **Status:** **Fixed & verified (Batch 1, `fix/audit-phase3`).** Re-verified in Chromium against production `www/` (`tpAfterReauth: 3`, `preservedLocal: true`, `cloudTp: 3`) + `tests/cloud-sync.test.js`. Detection: `console.warn('[CloudSync] Preserving unsynced local state during re-authentication')`.

#### BLK-03 — Two open browser tabs silently clobber each other's logged prayers (no `storage` listener; blind last-write-wins overwrite)
- **Severity:** Blocker
- **Category:** 1. Bugs and logic (Data loss / multi-tab concurrency)
- **File & Line:** `core/state.js:184-215`, `core/cloud-sync.js:315-343`
- **What's wrong:**
  1. Zero `window.addEventListener('storage', ...)` listeners exist anywhere in the codebase, so an open Tab B never refreshes `window.S` when Tab A writes to `iq9_user_default`.
  2. `CloudSync.pushState()` (`core/cloud-sync.js:315-327`) increments `revision` purely from client memory and sends an unconditional `upsert(..., { onConflict: 'user_id' })` without checking whether the server `revision` / `updated_at` moved ahead.
  3. Any single action in stale Tab B (e.g., 1 dhikr tap) writes Tab B's stale full-state JSON over both `localStorage`/`IndexedDB` and Supabase `user_states`, wiping all prayers Tab A logged.
- **How to reproduce:**
  1. Sign in with `tp: 0` in Tab A. Open Tab B to the same origin.
  2. In Tab A, log all 5 daily prayers (`tp: 5`, `prayersLogged: 5`) and push to cloud.
  3. In Tab B (without reloading), tap Dhikr once and save/push.
  4. Read `localStorage.getItem('iq9_user_default')` and the Supabase `user_states` row: `persistedTp === 0`, `persistedPrayersRemaining === 0`, `cloudTp === 0`.
- **Expected vs Actual:**
  - **Expected:** Tab B receives `storage` event updates (or reloads latest state before saving) and server/client checks `revision` / `updated_at` to prevent stale snapshots from clobbering newer worship logs.
  - **Actual:** A single tap in a stale tab silently erases every prayer logged in another tab both locally and in Supabase.
- **Proposed fix (minimal):** Add a `window.addEventListener('storage', ...)` listener in `core/state.js` for `prefix + getUser()` that refreshes `window.S` (and re-renders active views) when another tab writes newer state; in `core/cloud-sync.js:327`, use optimistic concurrency (`PATCH` with `.eq('revision', prevRev)` or check `updated_at` before upserting) and merge on conflict.
- **Confirmed by:** Running two tabs in Chromium against local PostgREST mock in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_34_TwoTabsClobber`).
- **Status:** **Fixed & verified (Batch 2, `fix/audit-phase3`).** Added `storage` event sync (`bindStorageSync`) in `core/state.js`, live `_getState()` read in `core/sync-queue.js` `_pushTimer`, and optimistic revision check (`iq:cloud-conflict` + `console.warn`, no blind overwrite or infinite retry) in `core/cloud-sync.js`. Re-verified in two-tab Chromium (`before: 5, after: 5, persistedTp: 5, finalCloudTp: 5`) + `tests/state-storage-sync.test.js` & `tests/cloud-sync.test.js`. *(Residual note: true sub-ms multi-device race can be hardened further with server-side compare-and-swap SQL RPC.)*

#### BLK-04 — Service worker caches private Supabase `user_states` JSON permanently inside `iq-cdn-v1` (survives Sign-Out & Delete All Data; serves stale cloud state)
- **Severity:** Blocker
- **Category:** 11. PWA, mobile and privacy / 9. Supabase & user data safety
- **File & Line:** `sw.js:56-59`, `sw.js:88-105`, `core/data-transfer.js:203-233`, `core/data-transfer.js:264-301`
- **What's wrong:** `sw.js:88-105` checks only `if (!isSameOrigin(req.url))` and caches **every** cross-origin `GET` `200` non-HTML response into `CacheStorage('iq-cdn-v1')` using stale-while-revalidate — with **zero hostname allowlist, zero `Authorization` header check, and zero `Cache-Control` check**. Because `GET https://qiglgufwxevdzoenbvqu.supabase.co/rest/v1/user_states?...` returns `200 application/json`, User A's private worship JSON is stored inside `iq-cdn-v1`. Neither `sw.js` `activate` (comment line 56: *"Keep CDN_CACHE persistent"*), `logout()`, nor `deleteAllUserData()` deletes `iq-cdn-v1`. Worse, `pullState()` receives the stale cached row first on future logins/devices, risking overwriting newer cloud changes. (Dev/Playwright on `localhost` missed this because `index.html:600` unregisters `sw.js` on localhost.)
- **How to reproduce:**
  1. Register `sw.js` on a non-localhost HTTPS origin (or run the pure-Node VM proof).
  2. Perform `GET https://qiglgufwxevdzoenbvqu.supabase.co/rest/v1/user_states?select=state&user_id=eq.<uid>`.
  3. Inspect `caches.open('iq-cdn-v1')`: observe the private response JSON is stored and returned stale on the next `GET` even after Sign-Out.
- **Expected vs Actual:**
  - **Expected:** Only public immutable CDN assets (e.g. `cdn.jsdelivr.net`, `api.quran.com` public Tafsir) enter `iq-cdn-v1`; authenticated Supabase requests and `version.json` always bypass SW cache, and `logout()`/`deleteAllUserData()` clear any user-scoped caches.
  - **Actual:** Every cross-origin `GET`, including private Supabase `user_states`, is persisted indefinitely in `iq-cdn-v1`.
- **Proposed fix (minimal):** In `sw.js:88`, bypass caching entirely whenever `req.headers.get('authorization')`, `url.hostname.endsWith('.supabase.co')`, or `url.pathname.endsWith('/version.json')`. Allowlist only `cdn.jsdelivr.net` and `api.quran.com` for `iq-cdn-v1`, bump `MANIFEST_REV` and rename `CDN_CACHE` to `'iq-cdn-v2'` (deleting `'iq-cdn-v1'` in `activate` to purge already-cached user rows!).
- **Confirmed by:** Running deterministic Node `sw.js` VM proof in Pass 10 (`audit-evidence/pass10-sw-cache-proof.json`: `supabasePrivateStatePersistedInCdnCache: true`).
- **Status:** **Fixed & verified (Batch 1, `fix/audit-phase3`).** Allowlisted `cdn.jsdelivr.net` & `api.quran.com` only in `sw.js` (`iq-cdn-v2`), bypassed `*.supabase.co`, `Authorization` headers, and `version.json`, purged legacy `iq-cdn-v1` in `activate` & Sign-Out/Delete All Data, bumped `MANIFEST_REV = 121` & `sw.js?v=72`. Verified via `tests/sw.test.js`.

---

### High

#### HIGH-01 — Local guest mode is unreachable: Welcome & Quick Setup force a non-dismissible Cloud Sign-In wall
- **Severity:** High *(Subject to Question Q1: if mandatory cloud account sign-in is unintended — as indicated by "About this app: one authenticated user role plus local guest mode", `README.md:7`, and `features/onboarding.js:55` — every user who does not want to create a cloud account or has no internet on first launch is locked out of the app.)*
- **Category:** 1. Bugs and logic (Roles & auth gating)
- **File & Line:** `core/actions.js:99-104`, `core/actions.js:441-453`, `features/auth.js:274-555`, `scripts/smoke-browser.js:113-117`
- **What's wrong:**
  1. In `startJourney()` (`core/actions.js:448-451`), immediately after a brand-new user completes or skips Quick Setup, the code checks `if (window.CloudSync && !window.CloudSync.getCachedUser() && window.Auth && typeof window.Auth.show === 'function') { window.Auth.show('login'); return; }`. Because `assets/vendor/supabase.umd.min.js`, `core/cloud-auth.js`, and `core/cloud-sync.js` are bundled locally, `window.CloudSync` is always defined.
  2. `renderLoginGatewayView()` (`features/auth.js:274-555`) renders a full-screen `#authOverlay` with Sign In, Create Account, Forgot Password, and Continue with Google — **with no "Continue as Guest" button, no "Skip" button, and no close (`×`) button**.
  3. Pressing browser Back on `#authOverlay` (`core/tabs.js:516-519`) invokes `iqBackFromAuthToWelcome()`, returning the user to `#introOverlay`. Reloading the page (`core/actions.js:99-103`) sees `needsAuthLogin === true` and re-opens `#introOverlay`. Notably, the repo's own Playwright smoke test (`scripts/smoke-browser.js:113-116`) had to bypass `#authOverlay` via `document.getElementById('authOverlay').style.display = 'none'`.
- **How to reproduce:**
  1. Open `index.html` in a clean browser profile (empty `localStorage` / `IndexedDB`).
  2. Click **Begin Your Quest** (`#introBtn`).
  3. On Quick Setup (`#introSetupView`), click **Enter Today's Sanctuary** (or **Skip setup**).
  4. Observe `#authOverlay` ("Welcome to the Sanctuary — Sign In / Create Account") covers the entire screen with no guest/skip/close option.
- **Expected vs Actual:**
  - **Expected (per "About this app" & `README.md`):** New users can enter Today's Sanctuary in local guest mode without creating a Supabase account, and optionally sign in later from Profile > Settings.
  - **Actual:** Users are trapped between `#introOverlay` and `#authOverlay` unless they register/sign in with Supabase (requiring internet) or hide `#authOverlay` via browser DevTools.
- **Proposed fix (minimal):** If guest mode is intended (Q1), add a `"Continue Offline as Guest"` secondary button in `renderLoginGatewayView()` (`features/auth.js`) that sets a `localStorage` flag (e.g., `iq_guest_mode = '1'`), calls `window.Auth.enterApp('default')`, and update `needsAuthLogin` / `startJourney()` in `core/actions.js:99,448` to allow guest sessions when `iq_guest_mode === '1'`.
- **Confirmed by:** Running in Chromium in Pass 2 (`audit-evidence/pass2-high01-auth-wall.png`, `audit-evidence/pass2-browser-walk.json`: `hasGuestOrClose: false`).
- **Status:** **Fixed & verified (Batch 4, `fix/audit-phase3`).** Added `"Continue Offline as Guest"` (`#cloudAuthGuestBtn`) and `Auth.continueAsGuest()` (`iq_guest_mode = '1'`) in `features/auth.js` and updated `core/actions.js` boot/Quick-Setup gates; cleared on cloud sign-in. Re-verified in Chromium on `www/` (`activePanel: "panel-today"`, survives reload) + `tests/guest-mode.test.js`.

#### HIGH-02 — Zakat Calculator, Charity/Finance Tracker, and Hifz/SRS Memorization are unreachable because `LEGACY_TAB_REMAP` redirects them to `dhikr`
- **Severity:** High
- **Category:** 1. Bugs and logic (Broken navigation / unreachable core features)
- **File & Line:** `core/tabs.js:103-109`, `core/tabs.js:227-229`, `index.html:417-418`, `features/search.js:63`, `features/iq-shell.js:463-466`, `README.md:21`
- **What's wrong:**
  - `index.html:417-418` ships `#panel-charity` (containing `#charityArea`, `#financeArea`, and `#zakatcalcArea`) and `#panel-memorization` (containing `#memorizationArea`), and `index.html:551,561` loads `features/finance.js` and `features/zakat-calc.js`.
  - `core/tabs.js:8-13` even defines `NESTED_BREADCRUMBS` for `charity` ("Charity & Zakat") and `memorization` ("Hifz & SRS"), and `core/tabs.js:300,320-324` wires `_lazyRender` for `charity` (including `renderZakatCalc()`) and `memorization` (`renderMemorization()`).
  - **However**, `LEGACY_TAB_REMAP` in `core/tabs.js:105-108` contains:
    ```js
    charity: 'dhikr',
    finance: 'dhikr',
    zakatcalc: 'dhikr',
    memorization: 'dhikr',
    ```
  - At the very start of `activateTab(tabId)` (`core/tabs.js:228`), `tabId = LEGACY_TAB_REMAP[tabId] || tabId;` rewrites `'charity'`, `'finance'`, `'zakatcalc'`, and `'memorization'` to `'dhikr'`. Consequently, no button, Global Search result (`features/search.js:63` `tab: 'charity'`), quick action (`features/iq-shell.js:463`), or URL hash (`#/worship/charity`, `#/worship/memorization`) can ever open Zakat, Charity, Finance, or Hifz! Furthermore, `README.md:21` tells users Zakat calculator is inside **Profile**, where no Zakat button or area exists.
- **How to reproduce:**
  1. Open the app and type `"zakat"` or `"charity"` into the Global Search input on Today, then click any `"Giving & Zakat"` result — or navigate directly to `#/worship/charity` or `#/worship/memorization`.
  2. Observe the app opens Practice > **Dhikr** (`#panel-dhikr`) instead of `#panel-charity` or `#panel-memorization`.
- **Expected vs Actual:**
  - **Expected:** Users can reach Zakat Calculator, Charity/Finance Tracker, and Hifz/Memorization from the UI (e.g., Practice / Profile cards and Global Search) and via `#/worship/charity` and `#/worship/memorization`.
  - **Actual:** All four tab IDs are unconditionally remapped to `'dhikr'`, making Zakat, Charity, Finance, and Hifz dead/unreachable UI panels.
- **Proposed fix (minimal):** Remove `charity: 'dhikr'` and `memorization: 'dhikr'` from `LEGACY_TAB_REMAP`, remap `finance: 'charity'` and `zakatcalc: 'charity'` (matching `core/state-schema.js:27` and `core/actions.js:153`), add Quick Jump entries in `features/search.js` plus entry cards/buttons in Practice (and/or Profile for Zakat, matching `README.md:21`).
- **Confirmed by:** Running in Chromium in Pass 2 (`audit-evidence/pass2-high02-charity-remap.png`, `audit-evidence/pass2-ui-click-walk.json`: `worship/charity` and `deepLinkReloadCharity` both activate `panel-dhikr`).
- **Status:** **Fixed & verified (Batch 4, `fix/audit-phase3`).** Removed `charity`/`memorization` -> `'dhikr'` from `LEGACY_TAB_REMAP`, mapped `finance`/`zakatcalc` -> `'charity'`, and added `fasting`, `charity` (`Zakat`), and `memorization` (`Hifz`) to `TAB_GROUPS.worship`. Re-verified in Chromium on `www/` (`charityActive: true`, `zakatRendered: true`, `memActive: true`, `fastingActive: true`) + `tests/cross-tab-routing.test.js` & `tests/tab-groups.test.js`.

#### HIGH-03 — `compactXpDaily()` wipes every today's `xpDaily` cap key on every page load (`:` vs `|` delimiter mismatch)
- **Severity:** High
- **Category:** 1. Bugs and logic (Wrong calculations / broken daily XP caps)
- **File & Line:** `core/state-compaction.js:59-61`, `core/xp.js:56`, `core/xp.js:73`, `core/actions.js:133`
- **What's wrong:** `grantDailyXp()` (`core/xp.js:56`) and `grantCappedDailyXp()` (`core/xp.js:73`) key entries with a pipe delimiter (`'masjid_checkin|2027-01-01'`, `'qada_backlog|count|2027-01-01'`). On every app boot (`core/actions.js:133`), `compactStorage()` calls `compactXpDaily()` (`core/state-compaction.js:59-61`), which runs `var dateStr = key.split(':')[0]; var dateMs = new Date(dateStr).getTime(); if (dateMs >= cutoff) keep[key] = daily[key];`. Because the keys contain `|` instead of `:`, `new Date('masjid_checkin|2027-01-01').getTime()` returns `NaN`, `NaN >= cutoff` is `false`, and **every single daily XP cap key — including today's — is deleted on every page reload**.
- **How to reproduce:**
  1. Call `grantDailyXp(15, 'masjid_checkin')` (returns `true`, adds `+15 XP`).
  2. Call it again before reload (returns `false`, capped).
  3. Call `window.compactStorage()` (or reload the page — invoked by `initApp()`).
  4. Observe `Object.keys(S.xpDaily)` is `[]`; calling `grantDailyXp(15, 'masjid_checkin')` returns `true` again (`+30 XP` total).
- **Expected vs Actual:**
  - **Expected:** `compactXpDaily()` retains keys whose trailing date is within the last 14 days and only prunes older keys.
  - **Actual:** Every non-underscore `xpDaily` entry is discarded on every boot, breaking all daily XP anti-farm caps (masjid check-in, Qada backlog, reading cards, etc.).
- **Proposed fix (minimal):** In `core/state-compaction.js:59`, extract the trailing `YYYY-MM-DD` date segment (`var parts = key.split('|'); var dateStr = parts[parts.length - 1];`) and parse `new Date(dateStr + 'T00:00:00').getTime()`.
- **Confirmed by:** Running in Chromium in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_11_XpDailyCapWipedOnReload`: `keysBeforeCompact: ["masjid_checkin|2027-01-01"]` -> `keysAfterCompact: []` -> `xpGainedTotal: 30`).
- **Status:** **Fixed & verified (Batch 4, `fix/audit-phase3`).** Updated `compactXpDaily()` in `core/state-compaction.js` to parse both `|`-delimited trailing dates and legacy `:`-delimited leading dates. Re-verified in Chromium on `www/` (`secondAfterCompact: false`) + `tests/state-compaction.test.js`.

#### HIGH-04 — WCAG 2.2 AA critical/serious failures: `role="tab"` missing `tablist`, nested interactive header controls, and sub-`24×24px` tap targets
- **Severity:** High
- **Category:** 3. UI states and accessibility (WCAG 2.2 AA conformance)
- **File & Line:** `index.html:710-716`, `index.html:310-322`, `styles/main.css:5172-5174`, `styles/main.css:4943`
- **What's wrong:**
  1. **`[CRITICAL] aria-required-parent` (100 nodes across all 20 axe runs):** All 5 bottom-nav buttons (`index.html:711-715`) declare `role="tab"` inside `<nav class="bnav" id="bnav">` which has no `role="tablist"` wrapper (and navigation links should generally use `<nav>`/`aria-current="page"` rather than `role="tab"` without `tabpanel`).
  2. **`[SERIOUS] nested-interactive` (20 runs):** `.iq-tb-crest-wrap` (`index.html:310`) is `<div role="button" tabindex="0">` containing nested focusable `<button class="tb-user-meta">` and `<button id="tbXP">` (`index.html:316,321`), breaking screen-reader announcements and keyboard semantics.
  3. **`[SERIOUS] target-size` (WCAG 2.2 SC 2.5.8 `< 24×24px`):** `button.carousel-dot` measures `6×6px` (inactive) / `16×6px` (active) (`styles/main.css:5173-5174`, explicitly excluded from the `44px` rule at `main.css:4943`); at `640px`–`1440px`, `button#tbXP` measures `46×12px`, `button.iq-qibla-chip` `52×18px`, and `button.tb-user-meta` `113×20px`.
- **How to reproduce:**
  1. Open any route and run `axe-core@4.10.2` (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`).
  2. Inspect bottom nav, top header crest/XP buttons, and Today's carousel dots.
- **Expected vs Actual:**
  - **Expected:** Zero Critical/Serious `axe-core` violations; valid ARIA roles, no nested focusable controls, all interactive targets `>= 24×24 CSS px` (aim `44×44`).
  - **Actual:** Every screen fails Critical `aria-required-parent`, Serious `nested-interactive`, and Serious `target-size`.
- **Proposed fix (minimal):** Wrap `.bnav-btn` buttons in a `<div role="tablist">` (or switch bottom nav to semantic buttons with `aria-current="page"` and drop `role="tab"`); remove `role="button" tabindex="0"` from `.iq-tb-crest-wrap` (keep one outer button or independent inner buttons); increase `.carousel-dot` hit area via transparent padding (`min-width: 24px; min-height: 24px;`) and give `#tbXP`, `.tb-user-meta`, and `.iq-qibla-chip` `min-height: 24px`.
- **Confirmed by:** Running `axe-core@4.10.2` in Chromium in Pass 4 (`audit-evidence/pass4-visual-a11y.json`).

#### HIGH-05 — XSS bypass in `TafsirLibrary.sanitizeRichText()` regex sanitizer executes inline JS even under CSP
- **Severity:** High
- **Category:** 4. Security and privacy (XSS via external API payload)
- **File & Line:** `features/tafsir-library.js:7-21`, `features/tafsir-browser.js:59`, `index.html:6`
- **What's wrong:** `TafsirLibrary.sanitizeRichText()` attempts to sanitize upstream HTML from `https://api.quran.com/api/v4/tafsirs/169/by_ayah/{s}:{a}` with regexes before inserting it via `el.innerHTML` (`features/tafsir-browser.js:59`). Because regex cannot parse HTML properly, multiple trivial payloads bypass it — and because `index.html:6` CSP specifies `script-src 'self' 'unsafe-inline'`, inline event handlers execute immediately in the app origin (with full read access to `localStorage.getItem('iq_supabase_auth')`!).
- **Attacker Payload & Proof:**
  - `<img src="x"onerror="window.__tafsirXssHit.push('noSpace')">` (no whitespace before `onerror`, bypassing `/\son[a-z]+\s*=/`) -> **EXECUTED** (`tafsirXssExecuted: ["noSpace"]`).
  - `<scr<script></script>ipt>window.__t1=1</script>` -> survived as `<script>window.__t1=1</script>`.
  - `<script >window.__t8=1</script >` -> survived verbatim.
  - `<a href="java&#x09;script:window.__t3=1">click</a>` -> survived (entity-encoded scheme).
  - `<img src=x oonnerror="a"onerror="window.__t10=1">` -> survived.
  - **Realistic worst case:** If `api.quran.com`, its CDN, or a cached `IndexedDB` entry returns compromised/crafted HTML, arbitrary JavaScript runs in the user's Ibadah Quest origin and steals `iq_supabase_auth` (full Supabase account takeover + reading/modifying worship data).
- **How to reproduce:**
  1. In DevTools or test harness, run `TafsirLibrary.sanitizeRichText('<img src="x"onerror="window.__hit=1">')` and assign the output to `div.innerHTML` inside the app origin.
  2. Observe `window.__hit === 1` with zero CSP violations.
- **Expected vs Actual:**
  - **Expected:** Allowlist DOM parser (e.g. `DOMParser` walking nodes and keeping only safe prose tags `p, br, h1–h4, strong, em, ul, ol, li, blockquote, span` with zero `on*`/`style`/`href` javascript attributes, or DOMPurify) strips all executable markup.
  - **Actual:** Regex sanitization allows inline `onerror=`, nested `<script>`, and entity-encoded `javascript:` links to survive and execute.
- **Proposed fix (minimal):** Replace the regex chain in `features/tafsir-library.js:7-21` with a strict `DOMParser` allowlist serializer (only allowing `P, BR, B, STRONG, I, EM, H1–H4, UL, OL, LI, BLOCKQUOTE, SUP, SUB, SPAN` with no attributes except `dir`/`lang`), and add regression tests for all 5 bypass payloads above.
- **Confirmed by:** Running in Chromium against production `www/` CSP in Pass 5 (`audit-evidence/pass5-security-proofs.json`: `tafsirXssExecuted: ["noSpace"]`, `cspViolations: []`).
- **Status:** **Fixed & verified (Batch 3, `fix/audit-phase3`).** Replaced regex blacklist with strict `DOMParser` allowlist serializer (+ fail-closed Node allowlist fallback) & `console.warn` detection in `features/tafsir-library.js`. Re-verified all 5 payloads in Chromium on `www/` (`xssHits: []`) + `tests/tafsir-library.test.js`.

#### HIGH-06 — DOM XSS via unescaped user strings in `toast()` `innerHTML` sink (`masjid-checkins.js:94`, `auth.js:888`)
- **Severity:** High
- **Category:** 4. Security and privacy (XSS via user content)
- **File & Line:** `features/masjid-checkins.js:94`, `features/auth.js:888`, `core/dialogs.js:170`
- **What's wrong:** `toast(icon, msg)` (`core/dialogs.js:170`) injects `msg` raw into `ov.innerHTML` (`<h3><bdi>' + msg + '</bdi></h3>`). At least two callers pass unescaped dynamic/user-controlled strings:
  - `features/masjid-checkins.js:94`: `toast(iqIcon('mosque'), 'Checked in at ' + name + '!', false, 2400);`
  - `features/auth.js:888`: `window.toast(ico || '🔓', 'Welcome back' + (user === 'default' ? '!' : ', ' + user + '!'));` (username can come from an imported backup!).
- **Attacker Payload & Proof:**
  - `logMasjidCheckIn({ name: '<img src=x onerror="window.__masjidToastXss=true">', city: 'Test', region: 'south_asia', prayer: 'fajr' })` -> **`masjidToastXssExecuted: true`** (zero CSP violations under `unsafe-inline`).
  - **Realistic worst case:** A crafted JSON backup shared with a victim (or malicious profile username / copied mosque name) triggers immediate JS execution on login or check-in, exfiltrating `iq_supabase_auth` JWT from `localStorage`.
- **How to reproduce:**
  1. Open Masjid Check-Ins sheet and submit mosque name `<img src=x onerror="window.__masjidToastXss=true">` (or call `logMasjidCheckIn` directly).
  2. Observe the inline image error handler executes immediately in the toast overlay.
- **Expected vs Actual:**
  - **Expected:** `toast()` treats `msg` as plain text (`textContent` / `escapeHTML(msg)`) unless explicitly passed a trusted flag/node.
  - **Actual:** Raw HTML in `name` / `user` executes inside `#toastOverlay`.
- **Proposed fix (minimal):** Escape `name` at `features/masjid-checkins.js:94` and `user` at `features/auth.js:888` using `escapeHTML(...)`, **and** better yet switch `core/dialogs.js:170` to assign `<bdi>` via `textContent` (keeping `icon` separate) so all future `toast()` callers are safe by default.
- **Confirmed by:** Running in Chromium against production `www/` CSP in Pass 5 (`audit-evidence/pass5-security-proofs.json`: `masjidToastXssExecuted: true`).
- **Status:** **Fixed & verified (Batch 3, `fix/audit-phase3`).** Escaped `msg` unconditionally at shared sink `core/dialogs.js:170` (preserving only `<br>`, `<bdi dir="ltr">`, `</bdi>`). Re-verified Masjid `<img onerror>` toast in Chromium on `www/` (`xssHits: []`) + `tests/security-batch3.test.js`.

#### HIGH-07 — Backup restore writes arbitrary top-level JSON keys into `localStorage` & `IndexedDB` (can wipe PIN lock or inject auth tokens) with zero file-size cap
- **Severity:** High
- **Category:** 4. Security and privacy (File/backup import validation & privilege bypass)
- **File & Line:** `core/data-transfer.js:419-424`, `core/data-transfer.js:436-476`, `core/storage.js:129-140`, `core/backup.js:32-50`
- **What's wrong:**
  1. When restoring a `.json` backup, `importDataLS()` (`core/data-transfer.js:419-424`) iterates `Object.keys(data)` and writes **every top-level key** (except `_exported`, `_version`, `_appVersion`, `_checksum`) directly into `localStorage.setItem(k, ...)`. Similarly, `storage.importAll(data)` (`core/storage.js:129-140`) puts every key directly into IndexedDB without an allowlist.
  2. `validateBackup()` (`core/backup.js:32-50`) accepts `_version: "1.0"` and `"2.0"` with **no checksum at all** (and `"2.1"` uses non-cryptographic DJB2, trivially recomputed).
  3. Zero file-size limit is checked before `reader.readAsText(file)` (`core/data-transfer.js:476`), enabling multi-hundred-MB tab crash/OOM on a malicious file.
- **Attacker Payload & Proof:**
  - Crafted backup JSON `{ "iq9_active_user": "default", "iq9_user_default": { "schemaVersion": 2, "xp": 10 }, "iq_sec_default": "{\"hasPin\":false,\"salt\":\"\",\"hash\":\"\"}", "iq_supabase_auth": "<attacker_token>", "__injected_arbitrary_key__": "pwned", "_version": "2.0" }`.
  - Proved locally: `localStorage` accepted **`__injected_arbitrary_key__`** and overwrote **`iq_sec_default`** (`audit-evidence/pass5-security-proofs.json`: `localStorageKeysPresent`).
  - **Realistic worst case:** Importing a shared/modified backup silently disables the user's local PIN lock, injects an attacker's Supabase session (login CSRF / session fixation so the victim unknowingly uploads their private prayers to the attacker's account!), or sets `iq9_active_user` to an XSS payload hitting `auth.js:888` (`HIGH-06`).
- **How to reproduce:**
  1. Call `importDataLS(maliciousBackup)` (or restore a `_version: "2.0"` JSON file when IndexedDB fails/falls back).
  2. Inspect `localStorage`: arbitrary keys and overwritten `iq_sec_default` persist.
- **Expected vs Actual:**
  - **Expected:** Strict allowlist accepting only `iq9_active_user`, `iq9_user_<safe_id>`, `iqTheme`, and `iq_zakat_inputs` (never `iq_sec_*`, `iq_supabase_auth`, `iq_cloud_*`), safe filename/username regex (`^[a-zA-Z0-9_-]{1,32}$`), and a file size cap (e.g. `10 MB`).
  - **Actual:** All top-level keys are blindly copied to `localStorage`/`IndexedDB` with no size limit.
- **Proposed fix (minimal):** Enforce a `<= 10 MB` check in `core/data-transfer.js:437` before `readAsText`; filter `Object.keys(data)` through a strict allowlist in both `importDataLS()` and `storage.importAll()`, rejecting `iq_sec_*`, `iq_supabase_auth`, `iq_cloud_*`, and non-alphanumeric user IDs; validate state schema via `StateSchema.normalizeState`.
- **Confirmed by:** Running in Chromium in Pass 5 (`audit-evidence/pass5-security-proofs.json`: `localStorageKeysPresent` contains `"__injected_arbitrary_key__"` and `"iq_sec_default"`).
- **Status:** **Fixed & verified (Batch 3, `fix/audit-phase3`).** Added `10 MB` file cap, strict `isAllowedBackupKey`/`isAllowedIdbKey` allowlists, safe `iq9_active_user` regex validation, and `console.warn` detection across `core/backup.js`, `core/data-transfer.js`, and `core/storage.js`. Re-verified in Chromium on `www/` (`pinIntact: true`, `authInjected: false`, `arbitraryInjected: false`) + `tests/security-batch3.test.js`.

#### HIGH-08 — Missing CAPTCHA / bot protection on public Auth forms (`/signup`, `/recover`, `/token`)
- **Severity:** High
- **Category:** 5. Abuse and attacker risk (Bot defences & email spam / DoS)
- **File & Line:** `core/cloud-auth.js:143-235`, `features/auth.js:409-460`
- **What's wrong:** Public signup (`POST /auth/v1/signup`), password reset (`POST /auth/v1/recover`), and login (`POST /auth/v1/token?grant_type=password`) contain zero Cloudflare Turnstile / hCaptcha challenge integration and pass no `captchaToken` option. Anyone holding the public `anon` key (`core/cloud-auth.js:6`) can script automated calls directly against Supabase Auth.
- **Attacker Request & Worst Case:**
  - `POST https://qiglgufwxevdzoenbvqu.supabase.co/auth/v1/recover` with `apikey: <public_anon_key>` and `{ "email": "victim@example.com" }`.
  - **Realistic worst case:** With Supabase built-in SMTP (low project-wide hourly cap), ~2–4 requests/hour starve real users from receiving confirmation or reset emails (availability DoS). With custom SMTP (e.g., Resend/SES) and no CAPTCHA, bots send thousands of emails from your domain, triggering blacklisting, complaints, and email charges.
- **How to reproduce:** Inspect `core/cloud-auth.js:150,207,226` and grep repo for `captcha|turnstile|hcaptcha|recaptcha` (zero hits). *(Do NOT probe live endpoints.)*
- **Expected vs Actual:**
  - **Expected:** Turnstile/hCaptcha enabled on Supabase Auth + widget token passed via `options.captchaToken`, paired with strict server rate limits and alerts.
  - **Actual:** Zero bot challenge in client code; live Supabase rate-limit settings are unverified.
- **Proposed fix (minimal):**
  - **Stops:** Enable Cloudflare Turnstile (free tier) in **Supabase Dashboard -> Authentication -> Attack Protection** (infrastructure action for owner) and pass `captchaToken` in `core/cloud-auth.js` `signUp`, `signIn`, and `resetPassword`. Set conservative per-IP/per-email rate limits in Supabase Auth settings.
  - **Detects:** Enable Supabase Auth log alerts / monitor sudden spikes in `auth.audit_log_entries` (`user_signup_requested`, `user_recovery_requested`) and SMTP bounce/send volume.
  - **Residual risk:** Determined attackers using residential proxies + CAPTCHA solvers can still generate low-rate noise; keep email sending capped and monitor daily quotas.
- **Confirmed by:** Reading code only in Pass 6 (live Supabase Auth rate-limit & CAPTCHA toggles unverified).

#### HIGH-09 — Unbounded JSONB payload size & row counts in Supabase migrations (DB bloat / cost DoS)
- **Severity:** High
- **Category:** 5. Abuse and attacker risk (Cost exposure & availability DoS)
- **File & Line:** `supabase/migrations/001_user_states.sql:4-9`, `supabase/migrations/002_normalized_schema.sql:6-82`
- **What's wrong:** `public.user_states.state` (`jsonb`), `public.daily_logs` (`prayers`/`deeds`/`voluntary` `jsonb`), `public.profiles` (`text` columns), and `public.dhikr_sessions` (`id`/`phrase` `text`) define **zero `CHECK (pg_column_size(...) <= ...)` limits, zero text length checks, and zero row-count caps**. Any single authenticated account (or automated bot signup) can bypass the UI and `POST` multi-MB JSONB blobs or insert unlimited `dhikr_sessions` / `daily_logs` rows.
- **Attacker Request & Worst Case:**
  - Authenticated `POST https://qiglgufwxevdzoenbvqu.supabase.co/rest/v1/user_states?on_conflict=user_id` with `{ "user_id": "<own_uid>", "state": { "junk": "<10MB string>" } }`, repeated 50× (or inserting 100k rows into `dhikr_sessions`).
  - **Realistic worst case:** Exhausts Supabase Free `500 MB` Postgres storage (halting cloud writes for all users) or triggers Pro disk/egress overage fees.
- **How to reproduce:** Inspect `supabase/migrations/001_user_states.sql` and `002_normalized_schema.sql` (no `CHECK` constraints or triggers exist). *(Do NOT run against live Supabase.)*
- **Expected vs Actual:**
  - **Expected:** DB-enforced payload caps (`pg_column_size(state) <= 524288`, `daily_logs` JSONB `<= 16384`, `text` `length <= 200`), per-user row cap triggers on `dhikr_sessions`/`daily_logs`, and Supabase spend cap / alerts.
  - **Actual:** Completely unbounded storage growth per authenticated user.
- **Proposed fix (minimal):**
  - **Stops:** Add a new migration with `CHECK (pg_column_size(state) <= 524288)` on `user_states`, `CHECK (pg_column_size(prayers) <= 16384 ...)` on `daily_logs`, `CHECK (length(phrase) <= 200 AND length(id) <= 128)` on `dhikr_sessions`, and a `BEFORE INSERT` trigger capping rows per user (e.g., 500 `dhikr_sessions`, 400 `daily_logs`). Enable Supabase **Spend Cap** (owner dashboard action).
  - **Detects:** Set Supabase DB storage alert (>70% / >85%) and review `pg_total_relation_size` / top `user_id` row counts weekly.
  - **Residual risk:** Many bot accounts combined with max-sized 512 KB rows still add up unless combined with `HIGH-08` (CAPTCHA + email verification).
- **Confirmed by:** Reading code only in Pass 6 (`supabase/migrations/001..002.sql`; live DB constraints unverified).

#### HIGH-10 — "Delete Everything" only deletes `user_states` (orphans `auth.users` & normalized tables) and ignores cloud deletion failures (Known Issue #1 / `APP-08`)
- **Severity:** High
- **Category:** 9. Supabase & user data safety / 5. Legal & compliance (GDPR Art. 17, Play Store / App Store account deletion)
- **File & Line:** `core/cloud-sync.js:367-376`, `core/data-transfer.js:264-301`, `privacy.html:117`
- **What's wrong:**
  1. `deleteCloudState()` (`core/cloud-sync.js:367-376`) executes **only** `client.from('user_states').delete().eq('user_id', user.id)`. Rows in `public.profiles`, `public.daily_logs`, `public.dhikr_sessions`, and the user's `auth.users` identity remain intact in Supabase (`privacy.html:117` discloses this, yet the in-app button reads `"Delete Everything"` — *"Removes your synced cloud worship state and all Ibadah Quest data"*).
  2. `deleteAllUserData()` (`core/data-transfer.js:272`) runs `try { await cloudSync.deleteCloudState(); } catch (e) {}` and **ignores the returned `{ ok: false, error }` object**! If the delete request fails (offline / `401` / `500`), it still signs the user out, wipes local data, and displays `"All personal worship data cleared"` while their private data remains intact in Supabase.
- **How to reproduce:**
  1. Sign in as User B, push state (populates `user_states`, `profiles`, `daily_logs`, `dhikr_sessions`), click **Delete All Data** -> **Delete Everything**.
  2. Observe `user_states` is deleted while `profiles`, `daily_logs`, `dhikr_sessions`, and `auth.users` remain (`DELETE_ALL_DATA_ORPHANS`).
  3. Repeat while returning HTTP `500` on `DELETE /rest/v1/user_states`: app still signs out, wipes local storage, and toasts `"All personal worship data cleared"`.
- **Expected vs Actual:**
  - **Expected:** Account deletion deletes `auth.users` (triggering `ON DELETE CASCADE` on all 4 tables!) via a minimal authenticated Edge Function or `SECURITY DEFINER` RPC (verifying `auth.uid()`), checks `{ ok: true }` before wiping local state/signing out, and reports any failure honestly with retry.
  - **Actual:** Leaves orphaned personal rows and auth identity behind, and swallows HTTP failures silently.
- **Proposed fix (minimal):** Check `const delRes = await cloudSync.deleteCloudState();` in `core/data-transfer.js:272` and abort with an explicit error toast if `!delRes || !delRes.ok`. Add a tiny authenticated Edge Function (or `delete_my_account()` SQL RPC revoking from `anon` and deleting `auth.users where id = auth.uid()` so `ON DELETE CASCADE` cleans all 4 tables); also delete `iq-cdn-v1` / `iq-content-cache` on full erasure (`BLK-04`).
- **Confirmed by:** Running in Chromium against local PostgREST mock (`audit-evidence/pass2-browser-walk.json` `DELETE_ALL_DATA_ORPHANS`) + code read of `core/data-transfer.js:272`.

---

### Medium

#### MED-01 — Docs, onboarding copy, and code contradict each other on offline-first / no-account vs `ONLINE_ONLY` / mandatory Supabase login (Known Issue #2)
- **Severity:** Medium
- **Category:** 8. Launch readiness / 6. Data and network
- **File & Line:** `core/cloud-sync.js:7`, `core/offline.html:17-19`, `privacy.html:93,105`, `index.html:8,34`, `manifest.json:4`, `package.json:4` **vs** `README.md:7,37`, `docs/user-guide.md:3,341,384`, `features/onboarding.js:55,90`, `features/guided-tour.js:312-313`, `sw.js:1-186`
- **What's wrong:** Half of the project declares the app is **online-only and requires an internet connection and Supabase sign-in** (`core/cloud-sync.js:7` `ONLINE_ONLY = true`; `core/offline.html:18` *"Ibadah Quest requires an internet connection"*; `privacy.html:105` *"Ibadah Quest requires an internet connection to sign in and save your progress"*), while the other half tells users it is **offline-first with optional cloud sync and zero server requirement** (`README.md:7` *"An offline-first Islamic worship tracker"*; `features/guided-tour.js:312` *"Offline-first: all prayers, Quran, and Dhikr save privately on your device even without internet"*; `docs/user-guide.md:384` *"Nothing is sent to any server"*, which is factually false when signed into Supabase or loading Tafsir/Hadith/Audio).
- **How to reproduce:**
  1. Compare `privacy.html:105` and `core/offline.html:18` against `README.md:7,37`, `features/guided-tour.js:312`, and `docs/user-guide.md:341,384`.
- **Expected vs Actual:**
  - **Expected:** Code, in-app tour/onboarding, `offline.html`, `privacy.html`, `README.md`, and `docs/user-guide.md` consistently describe and implement one coherent storage/auth model.
  - **Actual:** Contradictory claims across user-facing screens, privacy disclosures, and documentation.
- **Proposed fix (minimal):** Once Question Q1 confirms the intended model, align `ONLINE_ONLY`, guest-mode gating, `core/offline.html`, `privacy.html`, `index.html` meta description, `README.md`, and `docs/user-guide.md` (especially removing *"Nothing is sent to any server"* in `docs/user-guide.md:384`).
- **Confirmed by:** Reading code only in Pass 1.

#### MED-02 — "Component Gallery" button in Profile > Settings blanks the screen (missing `#panel-gallery` and `renderComponentGallery`)
- **Severity:** Medium
- **Category:** 1. Bugs and logic (UI dead end / shipped dev hook)
- **File & Line:** `core/dynamic.js:735`, `core/dialogs.js:307-311`, `core/tabs.js:183,273-277,297`
- **What's wrong:** Profile > Settings renders a **"Component Gallery"** button (`core/dynamic.js:735`) calling `App.openGallery()`. `openGallery()` (`core/dialogs.js:307-311`) runs `switchCategory('profile_main')`, `activateTab('gallery')`, and `window.renderComponentGallery()`. In `core/tabs.js:183`, `findCategoryForTab('gallery')` returns `'profile_main'`, so `activateTab('gallery')` removes `.active` from all `.tab-panel` elements (`core/tabs.js:272-274`) and looks up `document.getElementById('panel-gallery')`, which **does not exist in `index.html`** (nor does `renderComponentGallery` exist in any JS file). The user is left staring at an empty blank content area under the header.
- **How to reproduce:**
  1. Navigate to **Profile** -> **Settings**.
  2. Scroll to *"Sources, Design System & Support"* and click **Component Gallery**.
  3. Observe all tab panels hide and the main viewport becomes blank.
- **Expected vs Actual:**
  - **Expected:** Either a working gallery view renders or dev-only gallery controls are omitted from production Settings.
  - **Actual:** Clicking the button blanks out the active screen.
- **Proposed fix (minimal):** Remove the `"Component Gallery"` button from `core/dynamic.js:735` (and clean up the dead `openGallery` / `gallery` references in `core/dialogs.js:307-311`, `core/actions.js:268`, `core/settings.js:119`, and `core/tabs.js:183,297`).
- **Confirmed by:** Running in Chromium in Pass 2 (`audit-evidence/pass2-med02-blank-gallery.png`, `audit-evidence/pass2-browser-walk.json`: `activePanelsAfterClick: []`, `galleryPanelExists: false`).

#### MED-03 — In-page `#/<cat>/<tab>` URL hash navigation has no `hashchange` handler and calls `goBackTab()`, navigating backwards instead of opening the route
- **Severity:** Medium
- **Category:** 1. Bugs and logic (Deep links, direct URL access & back/hash routing)
- **File & Line:** `core/tabs.js:559-576`, `core/actions.js:59-86`, `core/actions.js:151`
- **What's wrong:**
  - `_parseHashAndNavigate()` (`core/actions.js:59-74`) only runs once during cold `initApp()` (`core/actions.js:151`). Neither `core/actions.js` nor `core/tabs.js` registers a `hashchange` listener.
  - When the URL hash changes in an already-loaded SPA tab (typing `#/worship/quran` in the address bar, opening a bookmarked hash in the same tab, or clicking an `<a href="#/...">` link), the browser fires `popstate` with `e.state === null` followed by `hashchange`.
  - In `core/tabs.js:559-575`, the `popstate` handler checks `if (e && e.state && e.state.tab)` and otherwise unconditionally calls `goBackTab()`, popping `_navHistory` **backwards** to previously visited tabs (`panel-journeys` -> `panel-today`) while leaving the browser URL bar displaying the new hash (`#/worship/quran`)!
- **How to reproduce:**
  1. Sign into the app, click **Quests** (`#/quests/journeys`), then click **Practice** (`#/worship/dhikr`).
  2. Change the URL hash in the same tab to `#/worship/quran` (or `#/knowledge/tafsir`) and press Enter (without hard-reloading).
  3. Observe the visible screen jumps **backwards** to Quests (`#panel-journeys`) and on the next hash edit jumps to Today (`#panel-today`), out of sync with `location.hash`.
- **Expected vs Actual:**
  - **Expected:** Navigating to `#/<cat>/<tab>` in an open tab switches to category `<cat>` and activates tab `<tab>`.
  - **Actual:** In-page hash changes pop `_navHistory` backwards instead of parsing `location.hash`; deep links only work on a full `F5` reload.
- **Proposed fix (minimal):** Add a `hashchange` listener in `_initHashRouting()` (`core/actions.js:76`) calling `_parseHashAndNavigate()` when `!window._hashNavigating`, and in `core/tabs.js:573` check `if (location.hash && location.hash.startsWith('#/') && window._parseHashAndNavigate && window._parseHashAndNavigate()) return;` before falling back to `goBackTab()`.
- **Confirmed by:** Running in Chromium in Pass 2 (`audit-evidence/pass2-browser-walk.json`: navigating `#/worship/evening` -> `#/worship/duas` -> `#/worship/quran` moved `activePanel` backwards from `panel-dhikr` -> `panel-journeys` -> `panel-today`).

#### MED-04 — After Sign-Up with email confirmation pending, submit button changes to `"Sign In & Sync"` without re-rendering form, so clicking it re-submits `'signup'`
- **Severity:** Medium
- **Category:** 1. Bugs and logic (Broken form state transition)
- **File & Line:** `features/auth.js:409`, `features/auth.js:804-809`
- **What's wrong:** When a user submits **Create Account** and Supabase requires email confirmation (`res.needsConfirmation === true`), `submitCloudAuth('signup')` (`features/auth.js:804-809`) shows `"Account created! Please confirm your email, then sign in."`, sets `_cloudAuthMode = 'signin'`, and changes `#cloudAuthSubmitBtn.textContent` to `"Sign In & Sync"` — **without re-rendering `renderLoginGatewayView()`**. Because `form.onsubmit` was rendered inline as `window.Auth.submitCloudAuth('signup')` (`features/auth.js:409`), clicking `"Sign In & Sync"` after confirming email submits `'signup'` a second time (with `#cloudAuthName` and `#cloudAuthConfirm` still visible) instead of signing in.
- **How to reproduce:**
  1. Open `#authOverlay` -> **Create Account**.
  2. Enter Full Name `Audit User A`, Email `usera@local.invalid`, Password `ValidPass123!`, Confirm `ValidPass123!`, and submit.
  3. Inspect `#cloudAuthSubmitBtn` (`"Sign In & Sync"`) and `form.getAttribute('onsubmit')` (`"event.preventDefault(); window.Auth.submitCloudAuth('signup');"`). Clicking the button calls `signUp` again instead of `signIn`.
- **Expected vs Actual:**
  - **Expected:** Switching `_cloudAuthMode = 'signin'` re-renders the Sign-In form (preserving the pre-filled email and the green confirmation banner) so submitting calls `submitCloudAuth('signin')`.
  - **Actual:** Button label says `"Sign In & Sync"` while the form stays wired to `'signup'`.
- **Proposed fix (minimal):** In `features/auth.js:804-809`, call `window.Auth.setCloudAuthTab('signin')`, repopulate `#cloudAuthEmail.value = email`, and display the `res.message` banner in `#cloudAuthSuccess`.
- **Confirmed by:** Running in Chromium in Pass 2 (`audit-evidence/pass2-browser-walk.json` `RT-27`: `buttonLabelAfterConfirmNeeded: "Sign In & Sync"`, `formOnsubmitAttr: "event.preventDefault(); window.Auth.submitCloudAuth('signup');"`).

#### MED-05 — `resetDhikr()` passes callback as `msg` arg to `iqConfirmDialog`, printing raw JS source code and failing to reset counts `>= 5`
- **Severity:** Medium
- **Category:** 1. Bugs and logic (Broken button / unusable reset flow)
- **File & Line:** `core/dhikr.js:134-140`, `core/dialogs.js:213-229`
- **What's wrong:** `iqConfirmDialog(title, msg, confirmLabel, onConfirm, isDanger)` expects `onConfirm` as its 4th parameter (`core/dialogs.js:213`). `resetDhikr()` (`core/dhikr.js:135`) calls `window.iqConfirmDialog('Reset current tasbih count (' + cur + ')?', function() { ... });`, passing the callback as the **2nd argument (`msg`)** and omitting `confirmLabel` and `onConfirm`. When count `>= 5`, the modal renders the stringified JS function source as body text (`"function() { S.dhikrCounters[idx] = 0; _flushSave(); renderDhikrCounter(); }"`) and clicking **Confirm** does nothing.
- **How to reproduce:**
  1. Open **Practice -> Dhikr** and tap the counter 6 times (`6 / 33`).
  2. Click **RESET**.
  3. Observe raw JS function text in the modal body; click **Confirm** and observe the counter remains `6 / 33`.
- **Expected vs Actual:**
  - **Expected:** Modal shows a plain confirmation message and clicking **Reset** zeroes the counter.
  - **Actual:** Raw JS source is displayed and the counter cannot be reset once it reaches 5 (until completing a full cycle).
- **Proposed fix (minimal):** Update `core/dhikr.js:135` to `window.iqConfirmDialog('Reset Tasbih?', 'Reset current tasbih count (' + cur + ')?', 'Reset', function() { ... }, true);`.
- **Confirmed by:** Running in Chromium in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_05_DhikrResetBroken`: `countAfterConfirm: 6`).

#### MED-06 — `CloudSync.pushState()` drops edits made while a push is in flight (`busy: true`) and reports `syncState: "synced"`
- **Severity:** Medium
- **Category:** 1. Bugs and logic (Race condition / dropped cloud sync write)
- **File & Line:** `core/cloud-sync.js:299-339`, `core/sync-queue.js:108-115`
- **What's wrong:** When a save occurs while an earlier `pushState()` request is still in flight, `pushState()` returns `{ ok: false, busy: true }` immediately (`core/cloud-sync.js:299`) without flagging that newer state arrived. When the earlier request finishes, `queue.markSuccess()` (`core/cloud-sync.js:339`) clears `_retryPending` and emits `syncState: 'synced'`, leaving the later edit unsynced in memory until the user makes another edit.
- **How to reproduce:**
  1. Start a `pushState(S)` with `S.customMarker = 'EDIT_1'` (500ms simulated latency).
  2. At 100ms, mutate `S.customMarker = 'EDIT_2'` and call `pushState(S)` (returns `{ ok: false, busy: true }`).
  3. Wait for Push 1 to finish.
  4. Observe server row holds `'EDIT_1'`, local `S` holds `'EDIT_2'`, and `CloudSync.getStatus()` reports `syncState: "synced", retryPending: false`.
- **Expected vs Actual:**
  - **Expected:** A dirty flag queues one immediate follow-up push once the in-flight push finishes, keeping `syncState` `'pending'`/`'syncing'` until `'EDIT_2'` is saved.
  - **Actual:** `'EDIT_2'` is silently dropped while the UI reports `'synced'`.
- **Proposed fix (minimal):** Track `_dirtyDuringPush = true` in `core/sync-queue.js` whenever `schedulePush`/`pushState` runs while `_pushInFlight`, and trigger one follow-up `onPush(getState())` in the `finally` block instead of calling `markSuccess()`.
- **Confirmed by:** Running in Chromium in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_09_InFlightPushDropsSecondEdit`).
- **Status:** **Fixed & verified (Batch 2, `fix/audit-phase3`).** Added `_dirtyDuringPush` queue flag in `core/sync-queue.js` and automatic follow-up push in `core/cloud-sync.js` `finally` without emitting premature `'synced'`. Verified via `tests/cloud-sync.test.js` (`['EDIT_1', 'EDIT_2']`).

#### MED-07 — `"Keep me signed in on this device"` checkbox (`#cloudAuthRemember`) is ignored; `persistSession: true` is hardcoded
- **Severity:** Medium
- **Category:** 1. Bugs and logic / Privacy (Broken form control)
- **File & Line:** `features/auth.js:439`, `core/cloud-auth.js:88-99`
- **What's wrong:** Sign-In and Sign-Up display a `"Keep me signed in on this device"` checkbox (`#cloudAuthRemember`, checked by default), but zero JS code ever reads its `.checked` state. `core/cloud-auth.js:93` unconditionally initializes Supabase with `persistSession: true` and `localStorage` storage key `'iq_supabase_auth'`. Users on shared devices who uncheck the box still get a persistent refresh token saved to `localStorage`.
- **How to reproduce:**
  1. Open `#authOverlay` -> **Sign In**.
  2. Uncheck **Keep me signed in on this device** (`#cloudAuthRemember`).
  3. Sign in and inspect `localStorage`.
  4. Observe both `iq_supabase_auth` and `iq_cloud_user` are persisted in `localStorage`.
- **Expected vs Actual:**
  - **Expected:** Unchecking stores the session in `sessionStorage` (cleared when the tab/browser closes) and avoids leaving `iq_cloud_user` in `localStorage`.
  - **Actual:** Checkbox has zero effect; session always persists across browser restarts.
- **Proposed fix (minimal):** Either wire `#cloudAuthRemember.checked` to pass `sessionStorage` vs `localStorage` to Supabase client auth storage (and avoid writing `iq_cloud_user` to `localStorage` when unchecked), or remove the checkbox if persistent sessions are always required.
- **Confirmed by:** Running in Chromium in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_07_RememberMeIgnored`: `rememberChecked: false`, `localStorageHasAuthToken: true`).

#### MED-08 — `iqHandleBackGesture()` omits Quick Guide, Prayer Tap Sheet & Guided Tour, and lets invisible passive `#toastOverlay` swallow Back
- **Severity:** Medium
- **Category:** 1. Bugs and logic (Browser/mobile back button navigation)
- **File & Line:** `core/tabs.js:508-534`
- **What's wrong:**
  1. `iqHandleBackGesture()` (`core/tabs.js:510-514`) checks `mod.style.display && mod.style.display !== 'none'` on `toastOverlay` without checking `.classList.contains('iq-modal-open')`. Any passive toast (e.g. `"Checked in!"` or `"Welcome!"`) leaves `toastOverlay.style.display = 'flex'`, causing Back to silently hide the passive toast and return `true` instead of closing the open sheet or navigating back.
  2. `iqHandleBackGesture()` handles `iqPrayerSheet`, `iqChallengeSheet`, and `iqMasjidSheet`, but omits `#iqQuickGuideSheet` (`.open`), `#iqPrayerTapSheet`, and `#iqTourOverlay` (`.is-open`).
- **How to reproduce:**
  1. Trigger a passive toast and open **Quick Guide** (`openQuickGuide()`).
  2. Call `window.iqHandleBackGesture()` (or press Android/browser Back): returns `true`, closes nothing visible, `#iqQuickGuideSheet` stays `.open`.
  3. Repeat for `#iqPrayerTapSheet` and `#iqTourOverlay`: `iqHandleBackGesture()` returns `false`.
- **Expected vs Actual:**
  - **Expected:** Back closes the topmost open sheet/tour overlay and ignores passive non-modal toasts.
  - **Actual:** Passive toasts swallow Back, and Quick Guide / Prayer Tap / Guided Tour are skipped.
- **Proposed fix (minimal):** In `core/tabs.js:510`, require `mod.classList.contains('iq-modal-open')` for `toastOverlay`, and add handlers for `#iqTourOverlay.is-open`, `#iqQuickGuideSheet.open`, and `#iqPrayerTapSheet` before falling through to `goBackTab()`.
- **Confirmed by:** Running in Chromium in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_17_BackButtonMissingOverlays` and verified passive toast interception in Quick Guide check).

#### MED-09 — Zakat Calculator accepts negative liabilities (inflating Zakat due) and silently replaces `0` bullion price with stale defaults
- **Severity:** Medium
- **Category:** 1. Bugs and logic / 10. Worship accuracy (Numeric boundary validation)
- **File & Line:** `features/zakat-calc.js:88-100`
- **What's wrong:** `calcZakat()` reads inputs via `parseFloat(...) || 0` without clamping negatives (`Math.max(0, ...)`) or showing validation errors. Entering `zkCash = 10000` and `zkLiabilities = -5000` computes `netWealth = Math.max(0, 10000 - (-5000)) = 15000` and reports **Estimated Zakat: `$375.00`** instead of `$250.00`. Entering `zkGoldPrice = 0` uses `|| cur.defaultGold` (`85`), silently substituting a hardcoded estimate instead of warning the user.
- **How to reproduce:**
  1. Call `renderZakatCalc()`, enter Cash `10000`, Liabilities `-5000`, Gold Price `0`, Standard `Gold`.
  2. Click **Calculate Zakat**.
  3. Observe `Net Zakatable Wealth: $15000.00`, `Active Nisab (Gold 87.48g): $7435.80`, `Estimated Zakat (2.5%): $375.00`.
- **Expected vs Actual:**
  - **Expected:** Negative numbers are rejected or clamped to `0` with an inline validation error; a `0` gold/silver rate shows an explicit error asking for today's positive price.
  - **Actual:** Negative liabilities inflate zakatable wealth and `0` prices silently fall back to hardcoded constants.
- **Proposed fix (minimal):** Reject negative inputs and `<= 0` metal prices for the active Nisab standard with an inline error message in `#zkResult` before calculating (and clamp inputs via `Math.max(0, val)`).
- **Confirmed by:** Running in Chromium in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_22_to_33_EdgeCases.zakatZeroAndNegative`).

#### MED-10 — WCAG 2.2 AA color contrast failures in Dark/Night themes and Quick Guide header
- **Severity:** Medium
- **Category:** 3. UI states and accessibility (Color contrast)
- **File & Line:** `styles/tokens.css:425,450`, `styles/main.css:6538-6552`
- **What's wrong:**
  - In Dark & Night themes (`styles/tokens.css:425,450`), `--sc-primary` is `#127442` (a dark green suited for light surfaces, not dark backgrounds), producing **`2.89:1`–`3.02:1` (Dark)** and **`3.31:1`–`3.41:1` (Night)** on `#tbLevel` and `#tbXP` (fails `4.5:1` AA). White text over `#1b8f54` on `.iq-hero-next-lbl > span` measures **`4.11:1`** (`9` failing nodes each in Dark & Night).
  - In Quick Guide (`styles/main.css:6538-6552`), `.iq-guide-hero > div > h3` resolves to foreground `#151d1c` on `#07635d` (**`2.41:1`**, fails even large-text `3:1`).
- **How to reproduce:**
  1. Switch theme to **Dark** or **Night** on Today, or open **Quick Guide (`?`)** in Light mode, and run `axe-core` `color-contrast`.
- **Expected vs Actual:**
  - **Expected:** Normal text `>= 4.5:1`, large text/UI `>= 3.0:1` in Light, Dark, and Night themes.
  - **Actual:** `19` contrast-failing nodes across Quick Guide, Dark, and Night.
- **Proposed fix (minimal):** Lighten `--sc-primary` (or introduce `--sc-primary-text`) in Dark/Night themes (e.g. `#34d399` / `#4ade80` text tokens) and darken `.iq-hero-next-lbl` surface (`#146c3e`) for `>= 4.5:1` with `#fff`; explicitly set `color: #ffffff;` on `.iq-guide-hero h3, .iq-guide-hero p`.
- **Confirmed by:** Running `axe-core@4.10.2` in Chromium in Pass 4 (`audit-evidence/pass4-visual-a11y.json`, `pass4-360-dark-today.png`, `pass4-360-night-today.png`).

#### MED-11 — Untranslated English strings in Arabic/Bangla UI plus BiDi numeral glitches & bottom-nav truncation in Arabic RTL
- **Severity:** Medium
- **Category:** 2. Visual and layout / Localization
- **File & Line:** `features/iq-shell.js:322`, `data/i18n.js`
- **What's wrong:**
  1. In both Arabic (`ar`) and Bangla (`bn`), Today displays untranslated English strings: **`"Today's Quests"`** (`features/iq-shell.js:322`), **`"Reminders"`**, **`"MISSED"`**, and **`"5:20 AM"`** (see `pass4-360-ar-rtl-today.png`, `pass4-360-bn-today.png`).
  2. In Arabic RTL (`dir="rtl"`), un-isolated inline tokens reverse awkwardly: `0/282 XP` displays `٠/٢٨٢XP`, `0d` displays `d٠`, `0%` displays `%٠`, `5:20a`/`12:03p` mix Eastern Arabic numerals with Latin `a`/`p`, and the bottom-nav `"Profile"` label truncates to **`"الملف الش..."`**.
- **How to reproduce:**
  1. Switch language to **العربية (AR)** or **বাংলা (BN)** and open **Today** at `360px` width.
- **Expected vs Actual:**
  - **Expected:** All visible Today labels translated in `data/i18n.js`, short non-truncating nav label for Arabic (`"حسابي"` / `"الملف"`), and `<bdi dir="ltr">` wrapping numeric/unit tokens (`0/282 XP`, `0d`, `0%`, `5:20 AM`).
  - **Actual:** Mixed English/Arabic/Bangla copy, reversed unit tokens, and truncated Profile nav tab.
- **Proposed fix (minimal):** Add `"Today's Quests"`, `"Reminders"`, `"MISSED"`, and `"AM"`/`"PM"` keys to `data/i18n.js`; shorten Arabic `'Profile'` label to `'الملف'`; wrap XP/day/percent/time tokens in `<bdi dir="ltr">`.
- **Confirmed by:** Visual screenshot inspection in Pass 4 (`audit-evidence/pass4-360-ar-rtl-today.png`, `audit-evidence/pass4-360-bn-today.png`).

#### MED-12 — Brand-new users opening the app in the evening see bright red `MISSED` badges on 4 prayers before first use
- **Severity:** Medium
- **Category:** 2. Visual and layout / Onboarding UX
- **File & Line:** `core/render-prayers.js` (Today prayer card missed-state logic), `audit-evidence/pass4-360-light-today.png`
- **What's wrong:** When a brand-new user creates an account and lands on **Today** for the very first time (e.g., at 8:36 PM local time), **Fajr, Jummah, Asr, and Maghrib** are all immediately stamped with bright red **`MISSED`** pills — even though the user had not installed or opened the app earlier that day. Note: text `"MISSED"` accompanies the red colour, so colour is not the sole signal (`C03-23` passes).
- **How to reproduce:**
  1. Boot in a clean browser profile after Maghrib, complete Welcome -> Quick Setup -> Sign-In.
  2. Observe 4 red `MISSED` badges on Today (`pass4-360-light-today.png`, `pass4-360-dark-today.png`, `pass4-1440-light-today.png`).
- **Expected vs Actual:**
  - **Expected:** On a user's first day (or prayers whose time passed before `S.createdAt`), show neutral `"Past"` / `"Log if prayed"` styling rather than penalizing `MISSED` immediately on onboarding.
  - **Actual:** Brand-new users are greeted with 4 bright red `MISSED` badges.
- **Proposed fix (minimal):** Track `S.joinedDate` (or `S.onboarding.completedAt`) and suppress the red `MISSED` pill for prayer windows that ended before the user joined today (showing a neutral `"Earlier"` state instead).
- **Confirmed by:** Visual screenshot inspection in Pass 4 (`audit-evidence/pass4-360-light-today.png`, `pass4-360-dark-today.png`, `pass4-360-night-today.png`, `pass4-1440-light-today.png`).

#### MED-13 — Weak CSP (`'unsafe-inline'` in `script-src`), missing CSP on standalone pages, and GitHub Pages header limits
- **Severity:** Medium
- **Category:** 4. Security and privacy (Security headers & CSP)
- **File & Line:** `index.html:6`, `privacy.html`, `404.html`
- **What's wrong:**
  1. `index.html:6` sets `script-src 'self' 'unsafe-inline'` (required today by inline `<script>` blocks and ~100 inline `onclick="..."` handlers), which completely neutralizes CSP protection against inline XSS — confirmed by `HIGH-05` and `HIGH-06` executing with zero CSP violations.
  2. `index.html:6` allowlists unused `wss://qiglgufwxevdzoenbvqu.supabase.co` in `connect-src`.
  3. `privacy.html` and `404.html` ship zero `<meta http-equiv="Content-Security-Policy">` tag.
  4. GitHub Pages does not allow custom HTTP response headers, so `Strict-Transport-Security` (custom policy), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `frame-ancestors` / `X-Frame-Options` (clickjacking protection) cannot be enforced on `github.io` without a reverse proxy/CDN (e.g. Cloudflare Pages / Netlify).
- **How to reproduce:**
  1. Inspect `index.html:6`, `privacy.html`, `404.html`, and run `HIGH-05`/`HIGH-06` proofs (`cspViolations: []`).
- **Expected vs Actual:**
  - **Expected:** Strict CSP without `'unsafe-inline'`, CSP on every HTML page, unused WSS origin removed, and clickjacking/MIME/referrer headers set at the host/edge (or `<meta name="referrer" content="strict-origin-when-cross-origin">`).
  - **Actual:** Inline scripts/handlers are allowed globally; secondary pages omit CSP; GitHub Pages cannot set `frame-ancestors` / `nosniff`.
- **Proposed fix (minimal):** Add `<meta http-equiv="Content-Security-Policy">` and `<meta name="referrer" content="strict-origin-when-cross-origin">` to `index.html`, `privacy.html`, and `404.html`; drop unused `wss://...` from `connect-src`; longer term (or post-launch), migrate inline scripts/handlers to `addEventListener` to remove `'unsafe-inline'`, and note optional Cloudflare/Netlify hosting if `frame-ancestors`/`X-Frame-Options` headers are desired.
- **Confirmed by:** Running in Chromium in Pass 5 (`audit-evidence/pass5-security-proofs.json`: `cspViolations: []`) and static inspection of `privacy.html` / `404.html`.

#### MED-14 — Capacitor `checkForAppUpdate()` opens `remote.apkUrl` without validating `https:` scheme or allowed host
- **Severity:** Medium
- **Category:** 4. Security and privacy (Open redirect / untrusted update URL)
- **File & Line:** `features/native-bridge.js:199-221`
- **What's wrong:** `checkForAppUpdate()` fetches `https://ahnafmohsieu.github.io/Ibadah-Quest/version.json`, reads `remote.apkUrl`, and passes it directly to `window.open(url, '_system')` (falling back to `window.location.href = url`) when confirmed by the user — with zero scheme (`https:`) or hostname (`github.com`, `ahnafmohsieu.github.io`) validation. If `version.json` or DNS/Pages repo is compromised, it can send native Android/iOS users to an arbitrary phishing/malware APK host (or `javascript:` URI in the fallback).
- **How to reproduce:**
  1. Mock `version.json` returning `{ "build": 999, "version": "9.9.9", "apkUrl": "https://evil.example/fake.apk" }` and invoke `NativeBridge.checkForAppUpdate({ manual: true })`.
- **Expected vs Actual:**
  - **Expected:** Validate `new URL(url)` has `protocol === 'https:'` and `hostname === 'github.com'` (with path starting `/AhnafMohsieu/Ibadah-Quest/releases/`), otherwise fall back to `DEFAULT_APK_URL`.
  - **Actual:** Any string in `remote.apkUrl` is opened directly.
- **Proposed fix (minimal):** Add a URL allowlist check before `iqConfirmDialog` in `features/native-bridge.js:214` (only allow `https://github.com/AhnafMohsieu/Ibadah-Quest/releases/...`).
- **Confirmed by:** Reading code only in Pass 5 (`features/native-bridge.js:199-221`).

#### MED-15 — Weak 6-char password floor, no compromise kill switch, ban runbook, or spike alerts
- **Severity:** Medium
- **Category:** 5. Abuse and attacker risk (Credential attacks & compromise recovery)
- **File & Line:** `core/cloud-auth.js:147,240`, `features/auth.js:428`, `SECURITY.md`
- **What's wrong:** Client validation accepts passwords as short as **6 characters** (Supabase server password policy & leaked-password protection unverified). There is no friendly client message for HTTP `429` rate-limit responses, no emergency kill switch / maintenance banner mechanism, no documented procedure to force-logout sessions or ban an abusive user, and zero automated alerts wired to the owner's email/phone for Auth/error/DB spikes.
- **Proposed fix (minimal):**
  - **Stops:** Enforce `>= 8`–`12` char minimum in `core/cloud-auth.js:147,240` + `features/auth.js:428`; owner enables Supabase **Minimum Password Length (10+)**, **Leaked Password Protection**, and **MFA** on the Supabase owner & GitHub accounts.
  - **Detects:** Configure Supabase email/billing alerts & GitHub Actions failure notifications; add a concise incident response runbook (documented in Pass 10 `C12-10`).
  - **Residual risk:** Live Supabase Pro vs Free audit-log retention and backup PITR options depend on owner's plan (`Q4`).
- **Confirmed by:** Reading code only in Pass 6 (live Supabase Auth settings unverified).

#### MED-16 — Legal & compliance gaps: missing Terms of Service, minimum age notice, `security.txt`, and public-issue disclosure contradiction
- **Severity:** Medium
- **Category:** 5. Abuse and attacker risk (Legal & compliance exposure — *not legal advice*)
- **File & Line:** `privacy.html:117-120`, `SECURITY.md:14-16`
- **What's wrong:**
  1. No Terms of Service (`terms.html`) or acceptable-use statement exists, and `privacy.html` states no **minimum age** for cloud accounts even though the app collects **religious practice logs** (special-category data under GDPR Art. 9) plus rounded location (`Q5`).
  2. `privacy.html:120` sends users asking privacy/deletion questions to **public GitHub Issues** (risking users accidentally posting email addresses or personal worship data in public!). `SECURITY.md:16` rightly forbids public issues for security bugs, yet there is no `/.well-known/security.txt` or private email contact linked in `privacy.html`.
  3. **Known Issue #1** (`APP-08`): Self-service "Delete All Data" does not delete `auth.users`, `profiles`, `daily_logs`, or `dhikr_sessions` (disclosed in `privacy.html:117`, still high friction for GDPR Art. 17 erasure).
- **Proposed fix (minimal):**
  - **Stops:** Add a concise `terms.html` (no-warranty disclaimer on religious calculations, minimum age per `Q5`, acceptable use), add a private support/privacy contact email (avoiding public GitHub Issues for PII/erasure requests), add `/.well-known/security.txt`, and provide full account-deletion flow (Pass 7 `APP-08`).
  - **Detects:** Monitor incoming privacy/security advisories via GitHub Private Vulnerability Reporting + dedicated email inbox.
  - **Residual risk:** Consult qualified counsel if targeting EU/UK/US minors or regulated jurisdictions (this audit is technical, not legal advice).
- **Confirmed by:** Reading code only in Pass 6 (`privacy.html`, `SECURITY.md`, missing `terms.html` & `security.txt`).

---

### Low

- **`LOW-01`** — `package.json:11` (`scripts.lint`): `npm run lint` passes `--quiet` and `--ignore-pattern tests`, hiding **`1,315` ESLint warnings** (`no-undef`, `no-unused-vars`, `no-empty`, `eqeqeq`) across app files and excluding all 81 test files. *Fix:* Declare missing cross-file globals in `package.json` `eslintConfig.globals`, include `tests/` with `node` test globals, and remove `--quiet` (or enforce `--max-warnings`). *Confirmed by:* Running `npx eslint` without `--quiet` in Pass 2 (`audit-evidence/pass2-build-lint-test.log`).
- **`LOW-02`** — `core/dialogs.js:164-175`, `styles/main.css:4705-4735`: When an achievement badge toast (`isAchToast`) fires (e.g. after logging the first prayer), `toast()` sets inline `ov.style.pointerEvents = 'auto'` on the full-screen `position: fixed; inset: 0; z-index: 9999` `#toastOverlay` container instead of only on `.toast-box`, creating an invisible full-viewport click shield that swallows bottom-nav and card taps for ~2.9s per badge. *Fix:* Keep `#toastOverlay` `pointer-events: none` for all non-modal toasts and set `pointer-events: auto` only on `.toast-box--achievement`. *Confirmed by:* Running in Chromium in Pass 2 (`audit-evidence/pass2-ui-click-walk.json` `blockingToastCapture`).
- **`LOW-03`** — `core/prayers.js:68-82`: Checking `fajr` or completing all 5 prayers bumps `S.combos.fajr` / `S.combos.prayers` (`count: 1, lastDate: today, best: 1`), but immediately unchecking never rolls back `count`/`lastDate`/`best`. *Fix:* Snapshot previous combo entry or decrement `count` when unchecking on the same `lastDate` (re-evaluating `best` if it was only reached by this toggle). *Confirmed by:* Running in Chromium in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_11_ComboNeverRollsBack`).
- **`LOW-04`** — `core/state-compaction.js:38`: `compactDhikrSessions()` formats archived timestamps using UTC `new Date(ts).toISOString().slice(0, 10)` instead of `formatDateKey(new Date(ts))`, shifting dhikr session dates back 1 day in positive UTC offsets (e.g. `2026-05-10 02:30` UTC+6 becomes `'2026-05-09'`). *Fix:* Replace with `formatDateKey(new Date(ts))`. *Confirmed by:* Running in Chromium in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_13_UtcDhikrCompaction`).
- **`LOW-05`** — `core/render-hadith.js:95`, `404.html:8,89`: `render-hadith.js:95` builds `https://sunnah.com/${col.id}/${h.b}#${h.n}` which produces `https://sunnah.com/nawawi/1#1` for `nawawi` (40 Hadith Nawawi slug on sunnah.com is typically `nawawi40` — **unconfirmed** live HTTP check avoided per read-only rules); `404.html:8,89` also hardcodes `/Ibadah-Quest/assets/icons/favicon.png` and absolute prod URL `https://ahnafmohsieu.github.io/Ibadah-Quest/`, breaking local preview / alternate custom-domain hosting. *Fix:* Map collection IDs to verified `sunnah.com` slugs (and verify each link) and use relative favicon/home paths or configured base URL in `404.html`. *Confirmed by:* Reading code + runtime DOM `href` check in Pass 3 (`audit-evidence/pass3-check1-results.json` `C01_06_HadithVerifyLinks`).
- **`LOW-06`** — `features/auth.js:419-435`, `privacy.html`, `404.html`, `index.html`: `#cloudAuthError` and `#cloudAuthSuccess` lack `role="alert"` / `aria-live` and `aria-describedby` field linkage; `axe-core` also reports moderate/minor issues: `landmark-no-duplicate-banner` / `landmark-no-duplicate-main` when Welcome/Auth overlays sit alongside `<main>` in the DOM, missing `<main>` landmark on `privacy.html` & `404.html`, `heading-order` jump (`h1` -> `h3` `.iq-hq-title` on Today), `region` content outside landmarks, `page-has-heading-one`, `aria-allowed-role`, and `image-redundant-alt`. *Fix:* Add `role="alert" aria-live="polite"` on auth status boxes, wrap `privacy.html`/`404.html` body in `<main>`, fix `h1 -> h2` order on Today, and set `aria-hidden="true"` / `inert` on underlying app shell when overlays are open. *Confirmed by:* Running `axe-core@4.10.2` in Chromium in Pass 4 (`audit-evidence/pass4-visual-a11y.json`).
- **`LOW-07`** — `styles/main.css`, `styles/sections.css`: `1,435` hardcoded hex color values outside `styles/tokens.css`, `30` raw numeric `z-index` declarations up to `100000` (`main.css:4676`, `sections.css:207`), and `44` Settings controls sized `34px` tall (`>= 24px` AA, below `44px` AAA touch-target guideline). *Fix:* Consolidate colors & z-index layers into `tokens.css` variables and raise primary Settings controls toward `44px` where space allows. *Confirmed by:* CSS scan and DOM target-size measurement in Pass 4 (`audit-evidence/pass4-visual-a11y.json`).
- **`LOW-08`** — `core/cloud-auth.js:93`, `package.json:39`, `core/render-prayers.js:231`: Supabase access & refresh JWTs sit in `localStorage` (`iq_supabase_auth`, readable by any XSS payload — amplified by `HIGH-05`/`HIGH-06`); `eslint` `^8.57.1` is an EOL major version (v9/v10 current; note `@capacitor/*` minor updates `9.1.1 -> 9.2.1` available); `api.aladhan.com` fallback receives 2dp rounded coords (~1.1 km, disclosed in `privacy.html:109`). *Fix:* Prioritize fixing `HIGH-05`/`HIGH-06` and upgrading `eslint` to v9 flat config (and removing `--quiet` per `LOW-01`). *Confirmed by:* Reading code and `npm outdated` in Pass 5.
- **`LOW-09`** — `core/sync-queue.js:7,80-95`, `LICENSE`, `assets/`: `sync-queue.js` retries failed pushes forever at 30s intervals with zero max-retry cap on permanent `400`/`403`/schema errors (battery/quota waste while tab stays open); all 13 npm deps are MIT and fonts/adhan carry licenses (`OFL-LICENSES.txt`, `adhan.LICENSE.txt`), while repo `LICENSE` is *All rights reserved* — verify and credit redistribution terms for Quran/Hadith/Tafsir API content (`api.quran.com`, `verses.quran.com`, `fawazahmed0/hadith-api`). *Fix:* Cap retries on non-transient `4xx` errors (or exponential backoff up to 5 min + max attempts) and add a third-party Content & Licensing credits block. *Confirmed by:* Reading code & `package.json` dependency licenses in Pass 6.

---

- **Confirmed by:** Reading code only in Pass 6 (`privacy.html`, `SECURITY.md`, missing `terms.html` & `security.txt`).

#### MED-17 — Supabase client omits `flowType: 'pkce'`, defaulting OAuth & recovery links to implicit `#access_token=` URL fragments
- **Severity:** Medium
- **Category:** 9. Supabase & user data safety / 5. Credential attacks
- **File & Line:** `core/cloud-auth.js:91-97`
- **What's wrong:** `lib.createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'iq_supabase_auth' } })` does not set `flowType: 'pkce'`. `@supabase/supabase-js` v2 defaults browser clients to implicit flow, putting bearer access/refresh tokens directly inside the URL `#access_token=...` hash fragment on Google OAuth and password-reset redirects (visible to browser history/extensions/logs before stripping).
- **How to reproduce:** Inspect `core/cloud-auth.js:91-97` (`PKCE: []` across entire repo).
- **Expected vs Actual:** Expected `flowType: 'pkce'` (short-lived one-time code exchanged via TLS POST). Actual: implicit flow token fragment.
- **Proposed fix (minimal):** Add `flowType: 'pkce'` inside `auth: { ... }` in `core/cloud-auth.js:91-97` and verify email recovery/Google OAuth redirects on staging.
- **Confirmed by:** Reading code only in Pass 7 (`core/cloud-auth.js:91-97`).

#### MED-18 — Normalized table mirror bugs: `profiles.display_name` never sent, `dhikr_sessions.phrase` always `""`, same-ms `ts_` PK collision (`21000`), silent error swallow & non-atomic writes
- **Severity:** Medium
- **Category:** 9. Supabase & data integrity / 6. Network error handling
- **File & Line:** `core/cloud-sync.js:184-239`, `core/dhikr.js:90`, `features/auth.js:767-777`
- **What's wrong:**
  1. `#cloudAuthName` saves to `window.S.name` (`features/auth.js:775`), **never** to `profiles.display_name` (`core/cloud-sync.js:186-197` omits the column entirely).
  2. `core/dhikr.js:90` pushes `{ date, dhikrId, type, count, timestamp, ts }`, while `core/cloud-sync.js:226-227` reads `s.id` / `s.phrase` / `s.name` — so `phrase` is **always `""`**, and two completions in the same millisecond produce identical `id: 'ts_<ms>'` entries in the same `upsert` batch (causing PostgreSQL error `21000: ON CONFLICT DO UPDATE command cannot affect row a second time`).
  3. `pushState()` writes `user_states`, then `profiles`, then `daily_logs`/`dhikr_sessions` with zero SQL transaction; `_syncNormalizedTables` silently swallows errors (`catch (e) {}`).
- **How to reproduce:** Log two dhikr cycles in the same millisecond (or inspect `audit-evidence/pass2-browser-walk.json:1750-1778`).
- **Expected vs Actual:** Expected populated `display_name`/`phrase`, unique deduplicated batch IDs, and surfaced sync errors. Actual: empty `phrase`, duplicate `ts_` IDs in one batch, omitted `display_name`, swallowed failures.
- **Proposed fix (minimal):** Send `display_name: String(state.name || '')`; map `dhikr_sessions.phrase` from preset/custom lookup by `s.dhikrId`; generate stable unique `id` (e.g. `crypto.randomUUID()` or dedupe batch by `id`); log/warn normalized sync errors rather than empty `catch`.
- **Confirmed by:** Confirmed duplicate `ts_` IDs and empty `phrase` in `audit-evidence/pass2-browser-walk.json:1750-1778` + code read of `core/cloud-sync.js:184-239` & `core/dhikr.js:90`.
- **Status:** **Fixed & verified (Batch 2, `fix/audit-phase3`).** Added `profiles.display_name`, unique `id` + `phrase` in `core/dhikr.js` and catalog fallback + batch ID deduplication in `core/cloud-sync.js`, plus `console.warn` error logging. Verified via `tests/cloud-sync.test.js`.

#### MED-19 — Initial load bloat & poor Core Web Vitals (`359.9 KB` gz unminified JS, `63` render-blocking scripts, `133` requests, `53.6s` slow-3G DCL, `CLS = 0.2738`, `7,876` DOM nodes)
- **Severity:** Medium
- **Category:** 7. Performance and bloat / 6. Data and network
- **File & Line:** `index.html`, `scripts/prepare-native.js`
- **What's wrong:** Cold boot loads **`90` `<script>` tags (`63` render-blocking without `defer`/`async`)**, totaling **`1,362.4 KB` raw / `359.9 KB` gzipped unminified JS** (`1.8×` over the `200 KB` gzipped budget; top: `supabase.umd.min.js` `55.9 KB` gz, `i18n.js` `19.6 KB`, `dynamic.js` `17.6 KB`, `static.js` `16.9 KB`, `render-prayers.js` `15.2 KB`). Total CSS: `261.8 KB` raw / `41.3 KB` gz. Fonts: `576.4 KB` (`hind-siliguri-*-bn` properly `unicode-range` subsetted). Images: `6.2 MB` raw (`616/787` `<img>` tags lack `width`/`height`). Cold Playwright metrics: **`133` requests**, **`53,569 ms` (`53.6s`) to DCL on slow 3G**, **`CLS = 0.2738`** (poor, `> 0.25`), **`FCP = 214ms` / `LCP = 1410ms` local**, **`7,876` DOM nodes** (`> 5×` Lighthouse's `1,500` target).
- **How to reproduce:** Run the Pass 8 scripts (`audit-evidence/pass8-perf-readiness.json`, `audit-evidence/pass8-network-perf.json`) against `www/`.
- **Expected vs Actual:** Expected `< 200 KB` gz initial JS, minified build, `CLS <= 0.1`, `< 1,500` initial DOM nodes, fast 3G load. Actual: `359.9 KB` gz unminified JS across 63 blocking scripts, `CLS 0.2738`, `7,876` DOM nodes, `53.6s` slow-3G DCL.
- **Proposed fix (minimal):** Add `defer` to non-critical head/body scripts where order is preserved, bundle/minify JS for `www/` (e.g., single esbuild step post-approval without changing app architecture), add `width`/`height` attributes to rendered badges/icons (`CLS`), and lazily render hidden tab DOM (badges gallery alone creates thousands of nodes on boot!).
- **Confirmed by:** Running Playwright & Node bundle analyzer in Pass 8 (`audit-evidence/pass8-perf-readiness.json`, `audit-evidence/pass8-network-perf.json`).

#### MED-20 — High-latitude winter prayer times out of order (`Tromso 69.6°N`: `Asr 10:52` before `Sunrise 10:57` & `Dhuhr 11:32`)
- **Severity:** Medium
- **Category:** 10. Worship accuracy and content
- **File & Line:** `core/render-prayers.js:108`, `adhan@4.4.6`
- **What's wrong:** For `Math.abs(lat) > 48`, `computeOfflinePrayerTimes()` sets `params.polarCircleResolution = adhanLib.PolarCircleResolution.AqrabYaum`. During Tromso (`69.6492°N`) polar night (`2026-12-21`), `adhan@4.4.6` returns **`Fajr 07:38`, `Sunrise 10:57`, `Dhuhr 11:32`, `Asr 10:52`, `Maghrib 12:06`, `Isha 15:24`** — `Asr` precedes both `Sunrise` and `Dhuhr`! Switching to `AqrabBilad` or `Unresolved` instead returns `Invalid Date` for `Sunrise` and `Maghrib`.
- **How to reproduce:** Run `new adhan.PrayerTimes(new adhan.Coordinates(69.6492, 18.9553), new Date('2026-12-21T12:00:00Z'), p)` with `MuslimWorldLeague`, `SeventhOfTheNight`, and `AqrabYaum`.
- **Expected vs Actual:** Expected strictly ordered valid times (`Fajr < Sunrise < Dhuhr < Asr < Maghrib < Isha`) or an explicit polar-zone disclaimer directing users to their local mosque schedule. Actual: silently displays `Asr` before `Sunrise` and `Dhuhr`.
- **Proposed fix (minimal):** Guard `computeOfflinePrayerTimes()` for non-monotonic results (`!(fajr < sunrise && sunrise < dhuhr && dhuhr < asr && asr < maghrib && maghrib < isha)`) and show a clear polar-region warning banner advising users to follow local masjid timings (or nearest 45°/48° city per scholar guidance).
- **Confirmed by:** Running Node `adhan@4.4.6` benchmark in Pass 9 (`audit-evidence/pass9-worship-bench.json`).

#### MED-21 — Capacitor mobile gaps: debug-signed APK fallback, unsigned iOS IPA, missing Android location permissions, and no deep-link OAuth round-trip (Known Issue #3 / `APP-10`)
- **Severity:** Medium
- **Category:** 11. PWA, mobile and privacy
- **File & Line:** `.github/workflows/build-mobile.yml:56-73`, `android/app/src/main/AndroidManifest.xml:41-42`, `ios/App/App/Info.plist`, `capacitor.config.json`
- **What's wrong:**
  1. When `ANDROID_KEYSTORE_BASE64` is unset, CI builds debug-signed `app-debug.apk` (public debug keystore password, Play Protect warnings, cannot upgrade seamlessly once switched to a real release keystore) — Known Issue #3. iOS IPA is explicitly unsigned (sideload only).
  2. `AndroidManifest.xml` declares only `INTERNET` and `POST_NOTIFICATIONS` (`allowBackup="false"` is good!) — **missing `ACCESS_COARSE_LOCATION` / `ACCESS_FINE_LOCATION`**, risking silent GPS failure inside Android WebView geolocation.
  3. Zero custom URL schemes / App Links / `appUrlOpen` listener exist anywhere in repo — Google OAuth and password-reset links redirect to GitHub Pages in the external browser instead of returning to the native app.
- **How to reproduce:** Inspect `.github/workflows/build-mobile.yml:56-73`, `AndroidManifest.xml`, `Info.plist`, and grep for `appUrlOpen` (`DEEPLINK: []`).
- **Expected vs Actual:** Release-signed APK (fail CI release publish if keystore missing or mark pre-release clearly), Android location perms matching geolocation UI, and App Links/custom scheme returning OAuth/reset sessions into the app.
- **Proposed fix (minimal):** Follow `docs/ANDROID_SIGNING.md` to configure release keystore secrets (and block publishing debug APK as `latest` release); add `ACCESS_COARSE_LOCATION` (and optionally `ACCESS_FINE_LOCATION`) to `AndroidManifest.xml`; add Capacitor `App.addListener('appUrlOpen', ...)` + custom scheme/App Links when enabling native OAuth.
- **Confirmed by:** Reading code only in Pass 10 (`build-mobile.yml`, `AndroidManifest.xml`, `Info.plist`; real-device test needed per `C12-09`).

#### MED-22 — Service worker lifecycle fragility: manual `MANIFEST_REV` vs `?v=71`, `skipWaiting()` bypasses update banner, silent partial precache & `version.json?t=` cache growth (Known Issue #4 / `APP-11`)
- **Severity:** Medium
- **Category:** 11. PWA, mobile and privacy
- **File & Line:** `sw.js:9,18-21,64-68`, `index.html:639-647`
- **What's wrong:**
  1. Updating any asset requires manually updating `core/precache-manifest.js`, bumping `MANIFEST_REV = 120` (`sw.js:9`), and optionally `sw.js?v=71` (`index.html:639`) — forgetting `MANIFEST_REV` leaves returning PWA users on stale code. (`scripts/check-precache.js` catches missing files in CI, good!)
  2. `sw.js:21` calls `self.skipWaiting()` immediately inside `install`, bypassing the `reg.waiting` check that drives `showUpdateBanner()` (`index.html:643-647`), so new SWs immediately take over open tabs and can mismatch lazy-loaded JS pools.
  3. `sw.js:18-20` swallows per-URL `c.add(u)` failures silently, leaving incomplete offline installs with no warning.
  4. `version.json?t=<timestamp>` bypasses query-stripped matching and accumulates unbounded entries in `iq-cache-manifest` until next `activate`.
- **How to reproduce:** Inspect `sw.js:9-21`, `index.html:639-647`, and `audit-evidence/pass10-sw-cache-proof.json` (`coreCacheKeysAfterVersionCheck`).
- **Proposed fix (minimal):** Remove unconditional `self.skipWaiting()` from `sw.js:21` (let `SKIP_WAITING` message from `showUpdateBanner` activate it cleanly), exclude `version.json` from caching (`BLK-04` fix), and optionally auto-stamp `MANIFEST_REV` during build/CI.
- **Confirmed by:** Code read + Node SW VM proof in Pass 10 (`audit-evidence/pass10-sw-cache-proof.json`).

#### MED-23 — Opening Hadith tab fires 15 parallel jsDelivr requests on floating `@1` tag with zero SRI
- **Severity:** Medium
- **Category:** 6. Data and network / 11. Supply chain & API resilience
- **File & Line:** `core/render-hadith.js:156`, `features/hadith-library.js:5,103-114`
- **What's wrong:** Despite the header comment *"collections load only on user demand"* (`features/hadith-library.js:2`), merely opening the Hadith tab invokes `HadithLibrary.preloadRemoteCollections()`, immediately triggering `6 × 2 = 12` remote collection fetches + `3` Arabic backfills = **`15` parallel jsDelivr requests** (tens of MB on mobile data; 150,000 requests per 10k users). The URL pins a floating `@1` git tag (`fawazahmed0/hadith-api@1`) with zero SRI or schema-version lock, so any breaking upstream push hits every user immediately.
- **How to reproduce:** Inspect `core/render-hadith.js:156` and `features/hadith-library.js:5,103-114`.
- **Proposed fix (minimal):** Remove automatic `preloadRemoteCollections()` on tab open so collections fetch strictly when the user clicks one (with explicit download size / progress), and pin `CDN` to a verified immutable commit SHA or exact release tag (e.g. `@<sha>/editions/`).
- **Confirmed by:** Reading code only in Pass 10 (`core/render-hadith.js:156`, `features/hadith-library.js:5,103`).

---

### Low (continued)

- **`LOW-10`** — `core/data-transfer.js:343-392`, `supabase/migrations/001..003.sql`: `exportData()` omits `iq_content_error_reports` (`core/dialogs.js:282`) and Auth metadata; `003_grant_table_privileges.sql` grants to `authenticated`/`service_role` without explicitly running `REVOKE ALL ... FROM anon, public;`; `001..002.sql` lack `CHECK` constraints for non-negative `xp`/`level`/`current_streak`/`count`/`target` and `theme` allowlist (JSONB/row DoS tracked in `HIGH-09`). *Fix:* Include `iq_content_error_reports` in export and add `REVOKE` + `CHECK` constraints in the next migration. *Confirmed by:* Reading code in Pass 7 (`audit-evidence/pass7-supabase-audit.json`).
- **`LOW-11`** — `core/helpers.js`, `features/onboarding.js`, `assets/icons/app-icon-512.png`, `assets/stitch/icons/ibadah_quest_app_icon.png`, `core/actions.js:351`, `docs/user-guide.md:363`, `core/render-prayers.js:231`, `features/native-bridge.js:205`, `index.html:64-66`, `core/error-tap.js:76-83`: Dead `core/helpers.js` (not in `index.html`, no JS caller); dead `#onboardingOverlay`/`features/onboarding.js` (`RT-29`); exact SHA-1 duplicate `146.1 KB` icon; leftover `console.log` (`core/actions.js:351`); `docs/user-guide.md:363` falsely states *"Nothing is sent to any server"*; `fetchPrayerTimesInternal` and `checkForAppUpdate` omit `AbortController` timeouts; `window.__iq*` hooks exposed in prod. *Fix:* Delete unused duplicates/dead files (after user OK), remove `console.log`, fix doc copy, add `12s` `AbortController` timeouts. *Confirmed by:* Pass 8 scans (`audit-evidence/pass8-perf-readiness.json`).
- **`LOW-12`** — `core/prayers.js:189`, `data/pools/quran-verses.js`, `data/pools/quran-indopak.js`, `data/pools/quran-bn.js`, `core/calendar.js:34-54`, `features/auth.js:587`: (1) `core/prayers.js:189` `guard < 400` silently caps `current_streak` at **`400` days** while `best_streak` tracks `450+`; (2) `QURAN_POOL` Surah 9:1 transliteration reads `'anhattum` vs Arabic `عَاهَدْتُمْ` (**do NOT edit religious text; flag for scholar/source review**); (3) embedded `licenseNote` headers in `quran-verses.js`, `quran-indopak.js`, and `quran-bn.js` require publisher/Quran Foundation redistribution clearance before commercial store release; (4) tabular Hijri (`core/calendar.js`) drifts `0..+2` days from Umm Al-Qura in 2026 and rolls over at civil midnight rather than Maghrib (disclose clearly alongside `±2` offset); (5) `navigator.storage.persist()` never called (Safari 7-day ITP risk for local-only users); (6) all `10,000` 4-digit salted SHA-256 PINs exhausted in **`126.85 ms`** and bypassed by deleting `iq_sec_default` — relabel `"Enable PIN Protection"` (`features/auth.js:587`) as casual screen lock only. *Confirmed by:* Running Pass 9 & Pass 10 scripts (`audit-evidence/pass9-deep-worship.json`, `audit-evidence/pass10-pwa-mobile-capacity.json`).

---

## Pass 7 Reference — Supabase Data Inventory, RLS & Owner Verification SQL

### Personal Data Inventory (`C09-29`)

| Datum | Where Stored | Who Can Read | Purpose / Retention |
|---|---|---|---|
| Email, OAuth ID, password hash | Supabase `auth.users` | Supabase Auth (owner/service) | Account sign-in & password reset (`HIGH-10` deletion gap) |
| Full worship state (prayers, Qada, streaks, XP, deeds, dhikr, Quran pos, masjid logs, rounded 2dp coords, optional display name) | `public.user_states` (JSONB), `localStorage` (`iq9_user_default`), `IndexedDB` (`ibadah-quest`), **`iq-cdn-v1` (`BLK-04`!)** | Owner (`auth.uid() = user_id`), anyone with device/XSS access | Core worship sync; no retention cap defined |
| Profile summary (`avatar`, `xp`, `level`, streaks, `theme`) | `public.profiles` (`display_name` unused) | Owner (`auth.uid() = user_id`) | Write-only mirror; orphaned on delete (`HIGH-10`) |
| Last 7 days logs & 10 dhikr sessions | `public.daily_logs`, `public.dhikr_sessions` | Owner (`auth.uid() = user_id`) | Write-only mirrors; orphaned on delete (`HIGH-10`) |
| Zakat inputs (bullion, cash, liabilities) | `localStorage` (`iq_zakat_inputs`) + JSON backup | Local device/XSS only | Offline Zakat calculator persistence |
| Local PIN salt + SHA-256 hash | `localStorage` (`iq_sec_default`) | Local device/XSS only | Casual app-lock screen (`126.85 ms` crackable, `LOW-12`) |
| Supabase access + refresh JWT | `localStorage` (`iq_supabase_auth`) | Local device/XSS only | Session persistence (`MED-07`, `LOW-08`) |
| Content error reports | `localStorage` (`iq_content_error_reports`) | Local device only | Local queue; omitted from `exportData()` (`LOW-10`) |

### Repo RLS Policy Matrix (`001_user_states.sql`, `002_normalized_schema.sql`, `003_grant_table_privileges.sql`)
All 4 tables (`public.user_states`, `public.profiles`, `public.daily_logs`, `public.dhikr_sessions`): RLS **enabled**, `ON DELETE CASCADE` to `auth.users(id)`, `GRANT SELECT, INSERT, UPDATE, DELETE` to `authenticated` (no `anon` grant; explicit `REVOKE` recommended in `LOW-10`), `SELECT`/`DELETE`: `to authenticated using (auth.uid() = user_id)`, `INSERT`: `to authenticated with check (auth.uid() = user_id)`, `UPDATE`: `to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)`. Zero `USING (true)`, zero `user_metadata` checks, zero views/RPCs/Edge Functions/buckets in repo. *(Live DB state UNVERIFIED — run SQL below!)*

### Owner Read-Only SQL Queries & Dashboard Steps (Run in Supabase SQL Editor — Zero User-Row Reads)
```sql
-- 1. Confirm tables, RLS status, and unexpected views in public schema
SELECT schemaname, tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;
SELECT table_schema, table_name FROM information_schema.views WHERE table_schema = 'public';

-- 2. Confirm exact RLS policies (check zero USING (true) or missing WITH CHECK)
SELECT tablename, policyname, cmd, roles, qual, with_check
FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, cmd;

-- 3. Confirm table grants (anon should have ZERO privileges)
SELECT table_name, grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated', 'public')
ORDER BY table_name, grantee, privilege_type;

-- 4. Check unexpected SQL functions (SECURITY DEFINER), triggers, Storage buckets, Realtime tables
SELECT routine_name, security_type FROM information_schema.routines WHERE routine_schema = 'public';
SELECT id, name, public FROM storage.buckets;
SELECT schemaname, tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime';

-- 5. Check current DB footprint (no user rows read)
SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size;
SELECT relname, pg_size_pretty(pg_total_relation_size(relid)) AS size FROM pg_catalog.pg_statio_user_tables WHERE schemaname = 'public';
```
- **Dashboard Checklist (Owner Action):**
  1. Run **Advisors -> Security Advisor & Performance Advisor**; fix any Warning/Error.
  2. **Authentication -> Sign In / Providers:** Verify *"Confirm email"* = ON, Google OAuth Allowed Redirect URLs locked to `https://ahnafmohsieu.github.io/Ibadah-Quest/` (no wildcards), **Minimum password length** >= 10, **Leaked password protection (HIBP)** = ON.
  3. **Authentication -> Attack Protection:** Enable **Cloudflare Turnstile** CAPTCHA + review per-IP/per-email **Rate Limits** & **OTP Expiry** (`<= 3600s`).
  4. **Project Settings -> Authentication -> SMTP:** Configure **Custom SMTP** (Resend / Postmark / SES) before launch (built-in SMTP freezes at ~2–4 emails/hr).
  5. **Project Settings -> Billing / Spend Cap:** Confirm Free vs Pro plan (`Q4`), turn ON Spend Cap + alerts, and enable **MFA** on your Supabase & GitHub accounts.
- **Repeatable 2-User Isolation Test (`C09-13`, `C09-14` — Run on Disposable Local Supabase or Staging):**
  Create test accounts `A` and `B`, then execute `GET`/`POST`/`PATCH`/`DELETE` against `/rest/v1/user_states`, `profiles`, `daily_logs`, `dhikr_sessions` using (1) `anon` key only (expect `401`/`403`/0 rows), and (2) User A's JWT targeting `user_id=eq.<userB_id>` (expect `0` rows on `GET`/`PATCH`/`DELETE`, `403` RLS violation on `POST`).

---

## Pass 10 Reference — Capacity Estimates, Real-Device Checklist & 1-Hour Incident Plan

### Capacity Estimates (`100` / `1,000` / `10,000` Active Users — Calculated from `6.4 KB` Day-0 / `~77.5 KB` Year-1 State)

| Resource | 100 Users | 1,000 Users | 10,000 Users | Published Limit & Verdict |
|---|---|---|---|---|
| **Supabase DB (1 yr JSONB + mirrors/indexes)** | `~20 MB` (`7.6 MB` JSONB) | `~200 MB` (`75.7 MB` JSONB) | **`~1.8 GB`** (`756.6 MB` JSONB) | Free: **500 MB** (fails at 10k, tight at 1k). Pro ($25/mo): **8 GB** OK. |
| **Supabase Auth MAU** | `100` | `1,000` | `10,000` | Free: **50,000 MAU** OK. |
| **Supabase Auth Emails** | ~100–200/mo | ~1k–2k/mo | ~10k–20k/mo | Built-in SMTP **~2–4/hr fails even at 100 users** -> **Custom SMTP mandatory**. |
| **Supabase Realtime** | `0` conns | `0` conns | `0` conns | Unused in JS (`wss://` CSP dead). |
| **Supabase Egress (5 syncs/day)** | `~0.1–1.1 GB/mo` | `~0.9–11 GB/mo` | **`~9.2–110 GB/mo`** | Free: **5 GB/mo** (exceeded at 1k Yr-1 & 10k!). Pro: **250 GB/mo** OK. |
| **GitHub Pages Bandwidth** | `~45 MB`–`263 MB` | `~450 MB`–`2.6 GB` | `~4.4 GB`–`26.3 GB` | Soft limit **100 GB/mo** OK (initial `461 KB` gz; all pools `2.7 MB` gz). |
| **jsDelivr (`hadith-api@1` w/ `MED-23`)** | `1,500` reqs | `15,000` reqs | **`150,000` reqs** | Fix `MED-23` so collections only fetch on click. |

### Real-Device Hardware & Browser Checklist (`C12-09`)
- **iPhone (Safari + A2HS PWA + unsigned IPA):** Install to Home Screen, verify safe-area notch insets, 7-day ITP storage persistence warning, `NSMotionUsageDescription` Qibla compass magnetometer, local notifications (64-alert cap), VoiceOver reading order, and WebKit rendering (`C12-08` untested here).
- **Android (Chrome + APK sideload):** Test APK install & upgrade over existing APK (release keystore vs debug), WebView GPS permission prompt **without** `ACCESS_COARSE_LOCATION`/`ACCESS_FINE_LOCATION` (`MED-21`), hardware Back button through sheets/PIN lock, TalkBack, and Firefox Mobile (`C12-07` untested here).

### 1-Hour Incident Response Plan (`C12-10`)
- **How you find out:** Zero in-app telemetry (intentional). Monitor: (1) Supabase Dashboard email alerts (DB >70%, Auth spikes, quota/5xx), (2) UptimeRobot/synthetic ping on GitHub Pages URL (optional — ask before adding), (3) GitHub Private Security Advisories & private privacy inbox (`MED-16`).
- **Minutes 0–10 (Triage & Stop Bleeding):** Confirm scope (outage vs abuse vs data leak). Under active Auth/DB attack: **Supabase Dashboard -> Authentication -> Disable Sign-ups** or **Pause Project** (instant kill switch).
- **Minutes 10–30 (Contain & Rotate):** If a secret/JWT compromised: rotate Supabase JWT secret (forces global logout of all sessions), revoke compromised OAuth/SMTP keys, delete abusive `auth.users` rows. If bad web deploy shipped: `git revert` on `main` + **bump `MANIFEST_REV`** in `sw.js` to flush PWA caches.
- **Minutes 30–60 (Verify & Notify):** Run read-only SQL above to confirm no unexpected tables/policies/rows altered, verify clean recovery from latest backup (if Pro/daily backups active), record timeline, and assess legal breach-notification obligations (e.g., 72h GDPR window if special-category religious data leaked) using qualified advice.

---

## Not Checked (Final — All 43 Checklist Rows + Manual AT/Hardware)

Every `not checked` row from `AUDIT-CHECKLIST.md` (exact 1-to-1 match; never marked `pass` without evidence):

| ID | Pass | Item | Reason Not Checked |
|---|---|---|---|
| DB-05 | 7 | Database Views in exposed schemas | 0 SQL views in repo migrations (`001..003.sql`); live schema unverified — owner SQL above |
| ST-01 | 7 | Supabase Storage Buckets | 0 buckets/refs in repo; live Supabase Storage unverified — owner SQL above |
| FN-01 | 7 | Supabase SQL/RPC Functions, Triggers & Edge Functions | 0 RPC/triggers/Edge Functions in repo; live exposed routines unverified — owner SQL above |
| EP-12 | 7 | Endpoint `wss://.../realtime/v1/websocket` | Unused in JS; live Realtime replication/channel settings unverified |
| C04-07 | 5 | IDOR checks (direct PostgREST `user_id` swapping) | Live probing prohibited by ground rules; repeatable isolation script provided above |
| C04-10 | 5 | Server/DB-side input validation & live constraints | Live Supabase schema not inspected (repo migrations audited in Pass 7) |
| C04-18 | 5 | Live CORS headers (Supabase & 3rd-party APIs) | Cannot inspect live HTTP headers from repo |
| C05-07 | 6 | OAuth phishing / Allowed Redirect URLs list | Live Supabase Redirect URL allowlist unverified from repo |
| C05-09 | 6 | Live per-user quotas / Supabase Spend Cap | Live Supabase plan & Spend Cap dashboard settings unverified |
| C05-13 | 6 | Live reset/magic-link token expiry & reuse | Handled by Supabase Auth; live dashboard settings unverified |
| C05-14 | 6 | Live user enumeration (GoTrue text/status/timing) | Prohibited to probe live API |
| C05-18 | 6 | Live Google OAuth provider & PKCE server config | Live Supabase Google provider unverified (client `flowType: 'pkce'` omission logged as `MED-17`) |
| C05-19 | 6 | Owner MFA (Supabase & GitHub accounts) | External account setting not in repo |
| C05-23 | 6 | Direct API/URL IDOR across live resources | Live probing barred by ground rules |
| C05-26 | 6 | Live Supabase server-side Auth/PostgREST rate limits | External dashboard setting not in repo |
| C05-28 | 6 | Live "Confirm email" enforcement toggle | External dashboard setting not in repo |
| C05-33 | 6 | Hosting CDN/WAF/DDoS edge settings | Managed by GitHub Pages Fastly / Supabase Cloudflare |
| C05-39 | 6 | Live public Storage buckets & live table RLS | External live DB state (owner SQL above) |
| C05-41 | 6 | Live PostgREST OpenAPI / GraphQL introspection | External live Supabase endpoint |
| C05-45 | 6 | Live wildcard CORS with credentials | External live HTTP headers |
| C05-49 | 6 | Live force-logout all sessions (JWT secret rotation) | Dashboard admin action (documented in 1-hour incident plan) |
| C05-50 | 6 | Tested live backup restore procedure | Depends on Supabase Free vs Pro plan (`Q4`) |
| C05-52 | 6 | Live audit & access log retention | Depends on Supabase Free (1d) vs Pro (7d) (`Q4`) |
| C05-54 | 6 | Live alert delivery to owner phone/email | External dashboard configuration required |
| C09-01 | 7 | Live Supabase Security & Performance Advisors | Read-only repo phase; owner checklist & SQL above |
| C09-13 | 7 | Repeatable `anon` direct API isolation proof | Docker/`supabase` CLI absent locally; live probing prohibited (script steps above) |
| C09-14 | 7 | Repeatable User A vs B direct API isolation proof | Docker/`supabase` CLI absent locally; live probing prohibited (script steps above) |
| C09-15 | 7 | Live Storage bucket visibility & `storage.objects` RLS | 0 buckets in repo; live check in owner SQL above |
| C09-18 | 7 | Live Realtime channel visibility & Postgres Changes | 0 Realtime subscriptions in JS; live settings unverified |
| C09-20 | 7 | Live "Confirm email" setting | Dashboard checklist above |
| C09-23 | 7 | Live leaked-password (HIBP) protection | Dashboard checklist above |
| C09-24 | 7 | Live OTP / recovery expiry | Dashboard checklist above |
| C09-25 | 7 | Live Auth rate limits | Dashboard checklist above |
| C09-27 | 7 | Live Custom SMTP vs built-in emailer | Dashboard checklist above (custom SMTP mandatory!) |
| C09-28 | 7 | MFA on Supabase owner account | External account setting (owner action) |
| C09-36 | 7 | Repo migrations vs live schema drift | Live read-only DB access not approved (`Q4`) |
| C09-37 | 7 | Live backup/PITR coverage & restore test | Depends on Free vs Pro plan (`Q4`) |
| C07-15 | 8 | Lighthouse CLI run | `lighthouse` not installed locally; used Playwright `PerformanceObserver` (`CLS 0.2738`, `LCP 1410ms`) |
| C08-16 | 8 | Live Auth email sender domain & branding | External SMTP/Dashboard configuration |
| C10-08 | 9 | Offline `adhan` vs live `api.aladhan.com` parity | Live external API calls prohibited by ground rules |
| C10-19 | 9 | Full 6,236-ayah EN/BN scholarly translation review | Requires qualified Islamic scholar (counts `6236===6236===6236` verified) |
| C12-07 | 10 | Firefox browser testing | Playwright Firefox binary not installed (`Chromium` only) |
| C12-08 | 10 | WebKit browser testing | Playwright WebKit binary not installed (`Chromium` only) |

**Additional environment limits (non-checklist notes):**
- **OpenCode CLI delegation (`opencode/deepseek-v4.1-flash-free`, `opencode/hy4-flash-free`):** Both hit `Error: Free usage limit reached` in Pass 1 (`audit-evidence/opencode-log.md`); completed all audit passes directly with no unauthorized model fallback.
- **Type-check (`P02-04`):** `not applicable` — plain vanilla JS repo with no TypeScript/`tsconfig.json`.
- **Human Assistive Technology (NVDA / VoiceOver / TalkBack) & Physical iPhone/Android checks:** Headless CI lacks screen-reader AT and physical magnetometer/GPS/notification hardware (see `C12-09` above).

---

## Questions on Intended Behaviour

1. **Q1 — Offline-First + Local Guest Mode vs `ONLINE_ONLY` Mandatory Login (Known Issue #2 & `HIGH-01`):**
   "About this app" states *"Roles: one authenticated user role plus local guest mode"* and `README.md` / Guided Tour say the app works offline without an account, whereas `core/cloud-sync.js:7` (`ONLINE_ONLY = true`), `core/actions.js:99,448`, `features/auth.js`, and `privacy.html` force every user onto a non-dismissible Supabase Sign-In screen. **Which is intended for launch:**
   - **(A)** Offline-first with a usable **Continue as Guest (local-only)** option and optional Supabase Cloud Sync? *(Current audit assumption)*
   - **(B)** Strictly mandatory Supabase account login before anyone can use the app?
2. **Q2 — Zakat Calculator, Charity/Finance Tracker, and Hifz/Memorization (`HIGH-02`):**
   `#panel-charity` (Charity, Finance, Zakat Calculator) and `#panel-memorization` (Hifz & SRS) are still in `index.html` and listed in "About this app" and `README.md`, but `LEGACY_TAB_REMAP` in `core/tabs.js:105-108` redirects all of them to `dhikr` (and `#panel-fasting` has no tab button in Practice). **Should Zakat, Charity/Finance, Hifz, and Fasting all be exposed as reachable views in Practice/Profile?** *(Current audit assumption: Yes.)*
3. **Q3 — Broken "Component Gallery" Button (`MED-02`):**
   Profile > Settings has a "Component Gallery" button pointing to a removed `#panel-gallery` panel. **Should this button be removed in Phase 3?** *(Current audit assumption: Yes, remove dev gallery button.)*
4. **Q4 — Supabase Plan, Expected Launch Users & Read-Only Live Check Permission:**
   - Is `qiglgufwxevdzoenbvqu.supabase.co` on Supabase **Free** or **Pro**?
   - Roughly how many users do you expect at launch?
   - For Pass 7 (Check 9: Supabase), do you want me to stay strictly offline/repo-only and give you read-only SQL queries + dashboard steps, or do you approve read-only schema/policy/advisor inspection (zero user-row reads)?
5. **Q5 — Minimum User Age & Error Monitoring Preference:**
   - Will Terms/Privacy Policy set a minimum age for cloud accounts (e.g., 13+ / 16+ EEA given religious habit data), or allow children?
   - Confirm you want strictly **zero** third-party error monitoring/telemetry kept at launch.

---

## Appendix — Phase 1 System Understanding

### A.1 What the App Is
**Ibadah Quest** (`v2.2.0`, build `56`) is a multilingual (English, Bangla, Arabic RTL) Islamic worship tracker built as a zero-bundler vanilla JavaScript Progressive Web App (PWA) and Capacitor Android/iOS mobile app. The main thing a user does with it is **log their five daily prayers (on time or as Qada) alongside daily adhkar, Quran reading, quests, and good deeds to build consistent worship streaks and progress through a 999-level spiritual rank system**, backed by local `IndexedDB`/`localStorage` persistence and Supabase Auth + PostgreSQL cloud sync.

### A.2 Tech Stack & Versions

| Layer | Technology / Version | Notes / Unusual or Outdated Items |
|---|---|---|
| Language & Runtime | Vanilla ES2021+ JavaScript (classic IIFE `<script>` globals, `window.S` / `window.App`), Node.js `v24.18.0`, npm `12.2.1` | **Unusual:** No module bundler (Vite/Webpack/Rollup). `index.html` loads ~58 `<script>` tags in manual dependency order (`?v=N` cache-busting query strings) plus on-demand `<script>` injection (`core/content.js`). |
| UI & Motion | Custom HTML/CSS (`styles/tokens.css`, `styles/main.css`, `styles/sections.css`) + custom Web Animations API engine (`core/motion.js`) + Canvas 2D charts (`features/analytics/charts.js`) | Zero UI framework (no React/Vue). Heavy reliance on `innerHTML` string templates escaped via global `escapeHTML()`. |
| Routing | Single-page hash router (`#/<cat>/<tab>`) + `history.pushState` / `popstate` (`core/tabs.js`, `core/actions.js`) | 5 top-level categories (`ibadah`, `quests`, `worship`, `knowledge`, `profile_main`). |
| Client Storage | `IndexedDB` (`ibadah-quest` DB for user state; `iq-content-cache` DB for remote Hadith/Tafsir) + `localStorage` mirror + `CacheStorage` (`sw.js`) | Dual-write on every `saveState()`: writes full state blob `S` to both IndexedDB and `localStorage` (`iq9_user_<user>`). |
| Backend / DB / Auth | Supabase (`@supabase/supabase-js` `^2.120.0` in `package.json`, vendored UMD `assets/vendor/supabase.umd.min.js`), PostgreSQL with RLS (`supabase/migrations/001..003`), Supabase Auth (Email/Password + optional Google OAuth), `supabase` CLI `^3.6.0` (dev) | Project URL & publishable `anon` JWT are hardcoded in `core/cloud-auth.js:5-6`. Supabase Realtime WSS is in CSP (`index.html:6`) but **unused** in code; Storage and Edge Functions are **unused**. |
| Prayer & Hijri Math | `adhan` `^4.4.6` (vendored UMD `assets/vendor/adhan.umd.min.js`) + custom Kuwaiti/tabular Hijri calendar (`core/calendar.js`) | Offline astronomical prayer times & great-circle Qibla bearing; `api.aladhan.com` used only as fallback if `adhan` UMD fails. |
| Third-Party Content | `api.quran.com` (Ibn Kathir Tafsir v4 API), `verses.quran.com` (12 MP3 Quran reciters), `cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1` (Hadith JSON), `api.aladhan.com` (fallback timings) | Self-hosted WOFF2 fonts (`Hind Siliguri`, `Noto Sans Arabic`, `Amiri Quran`, `Fredoka`, `Source Sans 3`, `Source Code Pro`) — zero Google Fonts network calls in `index.html`. |
| Mobile & Hosting | GitHub Pages (`https://ahnafmohsieu.github.io/Ibadah-Quest/`), GitHub Actions + GitHub Releases, Capacitor `^9.1.1` (`android`, `ios`, `app`, `haptics`, `local-notifications`, `splash-screen`, `status-bar`) | Android CI falls back to debug-signed `app-debug.apk` renamed to `Ibadah-Quest-Android.apk` when `ANDROID_KEYSTORE_BASE64` secret is unset; iOS builds unsigned `.ipa`. |
| Linting & Tests | `eslint` `^8.57.1` (**Outdated major:** ESLint v8 is EOL; v9/v10 current), Node built-in test runner (`node --test` across 81 test files in `tests/`), Playwright smoke script (`scripts/smoke-browser.js`, `playwright` not in `package.json`) | **Unusual lint gap:** `package.json:11` `--ignore-pattern tests` and `--quiet` (suppresses all ESLint `warn` rules, including `no-undef`, `no-unused-vars`, `eqeqeq`!). No TypeScript / `tsconfig.json`. |

### A.3 Complete Screens, Routes & Overlays Inventory

| ID | Route / Selector | File Path(s) | Requires Auth? | Reachable from UI? | Coverage |
|---|---|---|---|---|---|
| RT-01 | `/` (`index.html` SPA shell) | `index.html`, `core/actions.js` | Shows Welcome -> Cloud Login overlay when signed out | Yes | run |
| RT-02 | `/privacy.html` | `privacy.html` | No | Yes (Profile > Settings link) | run |
| RT-03 | `/404.html` | `404.html` | No | Yes (unknown path on GitHub Pages) | run |
| RT-04 | `core/offline.html` | `core/offline.html`, `sw.js:116` | No | Offline uncached navigation fallback | run |
| RT-05 | `#/ibadah/today` (`#panel-today`) | `index.html:355`, `core/render-prayers.js`, `features/iq-shell.js` | Behind startup auth wall (`HIGH-01`) | Yes (Bottom Nav / Rail "Today") | run |
| RT-06 | `#/quests/journeys` (`#panel-journeys`) | `index.html:401`, `features/journeys.js`, `core/dynamic.js:263` | Behind startup auth wall | Yes (Bottom Nav / Rail "Quests" + Quests/Ranks tabs) | run |
| RT-07 | `#/worship/dhikr` (`#panel-dhikr`) | `index.html:409`, `core/static.js:488`, `core/dhikr.js` | Behind startup auth wall | Yes (Bottom Nav "Practice" -> "Dhikr") | run |
| RT-08 | `#/worship/morning` (`#panel-morning` Dua Hub) | `index.html:410`, `core/static.js:763` | Behind startup auth wall | Yes (Practice -> "Dua", sub-tabs Morning/Evening/Daily/Situational) | run |
| RT-09 | `#/worship/evening` (`#panel-evening`) | `index.html:411`, `core/static.js:840` | Behind startup auth wall | Hidden from nav; cold hash OK, in-page hash broken (`MED-03`) | run |
| RT-10 | `#/worship/duas` (`#panel-duas`) | `index.html:412`, `core/static.js:111` | Behind startup auth wall | Hidden from nav; cold hash OK, in-page hash broken (`MED-03`) | run |
| RT-11 | `#/worship/situational` (`#panel-situational`) | `index.html:413`, `core/static.js:874` | Behind startup auth wall | Hidden from nav; cold hash OK, in-page hash broken (`MED-03`) | run |
| RT-12 | `#/worship/quran` (`#panel-quran`) | `index.html:414`, `core/render-quran.js` | Behind startup auth wall | Yes (Practice -> "Quran": Surahs, Juz, Bookmarks, Audio) | run |
| RT-13 | `#/worship/hadith` (`#panel-hadith`) | `index.html:415`, `core/render-hadith.js`, `features/hadith-library.js` | Behind startup auth wall | Yes (Practice -> "Hadith": Collections -> Books -> Hadiths) | run |
| RT-14 | `#/worship/fasting` (`#panel-fasting`) | `index.html:416`, `core/static.js:569` | Behind startup auth wall | Partially hidden (no Practice tab button; in-page hash broken `MED-03`) | run |
| RT-15 | `#/worship/charity` (`#panel-charity`: Charity, Finance, Zakat) | `index.html:417`, `core/static.js:591`, `features/finance.js`, `features/zakat-calc.js` | Behind startup auth wall | **NO — Broken (`HIGH-02`)**: `core/tabs.js:105-107` remaps `charity`/`finance`/`zakatcalc` to `dhikr` | run |
| RT-16 | `#/worship/memorization` (`#panel-memorization`: Hifz & SRS) | `index.html:418`, `core/static.js:626` | Behind startup auth wall | **NO — Broken (`HIGH-02`)**: `core/tabs.js:108` remaps `memorization` to `dhikr` | run |
| RT-17 | `#/knowledge/tafsir` (`#panel-knowledge`: Tafsir Ibn Kathir) | `index.html:423`, `features/knowledge-library.js`, `features/tafsir-browser.js` | Behind startup auth wall | Yes (Bottom Nav "Knowledge" -> "Tafsir") | run |
| RT-18 | `#/knowledge/fiqh` (`#panel-knowledge`: 12 Fiqh topics) | `index.html:423`, `features/knowledge-library.js:116` | Behind startup auth wall | Yes (Knowledge -> "Fiqh") | run |
| RT-19 | `#/knowledge/heart` (`#panel-knowledge`: 10 Sunnah/Heart topics) | `index.html:423`, `features/knowledge-library.js:117` | Behind startup auth wall | Yes (Knowledge -> "Sunnah") | run |
| RT-20 | `#/knowledge/seerah` (`#panel-knowledge`: 11 Seerah/Akhirah topics) | `index.html:423`, `features/knowledge-library.js:118` | Behind startup auth wall | Yes (Knowledge -> "Seerah") | run |
| RT-21 | `#/profile_main/overview` (`#panel-overview`: Streak, Garden, Calendar) | `index.html:428`, `core/dynamic.js:776`, `features/garden.js` | Behind startup auth wall | Yes (Bottom Nav "Profile" -> "Overview") | run |
| RT-22 | `#/profile_main/trophies` (`#panel-trophies`: Showcase & Badges) | `index.html:434`, `core/dynamic.js:354`, `features/achievement-showcase.js` | Behind startup auth wall | Yes (Profile -> "Badges") | run |
| RT-23 | `#/profile_main/stats` (`#panel-stats`: Analytics & Insights) | `index.html:439`, `core/dynamic.js:813`, `features/analytics/*.js` | Behind startup auth wall | Yes (Profile -> "Analytics") | run |
| RT-24 | `#/profile_main/settings` (`#panel-settings`: Settings & Account Hub) | `index.html:442`, `core/dynamic.js:559,745` | Behind startup auth wall | Yes (Profile -> "Settings") | run |
| RT-25 | `#/profile_main/gallery` (Component Gallery) | `core/dialogs.js:307`, `core/dynamic.js:735` | Behind startup auth wall | **Broken Dead End (`MED-02`)**: button in Settings blanks screen (`#panel-gallery` missing) | run |
| RT-26 | `#introOverlay` (`#introMainView` + `#introSetupView`) | `index.html:142-265`, `features/intro-setup.js` | No (pre-auth welcome) | Yes (initial boot / signed-out reload / reset) | run |
| RT-27 | `#authOverlay` (`login`: Sign In / Sign Up / Forgot / Reset Password) | `index.html:268`, `features/auth.js:274-555` | No (auth gateway) | Yes ("Cloud Sync or Restore" or post-Quick-Setup) | run |
| RT-28 | `#authOverlay` (`unlock` PIN, `security` PIN setup, `avatar` picker) | `features/auth.js:557-735`, `core/dynamic.js:579,718,720` | Local PIN / Profile | Yes (startup when PIN set; Settings -> Set/Change PIN / Lock Now; Profile avatar) | run |
| RT-29 | `#onboardingOverlay` (Legacy 5-step onboarding wizard) | `index.html:564`, `features/onboarding.js` | No | **Unreachable in normal UI** (superseded by `#introSetupView` which marks `S.onboarding.complete = true`) | run |
| RT-30 | `#iqTourOverlay` (6-step Spotlight Guided Tour) | `index.html:565`, `features/guided-tour.js` | Behind startup auth wall | Yes (Quick Guide -> Start Tour; Settings -> Replay Tour) | run |
| RT-31 | `#iqQuickGuideSheet` (Quick Guide Slide-Over Sheet) | `index.html:680`, `features/guided-tour.js:264` | Behind startup auth wall | Yes (Top bar `?`, Desktop rail, Settings) | run |
| RT-32 | `#iqPrayerSheet` (Prayer Times, Qibla, Qada Backlog & Consistency Sheet) | `index.html:651`, `core/render-prayers.js:801`, `features/qada-consistency.js` | Behind startup auth wall | Yes (Today Next Prayer / Qibla chip; Settings) | run |
| RT-33 | `#iqPrayerTapSheet` & `#iqCardInfoOverlay` (Prayer Segments & Info/Qada Modals) | `core/render-prayers.js:698`, `core/info-modals.js` | Behind startup auth wall | Yes (tap any daily prayer card or `i` button) | run |
| RT-34 | `#iqChallengeSheet` (Daily Challenges & Focus Stopwatch Sheet) | `index.html:666`, `features/iq-shell.js:489` | Behind startup auth wall | Yes (Today Focus ring / "Show All") | run |
| RT-35 | `#iqMasjidSheet` (Masjid Check-ins Map/Calendar/History Sheet) | `index.html:673`, `features/masjid-checkins.js` | Behind startup auth wall | Yes (Today "Masjid Check-ins" card) | run |
| RT-36 | `#iqNotifDrawer`, `#toastOverlay`, `#recoveryOverlay` (Reminders & System Modals) | `index.html:270-271,643`, `core/dialogs.js`, `core/recovery.js` | Mixed (`#recoveryOverlay` runs pre-auth on corrupt boot) | Yes (Reminders button, dialogs, summaries, corrupt-state boot) | run |

### A.4 Main End-to-End User Flows

1. **FL-01 Onboarding & Entry:** Open `/` -> `#introOverlay` (switch EN/BN/AR RTL) -> *Begin Your Quest* -> `#introSetupView` (pick Uthmani/Indo-Pak, City preset, Calc method, or *Skip setup*) -> `startJourney()` -> currently forces `#authOverlay` (`HIGH-01`). *Branches:* empty storage first boot; already signed-in boot skips `#introOverlay`; browser Back from Setup returns to Welcome.
2. **FL-02 Cloud Authentication:** `#authOverlay` -> Email/Password Sign-Up (`>=6` chars, confirm match) -> email confirmation pending banner OR immediate session -> `CloudSync.pullState(S)` (seeds cloud if local has meaningful data, else hydrates remote state) -> `Auth.enterApp()`. *Branches:* Sign-In error/wrong password; Forgot Password (`resetPasswordForEmail`) -> email recovery link -> `PASSWORD_RECOVERY` event -> Set New Password modal; Google OAuth redirect (`signInWithOAuth`, shows friendly error if provider disabled on Supabase); offline network failure.
3. **FL-03 Daily Prayer & Qada Logging:** Today -> tap Prayer card -> `#iqPrayerTapSheet` -> toggle Fard/Sunnah/Witr/Nafl or *Mark Qada* -> awards XP (`applyXpDelta`), increments `S.tp`, updates streak (`recalc`), checks quests (`checkQ`) & achievements (`checkA`), schedules cloud push. If Qada: renders recovery card (3 Qul, 100× Istighfar, 10× Ayatul Kursi with Surah preview modal) holding back 75% XP until completed. *Branches:* unchecking prayer deducts XP via `spendXp` (clamped at 0); Friday replaces Dhuhr with Jumu'ah.
4. **FL-04 Prayer Times, Location, Qibla & Historical Qada Planner:** Open `#iqPrayerSheet` -> `adhan` computes offline prayer times & Qibla bearing -> switch city preset, method, custom Fajr/Isha angles, Hanafi/Shafi Asr, High-Lat rule, ±1m offsets, or *Use Device Location* (`navigator.geolocation` rounded to 2 decimal places ~1.1 km). Tap *Enable Live Compass* (`DeviceOrientationEvent`). Estimate or manually set Historical Qada Backlog and log `+1 Made Up` / `-1`. Toggle Grace/Rest Mode to freeze streak. *Branches:* geolocation denied; no compass hardware; polar latitude `>48°` (`AqrabYaum`); `adhan` unavailable fallback to `api.aladhan.com`.
5. **FL-05 Voluntary Prayers, Deeds, Masjid Check-ins & Daily Challenges:** Expand `#iqAllActsDetails` on Today to toggle voluntary prayers & extra deeds; open `#iqMasjidSheet` to log mosque visit on SVG world map (validates non-empty mosque name, caps list at 500, +15 daily XP); open `#iqChallengeSheet` to run Focus Stopwatch or edit daily Dhikr (33–5000) & Quran (5–180m) targets.
6. **FL-06 Quests, 40-Day Journeys, Rank Ladder & Badges:** Quests tab shows Weekly/Monthly/Yearly/Lifetime quests and switches to *Ranks* (current rank + next 5 of 999 levels). Profile > Badges filters All/Unlocked/Locked across 200+ achievements and pins up to 6 unlocked badges to Achievement Showcase (*branch:* `>6` shows max toast; `0` unlocked shows empty state).
7. **FL-07 Dhikr Counter & Dua Hub:** Practice > Dhikr taps increment active preset, vibrate (`iqHaptic`), grant up to 100 tap XP/day + 5×20 cycle XP/day, and confirm before resetting counts `>=5`. Practice > Dua switches across Morning Adhkar, Evening Adhkar, Daily Duas, and Situational Duas (10 taps/day XP cap + favorite pinning).
8. **FL-08 Quran Reader, Audio & Khatam Planner:** Practice > Quran lazy-loads `data/pools/quran-verses.js` (+ `quran-indopak.js` / `quran-bn.js` on demand), browses/filters 114 Surahs, 30 Juz, or Bookmarks (`q:<surah>:<ayah>`), adjusts font scale & Light/Sepia/Night reading tint, streams MP3 audio from `verses.quran.com` via floating audio bar, and logs Khatam pages (`604` total). *Branches:* empty bookmarks state; offline script load failure; offline audio notice.
9. **FL-09 Hadith Library & Arabic TTS:** Practice > Hadith lazy-loads bundled Bukhari/Muslim/Nawawi subsets and preloads/fetches 6 remote collections from `cdn.jsdelivr.net` into IndexedDB `iq-content-cache`, stripping HTML tags via `sanitizePlainText`. Tap speaker icon to backfill Arabic JSON and speak via browser `speechSynthesis` (*branches:* offline download failure toast; no Arabic TTS voice installed toast).
10. **FL-10 Fasting, Charity/Finance, Zakat & Hifz:** `#panel-fasting` logs daily fasts (+50 XP); `#panel-charity` (Charity, Finance amount picker, Zakat Calculator) and `#panel-memorization` (Hifz SRS queue) are implemented in code but currently broken/redirected to `dhikr` (`HIGH-02`).
11. **FL-11 Knowledge Library & Tafsir Browser:** Knowledge tab switches across Tafsir, Fiqh (12 topics), Sunnah (10 topics), and Seerah (11 topics), lazy-loading `data/pools/*.js` and searching across all pools. Tafsir Browser fetches verse commentary from `api.quran.com/api/v4/tafsirs/169/by_ayah/{s}:{a}`, sanitizes HTML via `TafsirLibrary.sanitizeRichText`, caches in IndexedDB, and shows an offline retry button on failure.
12. **FL-12 Search, Quick Guide & Guided Tour:** Global search on Today lazy-loads all pools on first query (`>=2` chars) and jumps to tabs/Surahs/sheets (*branch:* `"No results for ..."`). `?` button opens Quick Guide sheet and 6-step Spotlight Tour (`Esc` / `Skip` dismisses).
13. **FL-13 Analytics, Garden & Hijri Calendar:** Profile > Overview renders 7-stage Spiritual Garden SVG and monthly Gregorian/Hijri calendar (`±2` day crescent offset). Profile > Analytics lazy-loads `features/analytics/*.js` for 7d/30d consistency, weekly comparison, and smart insights (*branch:* `<3` days shows empty prompt).
14. **FL-14 Settings, Local PIN & Reminders:** Profile > Settings changes language (`en`/`bn`/`ar`), Bangla glossary (`namaz`/`salat`), numerals, theme (`light`/`dark`/`night`/`system`), script scale, chimes, prayer reminders (`Notification` API or Capacitor `LocalNotifications` respecting `22:30–04:30` quiet hours & 6/day cap), and 4–8 char SHA-256 salted PIN (`5` failed attempts -> `30s` lockout).
15. **FL-15 Cloud Sync & Sign-Out:** `saveState()` debounces `CloudSync.pushState(S)` (400ms) -> upserts `public.user_states` (with client-incremented `revision`) + best-effort upserts to `profiles`, `daily_logs` (last 7 days), and `dhikr_sessions` (last 10). Offline edits queue in memory (`core/sync-queue.js`) and flush on `online` / `visibilitychange`. Sign-out flushes pending pushes, revokes Supabase session, and returns to `#introOverlay` (*note:* local `iq9_user_default` data remains in `localStorage`/IndexedDB — audited in Pass 10 `C11-07`).
16. **FL-16 Export/Import, Corruption Recovery & Delete All Data:** Export JSON (v2.1 with DJB2 `_checksum`), Export CSV, Restore JSON (snapshots previous `localStorage` + IndexedDB into `iq9_preimport_1` and offers Undo modal). Corrupt boot (`isJunkState` or bad JSON) halts `finishInit`, quarantines raw data (`iq9_quarantine_*`), and presents Salvage / Import / typed-`RESET` modal. *Delete All Data* deletes `public.user_states`, signs out, and wipes `iq*` `localStorage` + IndexedDB `default` key (**Known Issue #1:** does NOT delete `auth.users` or `profiles` / `daily_logs` / `dhikr_sessions`).

### A.5 Data Model, Storage Locations & Environment Variables

#### Server Database Tables (Supabase PostgreSQL `public` schema)
1. **`public.user_states`** (`001_user_states.sql`, `002_normalized_schema.sql`): `user_id uuid PK -> auth.users(id) ON DELETE CASCADE`, `state jsonb NOT NULL DEFAULT '{}'`, `schema_version int NOT NULL DEFAULT 2`, `updated_at timestamptz NOT NULL DEFAULT now()`, `revision int NOT NULL DEFAULT 1`. Primary source of truth read and written by the client.
2. **`public.profiles`** (`002_normalized_schema.sql`): `user_id uuid PK -> auth.users(id) ON DELETE CASCADE`, `display_name`, `avatar`, `xp`, `level`, `current_streak`, `best_streak`, `perfect_days`, `total_prayers`, `theme`, `updated_at`. Write-only mirror from client (`_syncNormalizedTables`); never read back by client and never deleted by `deleteCloudState()`.
3. **`public.daily_logs`** (`002_normalized_schema.sql`): `(user_id, log_date) PK`, `prayers jsonb`, `deeds jsonb`, `voluntary jsonb`, `updated_at`. Write-only mirror of the 7 most recent log dates; index `idx_daily_logs_user_date`.
4. **`public.dhikr_sessions`** (`002_normalized_schema.sql`): `(user_id, id) PK`, `phrase text`, `count int`, `target int`, `completed_at timestamptz`. Write-only mirror of the 10 most recent dhikr sessions; index `idx_dhikr_sessions_user_time`.
- **Views / Storage Buckets / SQL Functions / Triggers / Edge Functions / Webhooks / Cron Jobs:** **None (`0`)** in repository.

#### Client-Side State (`IndexedDB`, `localStorage`, `sessionStorage`, `CacheStorage`, Cookies)
- **`IndexedDB`:**
  - `ibadah-quest` (v1, object store `state`): stores normalized user state object under key `default` (or custom profile username) and quarantine snapshots (`iq9_quarantine_*`).
  - `iq-content-cache` (v1, object store `editions`): caches normalized jsDelivr Hadith collections (`col-<id>`) and Quran.com Tafsir entries (`taf-ibnkathir-<surah>:<ayah>`).
- **`localStorage` keys:**
  - `iq9_active_user` (active local profile ID, defaults to `'default'`)
  - `iq9_user_<user>` (full JSON mirror of `window.S`)
  - `iq9_prayer_times_<lat>_<lng>_<method>_<asr>_<highLat>_<fajr>_<isha>` (cached daily prayer times)
  - `iq9_preimport_1`, `iq9_preimport_2` (pre-restore backup snapshots including IDB dump)
  - `iq9_quarantine_<user>_<timestamp>` (up to 3 corrupted state backups)
  - `iq_supabase_auth` (Supabase Auth access JWT + refresh token + user object)
  - `iq_cloud_user` (`{ id, email }` cached cloud user)
  - `iq_cloud_last_sync_<uid>` (ISO timestamp of last cloud sync)
  - `iq_sec_<user>` (`{ hasPin, salt, hash, failedAttempts, lockoutUntil }`)
  - `iqTheme`, `iq_lang`, `iq_numerals`, `iq_bn_term_mode`, `iq_quran_prefs`, `iq_zakat_inputs`, `iq_intro_seen`, `iq_tour_done`, `iq_ios_install_dismissed`, `iq_content_error_reports`
- **`sessionStorage` keys:** `iq_session_authenticated`, `iq_unlocked_<user>`, `iq_local_sw_cleared`
- **`CacheStorage` (`sw.js`):** `iq-cache-manifest` (269 precached app assets, `MANIFEST_REV = 120`) and `iq-cdn-v1` (cross-origin CDN responses)
- **Cookies:** **None** set by application code (`0` `document.cookie` usages).

#### Environment Variables & CI Secrets (Names Only)
- **Client web/PWA runtime:** **None** (no `.env` or `.env.example` exists; `DEFAULT_SUPABASE_URL` and `DEFAULT_SUPABASE_ANON_KEY` are hardcoded constants in `core/cloud-auth.js:5-6`).
- **Android Gradle & GitHub Actions (`.github/workflows/build-mobile.yml`, `android/app/build.gradle`):**
  - `ANDROID_KEYSTORE_BASE64` (GitHub secret)
  - `ANDROID_KEYSTORE_PATH` (workflow temp env var read by Gradle)
  - `ANDROID_KEYSTORE_PASSWORD` (GitHub secret / Gradle env var)
  - `ANDROID_KEYSTORE_ALIAS` / `ANDROID_KEY_ALIAS` (GitHub secret / Gradle env var)
  - `ANDROID_KEY_PASSWORD` (GitHub secret / Gradle env var)
  - `GH_TOKEN` (`${{ github.token }}` used by `gh release upload/create`)

### A.6 Attack Surface Summary

#### Complete External & API Endpoint Inventory (`EP-01`..`EP-17`)

| ID | Method & Endpoint | File & Line | Auth / Principal | Risk / Surface Notes | Pass 1 Coverage |
|---|---|---|---|---|---|
| EP-01 | `POST https://qiglgufwxevdzoenbvqu.supabase.co/auth/v1/signup` | `core/cloud-auth.js:150-154` | Public (`anon` JWT) | Sends confirmation email; fake-signup / email-quota exhaustion surface | read only |
| EP-02 | `POST https://qiglgufwxevdzoenbvqu.supabase.co/auth/v1/token?grant_type=password` | `core/cloud-auth.js:207` | Public (`anon` JWT) | Password login; brute-force / credential-stuffing / enumeration surface | read only |
| EP-03 | `POST https://qiglgufwxevdzoenbvqu.supabase.co/auth/v1/token?grant_type=refresh_token` | `core/cloud-auth.js:94,129` | Refresh token (`localStorage`) | Auto-refreshes JWT stored in `localStorage` (`iq_supabase_auth`) | read only |
| EP-04 | `GET https://qiglgufwxevdzoenbvqu.supabase.co/auth/v1/authorize?provider=google` | `core/cloud-auth.js:181-184` | Public | OAuth redirect flow (`redirectTo` derived from `location.origin + location.pathname`) | read only |
| EP-05 | `POST https://qiglgufwxevdzoenbvqu.supabase.co/auth/v1/recover` | `core/cloud-auth.js:226-228` | Public (`anon` JWT) | Sends password-reset email (`redirectTo: defaultRedirectUrl`); email-bombing surface | read only |
| EP-06 | `PUT https://qiglgufwxevdzoenbvqu.supabase.co/auth/v1/user` | `core/cloud-auth.js:247` | Bearer user JWT | Updates user password (`>=6` chars client check) | read only |
| EP-07 | `POST https://qiglgufwxevdzoenbvqu.supabase.co/auth/v1/logout` | `core/cloud-auth.js:259` | Bearer user JWT | Revokes session on sign-out | read only |
| EP-08 | `GET/POST/DELETE https://qiglgufwxevdzoenbvqu.supabase.co/rest/v1/user_states` | `core/cloud-sync.js:256,327,367,406` | Bearer JWT + RLS | Primary full-state JSONB pull, upsert (`onConflict: user_id`), delete, healthCheck | read only |
| EP-09 | `POST https://qiglgufwxevdzoenbvqu.supabase.co/rest/v1/profiles` | `core/cloud-sync.js:186-197` | Bearer JWT + RLS | Write-only normalized profile mirror upsert; not deleted by `deleteCloudState()` | read only |
| EP-10 | `POST https://qiglgufwxevdzoenbvqu.supabase.co/rest/v1/daily_logs` | `core/cloud-sync.js:218` | Bearer JWT + RLS | Write-only 7-day worship log mirror upsert; not deleted by `deleteCloudState()` | read only |
| EP-11 | `POST https://qiglgufwxevdzoenbvqu.supabase.co/rest/v1/dhikr_sessions` | `core/cloud-sync.js:233` | Bearer JWT + RLS | Write-only 10-session dhikr mirror upsert; not deleted by `deleteCloudState()` | read only |
| EP-12 | `wss://qiglgufwxevdzoenbvqu.supabase.co/realtime/v1/websocket` | `index.html:6` | CSP `connect-src` only | Allowed in CSP header but **unused** anywhere in client code | read only |
| EP-13 | `GET https://api.aladhan.com/v1/timings/{DD-MM-YYYY}` | `core/render-prayers.js:231` | Public (no key) | Fallback prayer timings; sends user `latitude`/`longitude` (rounded 2dp) if `adhan` fails | read only |
| EP-14 | `GET https://api.quran.com/api/v4/tafsirs/169/by_ayah/{s}:{a}` | `features/tafsir-library.js:2,64` | Public (no key) | Returns HTML injected into `.tafsir-prose` after regex `sanitizeRichText` (Pass 5 XSS target) | read only |
| EP-15 | `GET https://verses.quran.com/{reciterPath}/{SSSAAA}.mp3` | `core/render-quran.js:43-56` | Public (no key) | Streams Quran recitation MP3 into `HTMLAudioElement` | read only |
| EP-16 | `GET https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/{ed}.min.json` | `features/hadith-library.js:5,187,232` | Public (no key) | Floating `@1` git tag on jsDelivr; cached in `IndexedDB` after tag stripping | read only |
| EP-17 | `GET https://ahnafmohsieu.github.io/Ibadah-Quest/version.json` | `features/native-bridge.js:199-217` | Public (GitHub Pages) | Capacitor native OTA check; opens `apkUrl` in system browser when remote `versionCode` is higher | read only |

- **Admin routes / privileged roles:** **None (`0`)** in repo. Only `anon` and `authenticated` Postgres roles are used (`003_grant_table_privileges.sql` also grants `all` to server-only `service_role`).
- **Unauthenticated endpoints called by or exposed to strangers:**
  - Supabase Auth public endpoints on `https://qiglgufwxevdzoenbvqu.supabase.co/auth/v1/*` using the public `anon` key (`core/cloud-auth.js`):
    - `/signup` (`EP-01` — **sends confirmation email**)
    - `/recover` (`EP-05` — **sends password reset email**)
    - `/token?grant_type=password` (`EP-02` — credential stuffing / brute-force target)
    - `/authorize?provider=google` (`EP-04` — OAuth `redirectTo` surface)
  - Supabase PostgREST `/rest/v1/*` (`EP-08`..`EP-11`) — reachable by anyone holding the public `anon` key in `core/cloud-auth.js:6`; isolation depends entirely on Postgres grants + RLS (`auth.uid() = user_id`), plus OpenAPI schema exposure on `/rest/v1/`.
  - Third-party read-only endpoints (`EP-13`..`EP-16`): `api.aladhan.com` (receives user coordinates if offline `adhan` fails), `api.quran.com` (returns HTML rendered into `.tafsir-prose` after regex sanitization in `features/tafsir-library.js:7-20` — **high-value XSS review target for Pass 5!**), `verses.quran.com` (MP3 streaming), `cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1` (floating `@1` tag JSON rendered after tag stripping).
  - Self-hosted update manifest (`EP-17`): `https://ahnafmohsieu.github.io/Ibadah-Quest/version.json` (`features/native-bridge.js:199-217`) — controls `apkUrl` opened via `window.open(url, '_system')` in Capacitor native builds.
- **Email / SMS / Push Notification senders:**
  - **Email:** Supabase Auth transactional emails on sign-up and password reset (`core/cloud-auth.js:151,227`). Zero custom email/contact forms.
  - **SMS / Payments / AI:** **None (`0`)**.
  - **Notifications:** Strictly local browser `Notification` / Service Worker `showNotification` / Capacitor `LocalNotifications` (`features/notifications.js`, `features/native-bridge.js`) — zero remote Web Push / FCM server (`google-services.json` absent).
- **File uploads / untrusted file parsing:**
  - Zero server/Storage uploads.
  - **Local JSON file import** (`core/data-transfer.js:465-520`, `core/backup.js:34-53`): `FileReader.readAsText` parses user-selected `.json` backup and writes keys into `IndexedDB` and `localStorage` (`importDataLS` writes **all arbitrary top-level JSON keys** except `_exported`/`_version`/`_appVersion`/`_checksum` directly into `localStorage`! High-interest review lead for Pass 5 `C04-30`).
- **Endpoints returning user data:**
  - `GET /rest/v1/user_states?select=state,schema_version,updated_at&user_id=eq.<uid>` (`core/cloud-sync.js:255-259`)
  - Direct PostgREST `SELECT` against `public.profiles`, `public.daily_logs`, and `public.dhikr_sessions` by any authenticated user for their own `user_id` (`002_normalized_schema.sql`, `003_grant_table_privileges.sql`).

### A.7 Repository Map & Exact Commands

#### Top-Level Folders & Entry Points
- `index.html`, `privacy.html`, `404.html`, `manifest.json`, `sw.js`, `version.json`, `robots.txt`, `sitemap.xml` — Web/PWA entry points & metadata
- `core/` (35 files) — State store, IndexedDB adapter, Supabase auth & sync queue, offline `adhan` prayer/Qibla renderer, Quran/Hadith/static/dynamic renderers, hash router, backup/recovery, precache manifest
- `features/` (38 files incl. `analytics/` & `widgets/`) — Sunlit Courtyard feed & sheets, Auth/PIN overlay, Knowledge Library, Tafsir/Hadith loaders, Zakat, Finance, Journeys, Garden, Masjid check-ins, Qada planner, Guided Tour, Search, Notifications, Capacitor bridge
- `data/` (68 files incl. `pools/`) — Localization (`i18n.js`), icons, prayer/quest/level/achievement definitions, Quran Uthmani/Indo-Pak/Bangla pools, Hadith & 40+ Islamic knowledge pools
- `styles/` (3 files) — Design tokens (`tokens.css`), main stylesheet (`main.css`), section layouts (`sections.css`)
- `supabase/migrations/` (3 SQL files) — `001_user_states.sql`, `002_normalized_schema.sql`, `003_grant_table_privileges.sql`
- `scripts/` (4 Node scripts) — `check-syntax.js`, `check-precache.js`, `prepare-native.js`, `smoke-browser.js`
- `tests/` (81 test files + `helpers/`) — Node `node:test` unit & integration suite
- `android/`, `ios/`, `capacitor.config.json` — Native Capacitor wrapper projects
- `.github/workflows/` — `ci.yml` (syntax, precache, native bundle, ESLint, grep security check, `node --test`) and `build-mobile.yml` (Android APK + iOS unsigned IPA + GitHub Release publish)
- `assets/` — Self-hosted WOFF2 fonts, SVG badges/icons, PNG emoji icons, JPEG hero art, vendored `adhan.umd.min.js` & `supabase.umd.min.js`
- `docs/` — `ANDROID_SIGNING.md`, `CHANGELOG.md`, `user-guide.md`, archived specs/plans & screenshots

#### Exact Project Commands (from `package.json` & `.github/workflows/ci.yml`)
- **Install dependencies:** `npm ci` (or `npm ci --ignore-scripts` as in `ci.yml:38`)
- **Build / SPA & native bundle check:** `npm run build:spa-check` (`node scripts/check-syntax.js && node scripts/check-precache.js && node --test`) and `npm run prepare:native` (`node scripts/prepare-native.js` -> outputs static bundle to `www/`)
- **Lint:** `npm run lint` (`eslint "**/*.js" --ignore-pattern node_modules ... --quiet`)
- **Type check:** *No TypeScript / `typecheck` script exists in `package.json`* (syntax verification uses `npm run check-syntax`)
- **Unit / integration tests:** `npm test` (`node --test`)
- **Browser smoke test:** `npm run test:browser` (`node scripts/smoke-browser.js`)
- **Run app locally:** Static HTTP server serving repo root (or `www/` after `npm run prepare:native`), e.g., `npx serve .` or Node's `http.createServer` as used in `scripts/smoke-browser.js:23-44` *(note: `index.html:599` disables Service Worker registration on `localhost` / `127.0.0.1` so edits show immediately)*.

### A.8 Pass 2 Build, Lint, Type-Check, Test & Clean-Profile Run Log

| Step | Command | Result | Errors / Warnings | Evidence File |
|---|---|---|---|---|
| Pre-run safety | Inspect `.env*`, `tests/`, `scripts/`, `core/cloud-auth.js` | **PASS** (tests 100% offline; browser outbound calls stubbed in Playwright) | `0` live writes | `audit-evidence/pass2-browser-walk.json` |
| Syntax check | `npm run check-syntax` | **PASS** (`exit 0`) | `0` errors across `253` JS files | `audit-evidence/pass2-build-lint-test.log` |
| Precache check | `npm run check-precache` | **PASS** (`exit 0`) | `0` errors across `266` precache entries (`90` HTML scripts covered) | `audit-evidence/pass2-build-lint-test.log` |
| Production bundle | `npm run prepare:native` | **PASS** (`exit 0`, built `www/`) | `0` errors, `0` tracked files modified (`.gitignore:7`) | `audit-evidence/pass2-build-lint-test.log` |
| Project linter | `npm run lint` (plus un-quiet audit) | **PASS with `--quiet` (`exit 0`) / FAIL warning audit (`LOW-01`)** | `0` errors, **`1,315` hidden warnings** (`210` `--fix`-able) | `audit-evidence/pass2-build-lint-test.log` |
| Type check | *(none in `package.json`)* | **NOT APPLICABLE** (no TypeScript / `type-check` script) | N/A | `package.json:6-15` |
| Unit/integration tests | `npm test` (`node --test`) | **PASS** (`exit 0`) | `609` passed, `0` failed, `0` skipped (`21.22s`) | `audit-evidence/pass2-tests.log` |
| Clean-profile browser walk | Playwright Chromium against production `www/` (`RT-01`..`RT-36`, `FL-01`..`FL-16`) | **RUN COMPLETE** (`36/36` routes, `16/16` flows) | `0` uncaught `pageerror`s, `0` console warnings; confirmed `BLK-01`, `HIGH-01`, `HIGH-02`, `MED-02`, `MED-03`, `MED-04`, `LOW-02` | `audit-evidence/pass2-browser-walk.json`, `audit-evidence/pass2-ui-click-walk.json`, `audit-evidence/pass2-*.png` |
