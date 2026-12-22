// Local integration test only. Never connect the fixture to an external database.
import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import express from "express";
import { resolve } from "node:path";
import { connect } from "../backend/database.js";
import { app } from "../backend/app.js";
import { User } from "../backend/auth.js";
import { Activity } from "../backend/pulse.js";
const close = await connect(true);
const address = randomUUID() + "@example.invalid";
process.env.VESTIAIRE_OWNER_EMAIL = address;
const dir = resolve(process.env.TEST_DIST || "frontend/dist");
app.use(express.static(dir));
app.get("/{*path}", (_, res) =>
  res.sendFile(resolve(dir, "index.html"), { dotfiles: "allow" }),
);
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  const btn = (name) => p.getByRole("button", { name, exact: true });
  const text = (name) => p.getByText(name, { exact: true });
  await p.goto(base);
  await btn("Create an account").click();
  await p.getByLabel("Name", { exact: true }).fill("Owner");
  await p.getByLabel("Email", { exact: true }).fill(address);
  await p.getByLabel("Password", { exact: true }).fill(randomUUID());
  await btn("Create account").click();
  await btn("My account").click();
  await text("Usage analytics · Off").waitFor();
  assert.equal(await text("Open owner dashboard").count(), 0);
  assert.equal(await Activity.countDocuments(), 0);
  await User.updateOne({ email: address }, { $set: { verified: true } });
  await p.reload();
  await btn("My account").click();
  await text("Usage analytics · Off").click();
  await btn("Allow usage analytics").click();
  await text("Usage analytics · On").waitFor();
  await text("Give product feedback").click();
  await p.getByLabel("Product rating").selectOption("Helpful");
  await text("Feedback updated.").waitFor();
  await text("Open owner dashboard").click();
  await text("Registered").waitFor();
  await text("Helpful").waitFor();
  await p.locator("tr").filter({ hasText: "Home" }).waitFor();
  async function check(active) {
    const response = p.waitForResponse((r) => r.url() === base + "/api/owner");
    await btn("Refresh report").click();
    const report = await (await response).json();
    assert.equal(report.accounts, 2);
    assert.equal(report.daily, active);
    assert.equal(report.weekly, active);
    assert.equal(report.monthly, active);
    await p
      .locator(".pulseStats div")
      .filter({ hasText: "Today" })
      .locator("dd")
      .filter({ hasText: String(active) })
      .waitFor();
  }
  const other = await browser.newContext({ serviceWorkers: "block" });
  const api = other.request;
  const created = await api.post(base + "/api/auth/register", {
    data: {
      name: "Member",
      email: randomUUID() + "@example.invalid",
      password: randomUUID(),
      starter: "small",
    },
  });
  assert.equal(created.status(), 201);
  assert.equal((await api.get(base + "/api/owner")).status(), 403);
  const member = await other.newPage();
  await member.goto(base + "/admin");
  await member.getByRole("button", { name: "Open My account" }).click();
  await member.getByText("Usage analytics · Off").waitFor();
  assert.equal(await member.getByText("Open owner dashboard").count(), 0);
  await check(1);
  await member.getByText("Usage analytics · Off").click();
  await member.getByText("Allow usage analytics").click();
  await member.getByText("Usage analytics · On").waitFor();
  await member.keyboard.press("Escape");
  const observed = member.waitForResponse(
    (r) =>
      r.url() === base + "/api/pulse" &&
      r.request().method() === "POST" &&
      r.status() === 204,
  );
  await member.getByRole("link", { name: "Wardrobe", exact: true }).click();
  await observed;
  await check(2);
  await p.locator("tr").filter({ hasText: "Wardrobe" }).waitFor();
  assert.equal(
    (await api.put(base + "/api/pulse", { data: { enabled: false } })).status(),
    204,
  );
  await check(1);
  await other.close();
  console.log(
    "Second account, dashboard access, refresh, opt-in and opt-out passed",
  );
  await p.evaluate(
    readFileSync(new URL(import.meta.resolve("axe-core/axe.min.js")), "utf8"),
  );
  for (const width of [1280, 360]) {
    await p.setViewportSize({ width, height: 840 });
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
        })
      ).violations.map((v) => [v.id, v.nodes[0].target]),
    );
    console.log("Owner dashboard", width, issues);
    assert.deepEqual(issues, []);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await btn("My account").click();
  await text("Usage analytics · On").click();
  await btn("Turn off and delete activity").click();
  await text("Usage analytics · Off").waitFor();
  assert.equal(await Activity.countDocuments(), 0);
  assert.deepEqual(errors, []);
  console.log("Verified owner, opt-in, feedback and withdrawal passed");
} finally {
  await browser.close();
  server.close();
  await close();
}
