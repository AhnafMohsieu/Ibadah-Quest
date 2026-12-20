# Plan: Split core/dynamic.js into Quran & Hadith modules

Date: 2026-12-17
Goal: Reduce the 2,066-line `core/dynamic.js` monolith by extracting the Quran
reader (~800 lines) and Hadith browser (~165 lines) into their own classic-script
IIFE modules. No behavior change; existing 575-test suite is the safety net.

## Why these two blocks

- `core/dynamic.js` is the largest source file (123 KB) and the Quran + Hadith
  sections are its most self-contained halves: they only touch window globals
  (`S`, `saveState`, `iqIcon`, `toast`, pools) plus three thin IIFE-local
  helpers (`_fmtN`, `_tr`).
- Everything else (render orchestration, quests, achievements, progress,
  profile, stats, top bar, sync badge) stays put for now — one boring step at
  a time.

## Load-order constraint (critical)

`core/actions.js` copies `window.setQuranView`, `window.playSurah`,
`window.openHadithCollection`, etc. **at load time** (App facade literal,
lines ~1297-1299). New scripts must therefore load:

    core/dynamic.js -> core/render-quran.js -> core/render-hadith.js -> ... -> core/actions.js

Inserted directly after dynamic.js in index.html (before tabs.js/actions.js).

## Steps

- [x] Baseline: `npm test` green (575 pass, 0 fail)
- [x] 1. Create `core/render-quran.js` — verbatim move of lines 989-1794
      (QURAN_RECITERS, audio queue, bookmarks, prefs/sanctuary, renderQuran*,
      navigation, ayah math) + local `_fmtN`/`_tr` shim mirrors + window exports
      (847 lines; also exports `_renderQuranSanctuaryBar`/`_getQuranPrefs` for
      the Settings hub in dynamic.js)
- [x] 2. Create `core/render-hadith.js` — verbatim move of lines 1796-1958
      (hadithView, collections, renderHadith, TTS speak, navigation) + shims + exports
      (192 lines)
- [x] 3. Slim `core/dynamic.js` — remove moved blocks and their 20 export lines
      (2,066 -> ~1,077 lines); remaining cross-references made load-order-safe:
      `TAB_STATIC_RENDERERS.quran/.hadith` and the Settings-hub sanctuary bar
      now use guarded `window.*` lookups
- [x] 4. `index.html` — add two `<script>` tags (`?v=1`), bump `dynamic.js?v=26`
      to `?v=27`, bump `sw.js?v=68` to `?v=69`
- [x] 5. `core/precache-manifest.js` — add the two new entries (251 verified)
- [x] 6. `sw.js` — bump `MANIFEST_REV` 112 -> 113
- [x] 7. Update coupled tests:
      - `tests/app-registry.test.js` + `tests/actions-boot-fallback.test.js`:
        add both files to sandbox load lists (after dynamic.js)
      - `tests/html.test.js`: sw.js?v=69, dynamic.js?v=27, Quran-source
        assertions now read core/render-quran.js, assert new script tags
      - `tests/worship-overhaul.test.js`: Quran assertions read render-quran.js
      - `tests/hadith-library.test.js`: hadith renderer assertions read
        render-hadith.js; setTafsirEdition assertions read render-quran.js
      - `tests/ethics-recovery.test.js`: load ['core/dynamic.js',
        'core/render-hadith.js'] for the escaping test
      - `tests/badges-hub.test.js`: load render-quran.js + render-hadith.js
        after dynamic.js (Settings hub renders the sanctuary bar)
- [x] 8. Verify: `npm run prepare:native`, `npm run check-syntax` (207 files),
      `npm run check-precache` (251 entries), `node --test` (575 pass / 0 fail),
      `npm run lint` (exit 0) — all green

## Risks & mitigations

- Bare-identifier drift: moved code keeps working because every free identifier
  resolves to a window global at call time; `_fmtN`/`_tr` get local shims that
  delegate to `window.iqFormatNum`/`window.t` (same behavior, standalone-safe
  in test sandboxes).
- Test sandboxes that eval files individually: updated load lists keep the
  App-facade contract assertions intact.
- PWA cache staleness: MANIFEST_REV + `?v=` bumps force refresh.
