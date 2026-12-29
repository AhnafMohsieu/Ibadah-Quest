# Contributing to Ibadah Quest

Thanks for helping improve **Ibadah Quest**. Follow the notes below to keep the web app, native mobile builds, and test suite in good shape.

## Local Setup

1. Clone the repository and install development dependencies:
   ```bash
   npm install
   ```
2. Start a local static server so the service worker and scripts load properly:
   ```bash
   python -m http.server 8000
   ```

## Checks Before Committing

Run all of these commands before committing or opening a pull request:

```bash
npm run prepare:native
npm run check-syntax
npm run check-precache
npm test
npm run lint
```

## Conventions

- **No bundler:** Scripts load via `<script>` tags in `index.html` using IIFEs that export functions on `window` and `window.App`.
- **Precache manifest:** Whenever you add or rename runtime files, update `core/precache-manifest.js`, bump `MANIFEST_REV` in `sw.js`, and verify with `npm run check-precache`.
- **HTML escaping:** Escape dynamic or external text with `escapeHTML()` before inserting it into `innerHTML`.
- **Tests:** Add or update tests in `tests/` whenever you change behavior, routing, schemas, or UI contracts.
