# Security Policy

## Supported Versions

Security fixes are applied to the latest release on `main` (currently `v2.2.x`).

| Version | Supported |
| --- | --- |
| `2.2.x` (latest) | Yes |
| `< 2.2.0` | No |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Instead, submit a private report via [GitHub Private Vulnerability Reporting](https://github.com/AhnafMohsieu/Ibadah-Quest/security/advisories/new).

Include as much of the following as possible:

- Affected component (Web/PWA client, Android/iOS wrapper, Supabase RLS policy, or offline storage)
- Steps to reproduce or proof of concept
- Potential impact

Reports are acknowledged within 7 days. Once confirmed, a fix will be prepared and released before public disclosure.

## Owner Operations & Incident Runbook

### 1. Bot Protection (Cloudflare Turnstile — `HIGH-08`)
1. Create a free Cloudflare Turnstile sitekey restricted to your live domain (e.g. `ahnafmohsieu.github.io` and localhost for staging).
2. In **Supabase Dashboard -> Authentication -> Attack Protection**, enable **CAPTCHA protection** (Turnstile) and paste your secret key.
3. Add the Cloudflare Turnstile script tag and set `window.IQ_TURNSTILE_SITE_KEY = '<your_site_key>'` in `index.html`, and add `https://challenges.cloudflare.com` to `script-src` and `frame-src` in the CSP meta tag. Client code in `core/cloud-auth.js` and `features/auth.js` already forwards `options.captchaToken` and resets the widget on failure.

### 2. Auth Hardening & Alerts (`MED-15`)
1. In **Supabase Dashboard -> Authentication -> Providers -> Email**, set **Minimum Password Length** to `10+` characters (client enforces `8+`) and enable **Leaked Password Protection**.
2. Enable **MFA** on both the Supabase owner account and GitHub account.
3. Configure **Custom SMTP** before public launch (built-in SMTP is rate-limited to a few emails/hour project-wide), enable **Supabase Spend Cap**, and set email alerts for DB storage (`>70%` / `>85%`), Auth `429` spikes, and SMTP bounces.

### 3. Banning an Abusive User / Revoking Sessions
- In **Supabase Dashboard -> Authentication -> Users**, select the account and choose **Ban user** (or delete).
- To force-revoke active sessions via SQL Editor (read/verify first):
  `DELETE FROM auth.sessions WHERE user_id = '<target_uuid>';`
  `DELETE FROM auth.refresh_tokens WHERE user_id = '<target_uuid>';`

### 4. Emergency Rollback
1. **Web / PWA:** Revert the bad commit on `main` (`git revert <sha>`) and bump `MANIFEST_REV` in `sw.js` plus `sw.js?v=<n>` in `index.html` so clients drop the faulty cache.
2. **Database:** Run the `ROLLBACK` SQL block at the top of the relevant migration (e.g. `supabase/migrations/004_hardening_and_delete_account.sql`) or restore from the pre-migration backup snapshot.
3. **Kill switch:** Temporarily disable sign-ups in **Supabase Dashboard -> Authentication -> Sign In / Providers** (`Allow new users to sign up` = off) while keeping existing local/guest access intact.