import { beforeAll, afterAll, it, expect, vi } from "vitest";
import request from "supertest";
import { readFileSync } from "node:fs";
import { app } from "../backend/app.js";
import { connect } from "../backend/database.js";
import { Garment } from "../backend/models.js";
import { stats } from "../frontend/src/stats.js";
const api = request.agent(app);
const login = { email: "one@example.test", password: "testing only 1234" };

let close;
beforeAll(async () => {
  close = await connect(true);
  await api
    .post("/api/auth/register")
    .send({ ...login, name: "One", starter: "empty" })
    .expect(201);
}, 60000);
afterAll(async () => await close?.());
const image =
  "data:image/webp;base64," +
  readFileSync("frontend/open/retail/101750389.webp").toString("base64");
const piece = { name: "Jacket", category: "Outerwear", colour: "Brown" };
const path = "/api/garments";
it("rejects missing fields, invalid IDs and unsupported uploads", async () => {
  await api.post(path).send({}).expect(400);
  await api.get(path + "/wrong").expect(400);
  for (const value of [
    undefined,
    "data:image/png;base64,AAAA",
    "data:text/plain;base64,AAAA",
    image.replace("webp", "png"),
  ])
    await api
      .post(path)
      .send({ ...piece, image: value })
      .expect(400);
  await api
    .post(path)
    .send({
      ...piece,
      image:
        "data:image/png;base64," + Buffer.alloc(5242881).toString("base64"),
    })
    .expect(413);
});
it("creates, reads, updates, stars and deletes a photo record", async () => {
  const { body: g } = await api
    .post(path)
    .send({ ...piece, image })
    .expect(201);
  expect(g.image).toBeUndefined();
  await api.get("/api/photo/" + g._id).expect("Content-Type", /webp/);
  const url = path + "/" + g._id;
  await api
    .put(url)
    .send({ ...piece, name: "Coat" })
    .expect(200);
  await api.patch(url).send({ favorite: true }).expect(200);
  expect((await api.get(url)).body).toMatchObject({
    name: "Coat",
    favorite: true,
  });
  await api.delete(url).expect(204);
  await api.get(url).expect(404);
});
it("preserves transformations and order, guards both references and calendar uniqueness", async () => {
  const add = async () =>
    (await api.post(path).send({ ...piece, image })).body._id;
  const a = await add(),
    b = await add();
  const items = [a, b].map((garment, i) => ({
    garment,
    x: 15.25 + i,
    y: 80,
    size: 31,
    angle: -18,
  }));
  const url = "/api/outfits";
  const { body: o } = await api
    .post(url)
    .send({ name: "Pair", items })
    .expect(201);
  const one = url + "/" + o._id;
  expect((await api.get(one)).body.items).toEqual(items);
  await api.delete(path + "/" + a).expect(409);
  const plan = { date: "2026-12-31", outfit: o._id };
  const { body: p } = await api.post("/api/plans").send(plan).expect(201);
  await api.post("/api/plans").send(plan).expect(409);
  await api.delete(one).expect(409);
  await api.delete("/api/plans/" + p._id).expect(204);
  await api
    .put(one)
    .send({ name: "Reversed", items: [...items].reverse() })
    .expect(200);
  expect((await api.get(one)).body.items[0].garment).toBe(b);
  await api.delete(one).expect(204);
  await api.delete(path + "/" + a).expect(204);
  await api.post(url).send({ name: "Broken", items }).expect(409);
});
it("counts distinct saved looks per piece, including unused garments", () => {
  const result = stats(
    [
      { ...piece, _id: "a" },
      { ...piece, _id: "b" },
    ],
    [{ items: [{ garment: "b" }, { garment: "b" }] }],
  );
  expect(result.ranked.map((x) => x[1])).toEqual([1, 0]);
  expect(result.category).toEqual([["Outerwear", 2]]);
  expect(result.colour).toEqual([["Brown", 2]]);
});
it("rejects foreign origins and hides database errors", async () => {
  await api.get(path).set("Origin", "https://example.org").expect(403);
  vi.spyOn(Garment, "find").mockImplementationOnce(() => {
    throw Error("private");
  });
  await api
    .get(path)
    .expect(500, { error: "Database unavailable. Try again." });
  vi.restoreAllMocks();
});
it("validates activity content, references and deletion order", async () => {
  const { body: g } = await api
    .post(path)
    .send({ ...piece, image })
    .expect(201);
  const route = "/api/notes",
    payload = { date: "2026-12-17", garments: [g._id] },
    note = { kind: "wear", name: "Out today", payload };
  for (const p of [
    {},
    { ...payload, date: "2026-02-31" },
    { ...payload, garments: [] },
  ])
    await api
      .post(route)
      .send({ ...note, payload: p })
      .expect(400);
  await api
    .post(route)
    .send({ ...note, payload: { ...payload, garments: ["0".repeat(24)] } })
    .expect(409);
  const { body: r } = await api.post(route).send(note).expect(201);
  await api.delete(path + "/" + g._id).expect(409);
  await api.delete(route + "/" + r._id).expect(204);
  await api.delete(path + "/" + g._id).expect(204);
});
