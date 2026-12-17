# Architecture and ownership

The browser has a working copy of the collection. MongoDB holds the durable copy. Studio has a separate draft that reaches the server only on Save.

| File | Responsibility |
|---|---|
| package.json and lockfile | Root scripts, shared packages and reproducible resolution |
| backend/start.js | Choose seed, Vite or built mode, bind IPv4 loopback, stop the database |
| backend/database.js | Connect Mongoose using the configured URI, persistent local directory or disposable test instance |
| backend/app.js | Express middleware and resource routes. Shared controller closures implement list, detail and write for three similar resources |
| backend/models.js | Zod input contracts, Mongoose storage schemas and resource registry |
| backend/services.js | Decode images, enforce references, order mutations and raise public errors |
| backend/seed.js | Sample records and layer coordinates |
| frontend/index.html and src/main.jsx | Browser entry, route table, shared header, loading/retry and Insights |
| frontend/src/workspace.js | Fetch wrapper, React context, initial reads and immutable response merging |
| frontend/src/ui.jsx | Native modal, icon and favourite controls, labelled fields and reusable filters |
| frontend/src/Wardrobe.jsx | Local filtering, grid, file preview and editor |
| frontend/src/Studio.jsx | Route lookup, draft, gestures, history and shared renderer |
| frontend/src/Collections.jsx | Lookbook, details and monthly planning |
| frontend/src/stats.js | Pure group counts and ranking |
| frontend/src/style.css and public/pieces | Layout, type, interactive states and sample cutouts |
| tests and eslint.config.js | API integration, browser regression and static rules |

## Boundaries

One Express process serves both origins as a single site. Unknown API requests are JSON errors. The SPA fallback sends index.html for direct page links. Vite transforms JSX in development and emits hashed files at build time.

React Context is appropriate while every screen needs the same small collection. Search and analysis run locally. At scale introduce indexed queries and aggregation before paginating the gallery, or insights would reflect only the current page.

All API writes enter one promise queue. This closes a check-then-delete race in a single process but a large upload also delays unrelated writes. For multiple instances, add a transactional reference protocol with conflicting writes to the parent, ownership filters and version checks. Separate controllers into files as the resource policies diverge.

The host and origin checks reduce accidental exposure. They cannot authenticate a local client. Avoid public deployment. Back up the database independently of Git.
