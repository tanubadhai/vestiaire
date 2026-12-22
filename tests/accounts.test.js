import { beforeAll, afterAll, it, expect } from "vitest";
import request from "supertest";
import { app } from "../backend/app.js";
import { connect } from "../backend/database.js";
import { Session, User } from "../backend/auth.js";
import { readFileSync } from "node:fs";
let close;
beforeAll(async () => {
  close = await connect(true);
}, 60000);
afterAll(async () => await close?.());
const password = "a long test password";
const account = {
  name: "First",
  email: "first@example.test",
  password,
  starter: "small",
};
const other = { ...account, name: "Second", email: "second@example.test" };
it("requires login, verifies credentials and revokes sessions", async () => {
  const a = request.agent(app);
  for (const k of [
    "garments",
    "notes",
    "outfits",
    "plans",
    "photo/123",
    "auth/me",
  ])
    await a.get("/api/" + k).expect(401);
  await a
    .post("/api/auth/register")
    .send({ ...account, password: "short" })
    .expect(400);
  const r = await a.post("/api/auth/register").send(account).expect(201);
  expect(Object.keys(r.body).sort()).toEqual(["email", "id", "name"]);
  const cookie = r.headers["set-cookie"][0];
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("SameSite=Strict");
  const user = await User.findOne({ email: account.email }).select("+hash");
  expect(user.hash.length).toBe(64);
  await a
    .post("/api/auth/register")
    .send({ ...account, email: "FIRST@example.test" })
    .expect(409);
  await a.post("/api/auth/logout").expect(204);
  await a.get("/api/auth/me").set("Cookie", cookie.split(";")[0]).expect(401);
  await a
    .post("/api/auth/login")
    .send({ ...account, password: "incorrect test password" })
    .expect(401);
  await a.post("/api/auth/login").send(account).expect(200);
  await a.get("/api/auth/me").expect(200);
  await Session.updateMany({ user: user._id }, { expiresAt: new Date(0) });
  await a.get("/api/auth/me").expect(401);
}, 30000);
it("isolates uploads, notes, calendar dates, updates and references", async () => {
  const a = request.agent(app),
    b = request.agent(app);
  const alice = await a.post("/api/auth/login").send(account).expect(200);
  await b.post("/api/auth/register").send(other).expect(201);
  await b.get("/api/garments").set("X-Account", alice.body.id).expect(401);
  const image =
    "data:image/webp;base64," +
    readFileSync("frontend/open/retail/101750389.webp").toString("base64");
  const g = (
    await a
      .post("/api/garments")
      .send({
        image,
        name: "Mine",
        colour: "Tan",
        category: "Tops",
        aesthetic: "Y2K",
      })
      .expect(201)
  ).body;
  expect((await b.get("/api/garments")).body).toHaveLength(9);
  await b.get("/api/photo/" + g._id).expect(404);
  await b.get("/api/garments/" + g._id).expect(404);
  await b
    .patch("/api/garments/" + g._id)
    .send({ favorite: true })
    .expect(404);
  await b.delete("/api/garments/" + g._id).expect(404);
  await b
    .post("/api/outfits")
    .send({
      name: "Invalid",
      items: [{ garment: g._id, x: 20, y: 20, size: 30, angle: 0 }],
    })
    .expect(409);
  const quiz = {
    name: "Wrong",
    kind: "quiz",
    payload: {
      date: "2026-12-19",
      answers: Array(8).fill({ piece: g._id, tag: "Y2K" }),
    },
  };
  await b.post("/api/notes").send(quiz).expect(409);
  const note = (await a.post("/api/notes").send(quiz).expect(201)).body;
  expect(note.name).toBe("Y2K");
  expect(note.payload.answers).toHaveLength(8);
  await b.get("/api/notes/" + note._id).expect(404);
  await b
    .put("/api/notes/" + note._id)
    .send({ name: "Other", kind: "feedback", payload: { text: "Hello" } })
    .expect(404);
  expect((await b.get("/api/notes")).body).toEqual([]);
  for (const agent of [a, b]) {
    const look = (await agent.get("/api/outfits")).body[0];
    await agent
      .post("/api/plans")
      .send({ date: "2026-12-20", outfit: look._id })
      .expect(201);
    expect((await agent.get("/api/plans")).body).toHaveLength(1);
  }
}, 30000);
