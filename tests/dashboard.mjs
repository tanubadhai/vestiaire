// Local integration test only. Never connect the fixture to an external database.
import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import express from "express";
import { resolve } from "node:path";
import { connect } from "../backend/database.js";

const close = await connect(true);
const address = randomUUID() + "@example.invalid";
process.env.VESTIAIRE_OWNER_EMAIL = address;
process.env.BREVO_API_KEY = "mock-only";
process.env.VESTIAIRE_FROM = address;
let sent;
globalThis.fetch = async (url, options) => {
  const json = async () => {
    if (url === "https://api.brevo.com/v3/account")
      return { plan: [{ type: "free", credits: 5 }] };
    if (url === "https://api.brevo.com/v3/senders")
      return { senders: [{ email: address, active: true }] };
    assert.equal(url, "https://api.brevo.com/v3/smtp/email");
    sent = JSON.parse(options.body).textContent;
    return { messageId: "mock" };
  };
  return { ok: true, json };
};
const { app } = await import("../backend/app.js");
const { Activity } = await import("../backend/pulse.js");
const password = randomUUID();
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
  await p.getByLabel("Password", { exact: true }).fill(password);
  const checkbox = p.getByRole("checkbox", { name: "Share usage analytics" });
  assert.equal(await checkbox.isChecked(), true);
  await checkbox.uncheck();
  await btn("Create account").click();
  await btn("My account").click();
  await text("Usage analytics · Off").waitFor();
  assert.equal(await text("Open owner dashboard").count(), 0);
  assert.equal(await Activity.countDocuments(), 0);
  await text("Security & recovery").click();
  await p.getByLabel("Vestiaire password", { exact: true }).fill(password);
  await btn("Send verification code").click();
  await text("Enter your email code").waitFor();
  assert.equal(
    await p.getByLabel("Vestiaire password", { exact: true }).count(),
    0,
  );
  const field = p.getByLabel("Email verification code", { exact: true });
  await field.evaluate((el, body) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", body);
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, sent);
  assert.equal((await field.inputValue()).length, 12);
  await btn("Verify email").click();
  await text("Email verified").waitFor();
  await text("Open owner dashboard").waitFor();
  await text("Security & recovery").click();
  console.log(
    "Verified via mock email paste without entering the password twice",
  );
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
  await member.getByText("Usage analytics · On").waitFor();
  assert.equal(await member.getByText("Open owner dashboard").count(), 0);
  await check(1);
  assert.equal(
    (await (await api.get(base + "/api/pulse")).json()).trends,
    false,
  );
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
  await member.reload();
  await member.getByRole("button", { name: "My account" }).click();
  await member.getByText("Usage analytics · Off").waitFor();
  await check(1);
  const { User } = await import("../backend/auth.js");
  const memberId = (await created.json()).id;
  await User.updateOne(
    { _id: memberId },
    { $unset: { analytics: 1, analyticsNoticeSeen: 1, catalogueTrends: 1 } },
  );
  await member.reload();
  await member.getByText("Usage analytics are now on by default").waitFor();
  await member
    .getByRole("button", { name: "Turn off and delete activity" })
    .click();
  await member
    .getByText("Usage analytics are now on by default")
    .waitFor({ state: "detached" });
  assert.equal(
    (await (await api.get(base + "/api/pulse")).json()).enabled,
    false,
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
