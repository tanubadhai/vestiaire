import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
let site = process.argv[2],
  server,
  db;
const live = !!site;
if (!live) {
  const binary = "C:/Program Files/MongoDB/Server/8.0/bin/mongod.exe";
  db = await MongoMemoryServer.create({
    binary: {
      version: "8.0.13",
      systemBinary:
        process.env.MONGOMS_SYSTEM_BINARY ||
        (existsSync(binary) ? binary : undefined),
    },
  });
  process.env.VERCEL = "1";
  await import("../frontend/src/catalog.js");
  delete process.env.VERCEL;
  const { app } = await import("../backend/app.js");
  await mongoose.connect(db.getUri());
  app.use(express.static("frontend/dist"));
  app.get("/{*path}", (_, res) =>
    res.sendFile(resolve("frontend/dist/index.html"), { dotfiles: "allow" }),
  );
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  site = "http://localhost:" + server.address().port;
}
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext();
const p = await context.newPage();
const cdp = await context.newCDPSession(p);
await cdp.send("WebAuthn.enable");
await cdp.send("WebAuthn.addVirtualAuthenticator", {
  options: {
    protocol: "ctap2",
    transport: "internal",
    hasResidentKey: true,
    hasUserVerification: true,
    isUserVerified: true,
    automaticPresenceSimulation: true,
  },
});
const randomSecret = randomUUID();
const email = randomUUID() + "@example.invalid",
  password = randomUUID(),
  next = randomUUID();
const btn = (name) => p.getByRole("button", { name, exact: true });
const l = (s) => p.locator(s);
const audit = async (tag) => {
  if (live) return;
  await p.evaluate(
    (await import("node:fs")).readFileSync(
      new URL(import.meta.resolve("axe-core/axe.min.js")),
      "utf8",
    ),
  );
  const issues = await p.evaluate(async () =>
    (
      await window.axe.run(document, {
        runOnly: ["wcag2a", "wcag2aa", "wcag21aa"],
      })
    ).violations.map((v) => [v.id, v.nodes.length, v.nodes[0].target]),
  );
  console.log("axe", tag, JSON.stringify(issues));
  if (issues.length) errors.push(tag + " accessibility violations");
};
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", (r) => {
  if (r.status() >= 400 && !r.url().includes("/auth/me"))
    console.log("response", new URL(r.url()).pathname, r.status());
});
p.setDefaultTimeout(18000);
async function login(secret, create = false) {
  await p.goto(site);
  await l(".switchAuth").waitFor();
  if (create) {
    await audit("sign in");
    await l(".switchAuth").click();
    await p.fill("[name=name]", "Sample");
  }
  await l("[name=email]").first().fill(email);
  await l("[name=password]").first().fill(secret);
  await l("form .primary").first().click();
  await l(".cover").waitFor();
}
async function account() {
  await btn("My account").click();
  await l("dialog").waitFor();
}
async function logout() {
  await btn("Sign out").click();
  await l(".switchAuth").waitFor();
}
async function security() {
  await account();
  await p.getByText("Security & recovery", { exact: true }).click();
  await p.getByLabel("Current password", { exact: true }).fill(password);
}
try {
  await login(password, true);
  await audit("home");
  await security();
  await btn("Create recovery code").click();
  let code = await l(".codeBox input").inputValue();
  assert.equal(code.length, 48);
  await btn("I saved my code").click();
  await p.getByLabel("Current password", { exact: true }).fill(password);
  await btn("Add passkey").click();
  await Promise.race([
    btn("Remove passkey").waitFor(),
    p
      .locator("dialog [role=status]")
      .filter({ hasText: /passkey|security/i })
      .waitFor(),
  ]);
  console.log(
    "Enrollment",
    await p.locator("dialog [role=status]").first().innerText(),
  );
  await btn("Remove passkey").waitFor();
  await logout();
  await btn("Use a passkey").click();
  await l(".cover").waitFor();
  console.log("Virtual passkey registration and sign-in OK");
  if (!live) {
    await account();
    await p.getByText("Security & recovery", { exact: true }).click();
    await p.getByText("Change password with passkey", { exact: true }).click();
    await p.getByLabel("New account password").fill(randomSecret);
    await btn("Confirm with passkey").click();
    await l(".switchAuth").waitFor();
    await login(randomSecret);
    await account();
    await p.getByText("Security & recovery", { exact: true }).click();
    await p.getByLabel("Current password", { exact: true }).fill(randomSecret);
    await btn("Create recovery code").click();
    code = await l(".codeBox input").inputValue();
    console.log("Passkey change OK");
  }
  await p.goto(site + "/lookbook");
  await l(".looks button.open").first().waitFor();
  await audit("lookbook");
  await l(".looks button.open").first().click();
  await p.getByText("Share a snapshot").click();
  await audit("publish");
  await btn("Create private link").click();
  const link = await l("details.security input[readonly]").inputValue();
  const viewer = await browser.newPage();
  await viewer.goto(link);
  await viewer.locator(".sharedLook img").waitFor();
  await p.keyboard.press("Escape");
  await account();
  await p.getByText("Shared links (1)").click();
  await Promise.all([
    p.waitForResponse(
      (r) => r.request().method() === "DELETE" && r.status() === 204,
    ),
    btn("Revoke").click(),
  ]);
  await viewer.reload();
  await viewer.getByText(/expired or been revoked/).waitFor();
  await viewer.close();
  console.log("Public snapshot and revocation OK");
  await p.getByText("Community suggestions", { exact: true }).click();
  await Promise.all([
    p.waitForResponse(
      (r) =>
        r.url().endsWith("/community") &&
        r.request().method() === "PUT" &&
        r.ok(),
    ),
    p.getByLabel(/Use my likes/).click(),
  ]);
  await logout();
  await btn("Forgot password?").click();
  await audit("reset");
  await p.getByLabel("Account email").fill(email);
  await p.getByLabel("Recovery code").fill(code);
  await p.getByLabel(/New password/).fill(next);
  await btn("Reset password").click();
  await p.getByText(/Password reset\./).waitFor();
  await login(next);
  await account();
  await p.getByText("Community suggestions", { exact: true }).click();
  await p.getByText(/Waiting for enough/).waitFor();
  await p.getByText("Security & recovery", { exact: true }).click();
  await btn("Add passkey").waitFor();
  console.log("Password recovery, consent persistence OK");
  if (!live) {
    await p.getByText("Offline wardrobe", { exact: true }).click();
    await p.getByLabel("File passphrase").fill(randomSecret);
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      btn("Save encrypted copy").click(),
    ]);
    await audit("account");
    await btn("Download offline app").click();
    await p.getByText(/Ready. Bookmark/).waitFor({ timeout: 90000 });
    await context.setOffline(true);
    await p.goto(site + "/offline");
    await audit("offline");
    await p.getByLabel("Wardrobe file").setInputFiles(await file.path());
    await p.getByLabel("File passphrase").fill(randomSecret);
    await btn("Unlock copy").click();
    await l(".cover").waitFor();
    await p.getByRole("link", { name: "You", exact: true }).click();
    await l(".portraitHero").waitFor();
    await context.setOffline(false);
    console.log("Encrypted offline wardrobe OK");
    for (const [path, sel] of [
      ["/lab", ".orbit"],
      ["/report", ".timeline"],
      ["/dna", ".portraitHero"],
      ["/discover", ".inspiration article"],
    ]) {
      await p.goto(site + path + "?demo=Coquette");
      await l(sel).first().waitFor();
      await p.waitForTimeout(700);
      await audit(path);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await context.setOffline(false);
  if (live) {
    await p.goto(site);
    const cleanup = await p.evaluate(
      async ({ email, password, next }) => {
        let who = await fetch("/api/auth/me");
        if (!who.ok) {
          for (const secret of [next, password]) {
            who = await fetch("/api/auth/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email, password: secret }),
            });
            if (who.ok) break;
          }
        }
        if (!who.ok) return false;
        const user = await who.json();
        if (user.email !== email) return false;
        for (const secret of [next, password]) {
          const result = await fetch("/api/auth/erase", {
            method: "POST",
            headers: {
              "X-Account": user.id,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ password: secret }),
          });
          if (result.status === 204) return true;
        }
        return false;
      },
      { email, password, next },
    );
    console.log("Removed synthetic test user", cleanup);
  }
  console.log("Browser errors", errors);
  await browser.close();
  if (db) {
    server.close();
    await mongoose.disconnect();
    await db.stop();
  }
}
