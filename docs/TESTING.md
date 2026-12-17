# Test record

Verified locally on Windows with Node 24.18, MongoDB 8.0.13 and installed Chrome. Run from the root after installing dependencies.

| Command | Observed result | Scope |
|---|---|---|
| npm run lint | Passed | ESLint on frontend source, backend and tests |
| npm test | 6 passed | Vitest, Supertest, temporary mongod and a two-process restart check |
| npm run build | Passed | Vite production bundle. Rollup ignores use client directives from Lucide and React Router in this browser build |
| npm run e2e | Browser flows passed | Built frontend served by Express, isolated mongod and Playwright Chrome |

The API suite exercises invalid IDs, required fields, unsupported, mismatched, oversized and malformed photos, valid upload and retrieval, garment edits, starring and deletion, ordered layer persistence, missing references, date conflicts, deletion safeguards, distinct-look analytics, foreign origins and a mocked database exception.

Browser tests capture the five routes at 1440 and 390 CSS pixels, decode images and check document width. They exercise calendar assignment, category and colour filtering, search, favourite views, density, photo CRUD, tray drop, canvas movement, keyboard input, layer order, deletion, undo, ranges, saving, reopening by URL, resetting and lookbook filters. The test regenerates [screenshots](screens/) with the current date. Inspect these visually before committing changes.

A manual restart check initially found nine pieces and zero looks. After enabling journalled acknowledgements and flushing the managed database before shutdown, two fresh connections each reported nine pieces and three looks. This check used the sample database. Automated suites create and close their own temporary databases.

## Repeatable manual checks

- With a disposable database, add a piece and a two-layer look. Record positions from the GET response. Stop, restart, reload and compare the same ID and items.
- Try deleting that garment, then schedule the look and attempt to delete it. Check for a conflict in each case. Clear the date, remove the look, then delete the garment.
- Use Tab and Escape in editors. Use the layer selector to pick a covered garment. Verify arrow movement, focus visibility and reduced motion.
- Check a physical touch device, screen reader, high zoom, slow network and a database outage before wider use. These conditions and every possible button combination were not exhaustively verified. Mobile screenshots represent Chromium viewport sizes, not a physical phone.
