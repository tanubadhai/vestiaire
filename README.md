# Vestiaire

**A personal wardrobe that learns from the outfits you actually wear.** Arrange clothes on a canvas, plan a week around what is ready, and use your wear diary to find overlooked combinations.

[Try the demo without an account](https://vestiaire-studio-jade.vercel.app/?demo=Coquette) · [Explore Style DNA](https://vestiaire-studio-jade.vercel.app/dna?demo=Streetwear) · [Open the live app](https://vestiaire-studio-jade.vercel.app/)

![Vestiaire daily outfit with a mint dress and gold bag, using demo data](docs/screens/live-home.png)

## A two-minute tour

1. In the demo, open **Quick picks** and rate a few looks. Open **Discover** to see how your choices influence ranking.
2. In **Studio**, position, rotate and layer pieces. Save a look, then schedule it in **Calendar**. A scheduled look counts as wear only after you log it.
3. Open **Style DNA** and **Wardrobe Wrapped** to explore styles, colours, repeat wears and cost per wear. The homepage compares the last seven days with the previous seven.
4. Try **Style lab** to explore garment relationships and evaluate a ratings-only model. Demo histories are synthetic. Reloading resets the demo. Sign in to keep changes across devices.

![Style DNA with the Coquette demo profile](docs/screens/live-dna.png)

## Engineering highlights

| Area | Implementation |
| --- | --- |
| Full stack | React and Vite client, Node.js and Express API, MongoDB with Mongoose, Vercel deployment |
| Styling | 450 photographic catalogue pieces and 120 styled looks. Theme compatibility checks, garment readiness, locked layers and a diversity penalty constrain the shortlist. |
| Recommendations | Sparse preference vectors, cosine similarity, co-wear associations and optional logistic scoring. A weekly reranker balances preferred colours and aesthetics against recent repetition. |
| Personal analytics | Calendar-aware wear aggregation, style clusters, cost per wear, monthly reports and an optional local [Python and DuckDB pipeline](analysis/README.md) |
| Product analytics | Optional daily counters with one-click opt-out, rolling active accounts, retention cohorts, engagement segments, aggregate JSON export and a verified-owner dashboard |
| Account protection | Owner-scoped records, HTTP-only sessions, passkeys, single-use recovery codes, optional verified email resets, revocable snapshot links and encrypted offline copies |

### How data flows

```mermaid
flowchart LR
  UI[React wardrobe] --> API[Express API]
  API --> DB[(MongoDB)]
  UI --> Rank[In-browser ranking]
  UI -->|Usage counters| API
  DB --> Report[Server aggregation]
  Report -->|Verified owner only| Pulse[Studio pulse]
  UI -->|Private diary export| Local[Local Python analysis]
```

Usage counters default to on for new registrations and accounts with no saved choice. Uncheck the box at signup or turn them off at any time. Existing off settings stay off. Personal recommendations work with usage analytics disabled. **My account → Usage analytics** explains the optional counters and lets participants delete them. Product feedback is separate from private style notes. The dashboard uses aggregate data and hides style results with fewer than five participants. [Read the metric definitions and limits](docs/ANALYTICS.md).

## Run locally

Use Node.js 24, npm and a MongoDB 8 binary. The launcher binds to the loopback interface. Without an installed binary the development helper can download MongoDB 8.0.13. Set `MONGOMS_SYSTEM_BINARY` to use an existing installation.

```sh
npm ci
npm run build
npm start
```

Open [localhost on port 4273](http://127.0.0.1:4273). Use `npm run dev` for the Vite development server. A new account receives starter records. For a dedicated local database, copy `.env.example` to `.env` and set `VESTIAIRE_RETAIL_URI`. Otherwise the launcher maintains a local database under the current user's data directory. Keep all credentials and diary exports outside version control.

Email delivery is optional. Configure server-side values only, as described in the [deployment notes](PORTFOLIO.md). Set `VESTIAIRE_OWNER_EMAIL` to a dedicated owner address. If omitted, the configured sender address is used. Access requires a verified matching account. No public admin signup is provided.

## Verification

```sh
npm run lint
npm test -- --maxWorkers=2
npm run e2e
npm run test:accessibility
node tests/edition.mjs
node tests/launch.mjs
```

The browser checks require Chrome. Run the build before the standalone browser suites. The dashboard test creates a synthetic owner in an isolated local database. Integration tests cover cross-account access, consent withdrawal, expired sessions, reset codes, catalogue consistency and photo transparency. Automated accessibility checks cover common WCAG failures and keyboard paths. They cannot replace manual assistive-technology testing.

## Sources and development history

- [Photograph credits and individual licences](https://vestiaire-studio-jade.vercel.app/photo-credits.html) cover the public collection. The source catalogue uses real photos. Individual image licences apply to the adapted files.
- [Engineering notes and limitations](PORTFOLIO.md) cover the free hosting budgets, recovery and offline behaviour.
- [Original assessment snapshot](https://github.com/tanubadhai/vestiaire/tree/beb8a53) and [five Code0 reviews](docs/CODE0-EXPERIENCE.md) document the earlier assessment. Older assessment screenshots and architecture notes describe that version. Codex assisted with subsequent implementation, testing and documentation.
