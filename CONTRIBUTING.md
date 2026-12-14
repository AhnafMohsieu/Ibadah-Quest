# Contributing to Ibadah Quest

Thank you for helping improve **Ibadah Quest**! Follow the conventions below to keep the offline-first PWA, native Capacitor build, and test suite clean.

## Local Setup

1. Clone the repository and install dev dependencies:
   ```bash
   npm install
   ```
2. Serve the app locally (required for Service Worker & ES/asset fetches):
   ```bash
   python -m http.server 8000
   ```

## Verification Gates

Run every check before committing or opening a pull request:

```bash
npm run prepare:native
npm run check-syntax
npm run check-precache
npm test
npm run lint
```

## Project Conventions

- **No bundler:** Scripts load via `<script>` tags in `index.html` using IIFEs with explicit `window.*` / `window.App` exports.
- **Offline precache:** If you add or rename runtime files, update `core/precache-manifest.js`, bump `MANIFEST_REV` in `sw.js`, and verify with `npm run check-precache`.
- **XSS safety:** Always escape user/external strings with `escapeHTML()` before inserting into `innerHTML`.
- **Tests:** Add or update unit tests in `tests/` alongside any feature, routing, schema, or UI contract changes.
