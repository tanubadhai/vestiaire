import express from "express";
import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const production = process.env.CHECK_LIVE === "1";
const axeSource = readFileSync(
  new URL(import.meta.resolve("axe-core/axe.min.js")),
  "utf8",
);
const app = express();
app.use(express.static("frontend/dist"));
app.get("/{*path}", (_, r) =>
  r.sendFile(resolve("frontend/dist/index.html"), { dotfiles: "allow" }),
);
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const browser = await chromium.launch({ channel: "chrome" });
const paths =
  process.argv.length > 2
    ? process.argv.slice(2)
    : "home discover lab dna report value boutique swipe week edits archive journal wishlist travel capsule issues mirror boards dress challenges quiz wardrobe studio lookbook calendar insights".split(
        " ",
      );
let failures = 0;
try {
  for (const width of [1280, 360]) {
    const p = await browser.newPage({
      viewport: { width, height: 850 },
      serviceWorkers: "block",
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => {
      console.log(e.message);
      failures++;
    });
    const base = production
      ? "https://vestiaire-studio-jade.vercel.app"
      : "http://127.0.0.1:" + server.address().port;
    const screens = production
      ? ["login", "recover", "register", "offline", "shared", ...paths]
      : paths;
    for (const path of screens) {
      const entry = ["login", "recover", "register"].includes(path);
      if (["offline", "shared"].includes(path)) {
        await p.goto(base + "/" + path);
        await p.locator("main h1").waitFor();
      } else if (entry) {
        if (path === "login") {
          const page = await p.goto(base);
          const headers = page.headers();
          for (const key of [
            "content-security-policy",
            "strict-transport-security",
            "referrer-policy",
            "permissions-policy",
            "x-content-type-options",
            "x-frame-options",
          ])
            console.log(key, headers[key]);
          await p
            .getByRole("button", { name: "Sign in", exact: true })
            .waitFor();
          assert.equal(headers["x-frame-options"], "DENY");
          assert.match(
            headers["content-security-policy"],
            /frame-ancestors 'none'/,
          );
          assert.match(headers["strict-transport-security"], /max-age=[1-9]/);
          assert.equal(headers["cross-origin-resource-policy"], "same-origin");
          assert.equal(headers["cross-origin-opener-policy"], "same-origin");
          assert.equal(headers["x-content-type-options"], "nosniff");
          if (width === 1280) {
            for (const route of ["auth/me", "preferences", "ops/health"]) {
              const r = await p.request.get(base + "/api/" + route);
              assert.equal(r.status(), 401);
              assert.match(r.headers()["cache-control"], /no-store/);
              console.log(route, "signed out: 401, no-store");
            }
          }
          await p.getByLabel("Password", { exact: true }).focus();
          await p.keyboard.press("Tab");
          assert.equal(
            await p.evaluate(() =>
              document.activeElement.getAttribute("aria-label"),
            ),
            "Show password",
          );
        }
        if (path === "recover") {
          await p.getByText("Forgot password?").click();
          await p.getByText("Email a reset code").waitFor();
        }
        if (path === "register") {
          await p.getByText("Create an account", { exact: true }).click();
          const analytics = p.getByRole("checkbox", {
            name: "Share usage analytics",
          });
          assert.equal(await analytics.isChecked(), true);
          await analytics.focus();
          await p.keyboard.press("Space");
          assert.equal(await analytics.isChecked(), false);
          console.log(width, "signup default and keyboard opt-out passed");
        }
      } else {
        await p.goto(
          base + "/" + (path === "home" ? "" : path) + "?demo=Coquette",
          { waitUntil: "domcontentloaded" },
        );
        await p.locator(".avatar").waitFor();
        await p.waitForTimeout(230);
      }
      if (width === 360)
        await p.evaluate(
          () => (document.documentElement.dataset.theme = "dark"),
        );
      if (path === "home") {
        await p.keyboard.press("Tab");
        assert.equal(
          await p.evaluate(() => document.activeElement.textContent),
          "Skip to main content",
        );
        await p.keyboard.press("Enter");
        assert.equal(
          await p.evaluate(() => document.activeElement.id),
          "content",
        );
      }
      if (path === "home") {
        const trigger = p.locator(".avatar");
        await trigger.focus();
        await p.keyboard.press("Enter");
        await p.getByRole("dialog").waitFor();
        await p.keyboard.press("Escape");
        await p.getByRole("dialog").waitFor({ state: "detached" });
        assert.ok(
          await trigger.evaluate((el) => document.activeElement === el),
        );
      }
      await p.evaluate(axeSource);
      const issues = await p.evaluate(async () => {
        const out = (
          await window.axe.run(document, {
            runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
          })
        ).violations.map((v) => [
          v.id,
          v.nodes.length,
          v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
        ]);
        if (document.documentElement.scrollWidth > innerWidth + 1)
          out.push(["overflow", document.documentElement.scrollWidth]);
        return out;
      });
      if (issues.length) failures++;
      console.log(width, path, JSON.stringify(issues));
    }
    await p.close();
  }
  assert.equal(failures, 0);
} finally {
  await browser.close();
  server.close();
}
