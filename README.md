# Vestiaire — The Art of Getting Dressed

An interactive wardrobe for rediscovering clothes you already own. Photos on a phone are hard to compare, and a list of garments doesn't show how they work together. Vestiaire turns a collection into movable pieces, preserves compositions and shows which pieces still have no place in a saved look.

![Wardrobe in Chrome](docs/screens/wardrobe1440.png)

## Try it

Use Node 24, npm and MongoDB Community Server. From the repository root run these commands on a fresh checkout.

```sh
npm ci --ignore-scripts
npm run seed
npm run dev
```

Open [Vestiaire locally](http://127.0.0.1:4173). Stop with Ctrl+C before seeding again or switching to the built version. Use `npm run build` then `npm start` for that version. Development uses Vite middleware with hot reload disabled. Refresh after editing.

- The included launcher finds MongoDB 8.0 on Windows under Program Files. Otherwise set MONGOMS_SYSTEM_BINARY in .env to the absolute mongod executable. Without a binary the helper may download MongoDB 8.0.13 on first use. Include dev dependencies for this path.
- For a running server, copy .env.example to .env and set MONGODB_URI to a dedicated database such as `mongodb://127.0.0.1:27017/vestiaire`. Set PORT to change the app port. Keep credentials out of Git.
- Default data lives in .local/db. Keep database files outside cloud sync for real use, for example by using a separately managed MongoDB server. The default is intended for sample data. Never share this unauthenticated workspace over a tunnel or public host.
- Seeding an empty database creates nine original product cutouts and three looks. Re-running with those nine assets and no looks recreates the sample looks. Other populated wardrobes are left alone.

## Explore

1. Open a piece to edit or delete it. Add a JPEG, WebP or PNG with a name and colour. Search, filter, switch density or use the heart to see favourites.
2. In Studio, drag from the tray or tap to add. Move with the pointer or arrow keys. Pick a hidden layer from the dropdown, change size and angle, reorder, undo or reset. Name the look and save.
3. In Lookbook filter by occasion or aesthetic, favourite a look or open it to edit. In Calendar choose a day and a saved look. Clear its dates before deleting the look.
4. Insights ranks pieces by saved looks, highlights unused pieces and groups the collection by colour and category. Plans never count as wear.

![Studio](docs/screens/studio1440.png)
![Lookbook](docs/screens/lookbook1440.png)

[Mobile wardrobe](docs/screens/wardrobe390.png) · [Calendar](docs/screens/calendar1440.png) · [Insights](docs/screens/insights1440.png)

## Architecture

```text
React 19 + React Router + use-gesture + Lucide
        ↕ same-origin fetch and images
Node 24 → Express 5 → Zod + Sharp → Mongoose 9 → MongoDB
        ↳ Vite 7 middleware or frontend/dist
```

## Verification

Run `npm run lint`, `npm test`, `npm run build`, then `npm run e2e`. The last command uses installed Google Chrome and regenerates ten screenshots with an isolated database. See [testing](docs/TESTING.md).

## Development record

Codex assisted with design, implementation, original AI-generated cutouts, browser inspection, tests and documentation. A restart check found missing sample looks after local shutdown. Journalled writes, a local flush and repeat startup checks addressed that failure.

The [Code0 activity report](docs/CODE0-EXPERIENCE.md) records five reviews in a single CodeZero chat using OpenRouter Auto (free). Codex operated VS Code on the user's behalf. The report includes prompts, screenshots, independent checks and corrections, including a browser measurement of how the studio handles the drag threshold.

| Code0 task | What the review established |
|---|---|
| [Architecture](docs/code0-evidence/01-codezero.jpg) | A failed initial request blocks all three collections. Splitting Express controllers alone would leave React's shared loading behaviour unchanged. |
| [API and MongoDB](docs/code0-evidence/02-codezero.jpg) | A referenced garment returned HTTP 409. The deletion guard preserves saved looks, so the suggested automatic removal of references was rejected. |
| [Studio positioning](docs/code0-evidence/03-codezero.jpg) | Chrome confirmed that a saved x value of 45 places the layer centre at 144 px on a 320 px board. The reply had treated the percentage as pixels. |
| [Restart debugging](docs/code0-evidence/04-codezero.jpg) | The two-process test verifies IDs and layer order after a clean restart. Abrupt shutdown remains untested. |
| [Security and maintenance](docs/code0-evidence/05-codezero.jpg) | The review identified duplicated upload limits and the need for ownership checks before any public deployment. |

## Scope and next steps

One trusted local user, one process, one active editing tab. Unsaved edits disappear on navigation. No account recovery, multi-user isolation, background removal, wear log or image export. Photos retain their original backgrounds. The T monogram is static and prices use INR. Aesthetic tags are stored and filtered as one text field. Layer centres can reach the board edge, so artwork may be cropped.

Before expanding, add draft recovery, normalized tags, image storage outside MongoDB, database transactions for concurrent writers and authenticated ownership checks. Record wear separately if cost per wear becomes a goal.

[Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Database](docs/DATABASE.md) · [Design system](docs/DESIGN-SYSTEM.md) · [Interview guide](docs/INTERVIEW-GUIDE.md)
