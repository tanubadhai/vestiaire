import { it, expect, vi } from "vitest";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import request from "supertest";
import { existsSync } from "node:fs";
it("uses HTTPS, Atlas-style transactions, separate accounts and persistent preferences in the hosted handler", async () => {
  const path = "C:/Program Files/MongoDB/Server/8.0/bin/mongod.exe";
  const db = await MongoMemoryReplSet.create({
    binary: {
      systemBinary:
        process.env.MONGOMS_SYSTEM_BINARY ||
        (existsSync(path) ? path : undefined),
      version: "8.0.13",
    },
    replSet: { count: 1 },
  });
  try {
    process.env.VERCEL = "1";
    process.env.VERCEL_URL = "wardrobe.example.test";
    process.env.VESTIAIRE_RETAIL_URI = db.getUri();
    vi.stubEnv("VESTIAIRE_OWNER_EMAIL", "cloud@example.test");
    const mailbox = [];
    vi.stubEnv("BREVO_API_KEY", "mock-only");
    vi.stubEnv("VESTIAIRE_FROM", "test@example.invalid");
    vi.stubEnv("CRON_SECRET", "test-".repeat(10));
    vi.stubGlobal("fetch", async (url, config) => {
      const json = async () => {
        if (url === "https://api.brevo.com/v3/account")
          return { plan: [{ type: "free", credits: 20 }] };
        if (url === "https://api.brevo.com/v3/senders")
          return { senders: [{ email: "test@example.invalid", active: true }] };
        if (url !== "https://api.brevo.com/v3/smtp/email")
          throw Error("Unexpected external request");
        mailbox.push(
          JSON.parse(config.body).textContent.trim().split("\n").at(-1),
        );
        return { messageId: "test" };
      };
      return { ok: true, json };
    });
    const { default: handler } = await import("../api/index.js");
    const api = request(handler);
    const host = process.env.VERCEL_URL;
    const headers = { Host: host, Origin: "https://" + host };
    await api
      .get("/api/notes")
      .set(headers)
      .expect("Cache-Control", /no-store/)
      .expect(401);
    await api
      .post("/api/auth/register")
      .set(headers)
      .set("Origin", "https://example.test")
      .expect("Cache-Control", /no-store/)
      .expect(403);
    const health = "/api/ops/health";
    await api.get(health).set(headers).expect(401);
    const report = await api
      .get(health)
      .set(headers)
      .set("Authorization", "Bearer " + process.env.CRON_SECRET)
      .expect(200);
    expect(report.body.reading.state).toBe("ok");
    expect(report.body.history.length).toBe(1);
    const login = {
      email: "cloud@example.test",
      name: "Test",
      password: "a test passphrase",
    };
    const res = await api
      .post("/api/auth/register")
      .set(headers)
      .send(login)
      .expect(201);
    for (const attr of ["Secure", "HttpOnly", "SameSite=Strict", "Path=/api"])
      expect(res.headers["set-cookie"][0]).toContain(attr);
    const h = {
      ...headers,
      Cookie: res.headers["set-cookie"][0].split(";")[0],
    };
    async function wardrobe(headers) {
      const all = [];
      let after = "";
      do {
        const page = (
          await api
            .get("/api/garments?page=1&after=" + after)
            .set(headers)
            .expect(200)
        ).body;
        all.push(...page.rows);
        after = page.after;
      } while (after);
      return all;
    }
    const first = await wardrobe(h);
    expect(first).toHaveLength(450);
    expect(new Set(first.map((g) => g.asset)).size).toBe(450);
    const { edits } = await import("../frontend/src/edits.js");
    const { piecesFor } = await import("../frontend/src/styling.js");
    const { themeScore } = await import("../frontend/src/themes.js");
    expect(edits).toHaveLength(120);
    expect(new Set(edits.map((e) => e.ids.slice().sort().join(","))).size).toBe(
      120,
    );
    expect(new Set(edits.map((e) => e.tip)).size).toBe(120);
    for (const edit of edits) {
      const outfit = piecesFor(edit, first);
      expect(outfit, edit.name).toBeTruthy();
      expect(Boolean(outfit[2] || (outfit[0] && outfit[1])), edit.name).toBe(
        true,
      );
      expect(outfit[4], edit.name).toBeTruthy();
      expect(outfit[5], edit.name).toBeTruthy();
      // These checks are independent of the pair table derived from the looks.
      const names = outfit
        .filter(Boolean)
        .map((g) => g.name)
        .join(" ");
      if (edit.style === "Modern Indo-Western") {
        expect(names, edit.name).toMatch(/saree|sari|embroidered/i);
        expect(names, edit.name).toMatch(
          /jacket|blazer|jeans|trousers|skirt|cami|halter|square neck/i,
        );
      }
      if (edit.style === "Office Siren") {
        expect(names, edit.name).toMatch(/blazer|ribbon blouse/i);
        expect(names, edit.name).toMatch(/tailored trousers|button skirt/i);
      }
      if (edit.style === "Streetwear") {
        expect(names, edit.name).toMatch(
          /denim|cargo|hoodie|jeans|graphic tee/i,
        );
      }
      expect(themeScore(outfit, edit.style), edit.name).toBe(7);
    }
    const academy = piecesFor(
      edits.find((e) => e.name === "Stacks at dusk"),
      first,
    );
    expect(themeScore(academy, "Y2K")).toBe(0);
    const otherSkirt = piecesFor(
      edits.find((e) => e.name === "Debate club"),
      first,
    )[1];
    academy[1] = otherSkirt;
    expect(themeScore(academy, "Dark Academia")).toBe(0);
    await api
      .delete("/api/garments/" + first[50]._id)
      .set(h)
      .expect(204);
    await api
      .post("/api/notes")
      .set(h)
      .send({
        name: "Style",
        kind: "feedback",
        payload: { text: "Soft pastel" },
      })
      .expect(201);
    await api
      .put("/api/preferences")
      .set(h)
      .send({ key: "theme", value: "dark" })
      .expect(204);
    const ratings = [{ name: edits[0].name, vote: "like", date: "2026-12-20" }],
      pins = [{ name: edits[0].name, board: "First" }];
    for (const [key, value] of Object.entries({ ratings, pins }))
      await api.put("/api/preferences").set(h).send({ key, value }).expect(204);
    await api
      .put("/api/preferences")
      .set(h)
      .send({ key: "ratings", value: ratings.concat(ratings) })
      .expect(400);
    await api
      .put("/api/garments/" + first[0]._id)
      .set(h)
      .send({ ...first[0], owned: true, price: 499 })
      .expect(200);
    const fresh = await api
      .post("/api/auth/login")
      .set(headers)
      .send(login)
      .expect(200);
    const h2 = {
      ...headers,
      Cookie: fresh.headers["set-cookie"][0].split(";")[0],
    };
    expect(
      (await api.get("/api/preferences").set(h2).expect(200)).body.theme,
    ).toBe("dark");
    expect((await api.get("/api/preferences").set(h2)).body).toMatchObject({
      ratings,
      pins,
    });
    const persisted = await wardrobe(h2);
    expect(persisted).toHaveLength(449);
    expect(persisted.find((g) => g._id === first[0]._id)).toMatchObject({
      owned: true,
      price: 499,
    });
    const { rows, after } = (
      await api.get("/api/notes?page=1").set(h2).expect(200)
    ).body;
    expect(rows[0].payload.text).toBe("Soft pastel");
    expect(
      (await api.get("/api/notes?page=1&after=" + after).set(h2)).body.rows,
    ).toEqual([]);
    const other = await api
      .post("/api/auth/register")
      .set(headers)
      .send({ ...login, email: "other@example.test" })
      .expect(201);
    const secondHeaders = {
      ...headers,
      Cookie: other.headers["set-cookie"][0].split(";")[0],
    };
    // Simulate a pre-collection account and two tabs opening it at once.
    const { User } = await import("../backend/auth.js");
    const { Garment, Outfit } = await import("../backend/models.js");
    expect(
      (await api.get("/api/preferences").set(secondHeaders)).body.ratings,
    ).toBeUndefined();
    const oldOwner = res.body.id;
    const named = await Outfit.findOne({ owner: oldOwner });
    const { Share, neighbours } = await import("../backend/community.js");

    const votes = edits.slice(0, 4).map(({ name }) => ({ name, vote: "like" }));
    expect(neighbours(votes.slice(0, 3), Array(4).fill(votes))).toEqual([]);
    expect(neighbours(votes.slice(0, 3), Array(5).fill(votes))).toEqual([
      votes[3].name,
    ]);
    const { default: sharp } = await import("sharp");
    const bytes = await sharp({
      create: { width: 4, height: 4, channels: 3, background: "white" },
    })
      .webp()
      .toBuffer();
    const body = {
      look: String(named._id),
      hours: 1,
      image: "data:image/webp;base64," + bytes.toString("base64"),
    };
    await api.post("/api/shares").set(secondHeaders).send(body).expect(404);
    const {
      body: { token },
    } = await api.post("/api/shares").set(h2).send(body).expect(201);
    const [link] = (await api.get("/api/shares").set(h2)).body;
    await api
      .delete("/api/shares/" + link._id)
      .set(secondHeaders)
      .expect(204);
    const viewed = await api
      .post("/api/auth/view")
      .set(headers)
      .send({ token })
      .expect(200);
    expect(Object.keys(viewed.body).sort()).toEqual(["expires", "image"]);
    await Share.updateOne(
      { _id: link._id },
      { $set: { expires: new Date(0) } },
    );
    await api.post("/api/auth/view").set(headers).send({ token }).expect(404);
    const wear = {
      kind: "wear",
      name: "Sample",
      payload: {
        date: "2026-12-01",
        outfits: [String(named._id)],
        garments: named.items.map((i) => String(i.garment)),
        wornStyle: "ignored",
      },
    };
    const journal = await api.post("/api/notes").set(h2).send(wear).expect(201);
    expect(journal.body.payload.wornStyle).toBe(named.aesthetic);
    await api
      .delete("/api/notes/" + journal.body._id)
      .set(h2)
      .expect(204);
    const months = "/api/analytics/months?through=2026-12-20";
    for (const date of ["2026-12-05", "2026-12-05", "2026-12-21"]) {
      await api
        .post("/api/notes")
        .set(h2)
        .send({
          kind: "wear",
          name: "Look",
          payload: { date, garments: [first[0]._id] },
        })
        .expect(201);
    }
    expect((await api.get(months).set(h2).expect(200)).body).toEqual([
      { month: "2026-12", days: 1, looks: 2 },
    ]);
    expect((await api.get(months).set(secondHeaders).expect(200)).body).toEqual(
      [],
    );
    await api.get("/api/analytics/months?through=no").set(h2).expect(400);
    await Garment.deleteMany({ owner: oldOwner, asset: /^\/retail\/9000004/ });
    await User.updateOne({ _id: oldOwner }, { $set: { collectionVersion: 1 } });
    await Promise.all(
      [1, 2].map(() => api.get("/api/auth/me").set(h2).expect(200)),
    );
    const upgraded = await wardrobe(h2);
    expect(upgraded).toHaveLength(449);
    expect(upgraded.some((g) => g.asset === first[50].asset)).toBe(false);
    expect(new Set(upgraded.map((g) => g.asset)).size).toBe(449);
    const { Activity } = await import("../backend/pulse.js");
    await api.get("/api/owner").set(h2).expect(403);
    const hit = { feature: "studio", action: "open" };
    const settings = async () =>
      (await api.get("/api/pulse").set(h2).expect(200)).body;
    expect(await settings()).toMatchObject({
      enabled: true,
      notice: false,
      trends: false,
    });
    await api.post("/api/pulse").set(h2).send(hit).expect(204);
    await User.updateOne(
      { _id: oldOwner },
      { $unset: { analytics: 1, analyticsNoticeSeen: 1, catalogueTrends: 1 } },
    );
    expect(await settings()).toMatchObject({
      enabled: true,
      notice: true,
      trends: false,
    });
    await api.post("/api/pulse").set(h2).send(hit).expect(204);
    await api.put("/api/pulse").set(h2).send({ notice: false }).expect(204);
    expect(await settings()).toMatchObject({
      enabled: true,
      notice: false,
      trends: false,
    });
    await User.updateOne(
      { _id: oldOwner },
      { $set: { analytics: true }, $unset: { analyticsNoticeSeen: 1 } },
    );
    expect(await settings()).toMatchObject({
      enabled: true,
      notice: false,
      trends: true,
    });
    await api.put("/api/pulse").set(h2).send({ enabled: false }).expect(204);
    expect(await Activity.countDocuments({ owner: oldOwner })).toBe(0);
    await User.updateOne(
      { _id: oldOwner },
      { $unset: { analyticsNoticeSeen: 1 } },
    );
    expect(await settings()).toMatchObject({
      enabled: false,
      notice: true,
      trends: false,
    });
    await api.put("/api/pulse").set(h2).send({ trends: true }).expect(409);
    await api.post("/api/pulse").set(h2).send(hit).expect(403);
    await api
      .put("/api/pulse")
      .set(h2)
      .send({ enabled: true, owner: true })
      .expect(400);
    await api.put("/api/pulse").set(h2).send({ enabled: true }).expect(204);
    await api
      .post("/api/pulse")
      .set(h2)
      .send({ ...hit, url: "private" })
      .expect(400);
    await api.post("/api/pulse").set(h2).send(hit).expect(204);
    await api
      .post("/api/pulse")
      .set(h2)
      .send({ ...hit, action: "minute" })
      .expect(204);
    await api
      .put("/api/pulse")
      .set(secondHeaders)
      .send({ enabled: true })
      .expect(204);
    await api.post("/api/pulse").set(secondHeaders).send(hit).expect(204);
    await api.get("/api/owner").set(secondHeaders).expect(403);
    const owner = other.body.id;
    await Garment.deleteMany({ owner });
    await Outfit.deleteMany({ owner });
    const upload = await Garment.create({
      owner,
      name: "My own scarf",
      category: "Accessories",
      image: Buffer.from("photo"),
    });
    await User.updateOne({ _id: owner }, { $unset: { collectionVersion: 1 } });
    await Promise.all(
      [1, 2].map(() => api.get("/api/auth/me").set(secondHeaders).expect(200)),
    );
    const migrated = await wardrobe(secondHeaders);
    expect(migrated.find((g) => g._id === String(upload._id)).name).toBe(
      "My own scarf",
    );
    expect(await Outfit.countDocuments({ owner })).toBe(3);
    const second = migrated.filter((g) => g.asset);
    expect(second).toHaveLength(450);
    expect(second[0].colour).toBe(first[0].colour);
    expect(
      (
        await api.get("/api/auth/sessions").set(secondHeaders).expect(200)
      ).body.some((r) => r.current),
    ).toBe(true);
    await api.post("/api/auth/revoke").set(secondHeaders).expect(204);
    await api.get("/api/auth/me").set(secondHeaders).expect(200);
    expect(second[0]._id).not.toBe(first[0]._id);
    await api
      .get("/api/garments/" + first[0]._id)
      .set(secondHeaders)
      .expect(404);
    expect(
      (
        await api.get("/api/notes").set({
          ...headers,
          Cookie: other.headers["set-cookie"][0].split(";")[0],
        })
      ).body.rows,
    ).toEqual([]);
    await api
      .post("/api/auth/erase")
      .set(secondHeaders)
      .send({ password: "wrong passphrase" })
      .expect(403);
    await api
      .post("/api/auth/erase")
      .set(secondHeaders)
      .send({ password: login.password })
      .expect(204);
    await api.get("/api/auth/me").set(secondHeaders).expect(401);
    expect(await Garment.countDocuments({ owner })).toBe(0);
    expect(await Activity.countDocuments({ owner })).toBe(0);
    await api.get("/api/auth/me").set(h2).expect(200);
    const {
      body: { code },
    } = await api.post("/api/auth/backup").set(h2).send(login).expect(200);
    const recovery = {
      email: login.email,
      code,
      password: "a different password",
    };
    await api.post("/api/auth/reset").set(headers).send(recovery).expect(204);
    await api.post("/api/auth/reset").set(headers).send(recovery).expect(400);
    await api.get("/api/auth/me").set(h2).expect(401);
    await api.post("/api/auth/login").set(headers).send(login).expect(401);
    const signed = await api
      .post("/api/auth/login")
      .set(headers)
      .send(recovery)
      .expect(200);
    const sessionHeaders = {
      "x-vercel-forwarded-for": "192.0.2.1",
      ...headers,
      Cookie: signed.headers["set-cookie"][0].split(";")[0],
    };
    await api
      .post("/api/auth/verify")
      .set(sessionHeaders)
      .send({ password: recovery.password })
      .expect(204);
    expect(mailbox).toHaveLength(1);
    await api
      .post("/api/auth/verify")
      .set(sessionHeaders)
      .send({ code: "ABCDEF123456" })
      .expect(400);
    expect(mailbox[0]).toMatch(/^[a-f0-9]{12}$/);
    const secondLogin = await api
      .post("/api/auth/login")
      .set({ ...headers, "x-vercel-forwarded-for": "192.0.2.2" })
      .send(recovery)
      .expect(200);
    await api
      .post("/api/auth/verify")
      .set({
        ...headers,
        "x-vercel-forwarded-for": "192.0.2.2",
        Cookie: secondLogin.headers["set-cookie"][0].split(";")[0],
      })
      .send({ code: mailbox[0] })
      .expect(400);
    await api
      .post("/api/auth/verify")
      .set(sessionHeaders)
      .send({
        code:
          " " +
          mailbox[0].slice(0, 6).toUpperCase() +
          " - " +
          mailbox[0].slice(6) +
          " ",
      })
      .expect(204);
    await api
      .post("/api/auth/verify")
      .set(sessionHeaders)
      .send({ code: mailbox[0] })
      .expect(400);
    const dashboard = await api
      .get("/api/owner")
      .set(sessionHeaders)
      .expect(200);
    expect(dashboard.body.signals).toMatchObject({ enabled: 1, sample: 0 });
    expect(dashboard.body.daily).toBe(1);
    expect(dashboard.body.pages[0]).toMatchObject({
      name: "Studio",
      open: 1,
      minute: 1,
    });
    expect(JSON.stringify(dashboard.body)).not.toContain(login.email);
    await api
      .put("/api/pulse")
      .set(sessionHeaders)
      .send({ enabled: false })
      .expect(204);
    expect(await Activity.countDocuments()).toBe(0);
    await api
      .post("/api/auth/request")
      .set(headers)
      .send({ email: login.email })
      .expect(204);
    expect(mailbox).toHaveLength(2);
    await api
      .post("/api/auth/reset")
      .set(headers)
      .send({ ...login, code: mailbox[1] })
      .expect(204);
    await api.get("/api/auth/me").set(sessionHeaders).expect(401);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    await mongoose.disconnect();
    await db.stop();
  }
}, 100000);
