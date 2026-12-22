# Vestiaire · portfolio edition

[Open the temporary wardrobe](https://vestiaire-studio-jade.vercel.app/?demo=Coquette) · [Style lab](https://vestiaire-studio-jade.vercel.app/lab?demo=Streetwear) · [Monthly stories](https://vestiaire-studio-jade.vercel.app/report?demo=Dark+Academia)

## A 90-second tour

1. Switch demo personalities. Show the change in the featured look, palette and Style DNA. Demo histories are synthetic, using catalogue photographs.
2. Open Style lab. Follow two connections and change the price or expected wears. The calculator checks substitutions into available curated looks with owned companion pieces. It cannot predict actual purchases.
3. In Quick picks, rate ten distinct looks. Stay in the same tab and use Explore to return to Style lab. The last five eligible votes are held out. Compare precision at three with the expected fraction of likes from random ranking. Discuss sample size, selection bias and why an all-negative set has undefined recall.
4. Plan a three-day trip. Compare two luggage limits. The greedy algorithm scores weather, relevance and reuse, subtracts marginal weight and respects fixed plans. It may miss a feasible combination. Weights default to category estimates.
5. In Wrapped, select a month, revisit a day and print a story. Open My data to export a private, numbered diary dataset.

## Engineering decisions

- React lazy-loads analytics and style tools. The install manifest and service worker cache only public static assets. Online accounts need connectivity. Download the offline app from My account while online and bookmark /offline. Save an encrypted personal copy using a separate passphrase. Open it on the same browser and save another file before leaving. The offline file does not sync. Demo state lives in memory and resets on reload or profile change.
- Express checks request origin and account identity. MongoDB holds owner-scoped documents. Session tokens are hashed at rest. Account deletion requires the current password. Production deletion runs in a transaction and removes live sessions, personal records and the user. It cannot erase prior exports or copies already downloaded.
- New hosted accounts reference catalogue metadata by asset path while retaining per-user IDs, names, aesthetic and favourites. Reads merge personal changes over the shared catalogue. Existing complete records are left intact. There are still per-account references and indexes.
- Hosted signup budgets are 5 per IP per 10 minutes and 40 overall per hour. Authenticated resource writes have a 100/minute account budget. Record limits include 650 garments, 600 outfits, 1,500 plans and 4,000 notes. Approximate 12 MiB budgets apply separately to garment uploads and diary/board writes. They do not guarantee global database capacity. Monitor free-tier usage before inviting a large audience.
- Recommendations use sparse feature vectors, cosine similarity, optional logistic ranking, co-wear associations and diversity reranking. Recent wear weight halves every 60 days. Community reranking is optional and off by default. Only public looks liked by at least five matching participants can receive a boost. The benchmark is a ratings-only replay on available items. It excludes pins, favourites and diary data. It is not an unbiased performance claim.
- Discover links identify public catalogue edits. Saved looks also offer a separate snapshot link, valid for one hour, one day or one week. It contains the rendered image including any uploaded photographs, without account details. Manage up to five active links in My account. Deletion and revocation prevent subsequent requests, but cannot recall copies already saved.
- Local Python analysis validates diary records, deduplicates placements and writes quality.json plus analytical CSVs. See [the pipeline guide](analysis/README.md).

## Reproducible checks

Use Node 24, installed dependencies, local MongoDB test binaries and Chrome. Use only a disposable database for integration tests.

~~~sh
npm run lint
npm test
npm run build
node tests/edition.mjs
~~~

The browser suite runs against a local cloud build. It checks desktop and reduced-motion mobile layouts, the graph, calculator, planner, sharing and ranking metrics. It rejects demo API traffic. Passing an explicit deployment URL runs the same sample-only flow online.

## Résumé wording

Built and deployed a MERN wardrobe planner with 450 photographic catalogue pieces and 120 curated looks. Implemented per-account recommendations, held-out ranking evaluation, weight-aware trip planning and a private Python/DuckDB diary pipeline. Verified account isolation and interactive workflows with Vitest, Supertest and Playwright.

## Account protection and launch limits

In My account → Security & recovery, confirm your current password and save a single-use recovery code. A replacement invalidates the previous code. Store it outside the app. Add a discoverable passkey for the production hostname. One credential per account is supported. Using a recovery code clears all sessions, passkeys and codes. Changing a password with a fresh passkey confirmation retains the credential and clears sessions and recovery codes.

Email stays off until BREVO_API_KEY and VESTIAIRE_FROM are configured in Vercel Production. Use the Free plan without a card or paid add-ons. Verify the sender in Brevo, mark the API key sensitive, then redeploy. Before every send the server checks that the provider reports a Free account with available credits and an active matching sender. If either check fails the app refuses delivery. App limits are 50 email attempts per UTC day and three per account per hour. Verification is optional. Only verified accounts can request an email reset. Codes expire after 15 minutes. A reset revokes all sessions, recovery codes and the old passkey. Never paste API keys or recovery codes in chat.

## Monitoring and checks

The Hobby cron job calls /api/ops/health daily during the 03:00 UTC hour. Vercel supplies its production CRON_SECRET. The endpoint rejects unauthenticated callers. Keep the monitoring secret in the deployment environment. The owner dashboard shows the latest capacity and latency sample.

Check the Vercel function logs for health, warning and failure messages. No external alert service is connected. The monitor uses database data plus indexes against a conservative 512,000,000 byte reference. This is an estimate for the Vestiaire database only. Other databases may also consume Atlas capacity. Starting at 75% or a 1.5-second ping, inspect Atlas. At 90%, limit new storage and investigate before accepting more uploads. A manual check flags a gap above 26 hours since the previous scheduled sample. This is not a backup or a continuous availability service.

Run node tests/launch.mjs after the cloud build to test a local account, virtual authenticator, sharing, consent, encrypted download and offline reopen. Run node tests/accessibility.mjs to check 26 demo routes in desktop light and mobile dark layouts, including keyboard skip navigation. Automated scans only cover a subset of WCAG. Independent reviews and screen reader testing are separate work. Do not publish private exports or archival assets.
