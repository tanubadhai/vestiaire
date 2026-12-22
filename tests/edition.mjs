import { chromium } from "playwright";
import assert from "node:assert/strict";
const live = process.argv[2],
  root = live || "http://localhost:4173";
const b = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
});
const errors = [];
try {
  for (const width of [1360, 390]) {
    const p = await b.newPage({
      viewport: { width, height: 850 },
      reducedMotion: width === 390 ? "reduce" : "no-preference",
      serviceWorkers: live ? "allow" : "block",
    });
    p.setDefaultTimeout(8500);
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("request", (r) => {
      if (r.url().includes("/api/")) errors.push("unexpected demo request");
    });
    if (!live)
      await p.route(root + "/**", (route) => {
        const path = new URL(route.request().url()).pathname;
        return route.fulfill({
          path: "frontend/dist" + (path.includes(".") ? path : "/index.html"),
        });
      });
    const l = (s) => p.locator(s);
    const btn = (name) => p.getByRole("button", { name, exact: true });
    async function go(path, selector) {
      await p.goto(root + path + "?demo=Coquette", {
        waitUntil: "domcontentloaded",
      });
      await l(selector).first().waitFor();
      await p.waitForTimeout(650);
      console.log(
        width,
        path,
        await p.evaluate(() => document.documentElement.scrollWidth),
      );
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        )
      )
        errors.push("overflow " + path + width);
      if (["/", "/lab"].includes(path))
        await p.screenshot({
          path: ".local/v3" + width + path.slice(1) + ".jpg",
          quality: 70,
        });
    }
    await go("/", ".cover");
    await go("/dna", ".portraitHero h2");
    assert.equal(await l(".portraitHero h2").innerText(), "Coquette");
    await go("/report", ".timeline button");
    await l(".timeline button[data-worn=true]").first().click();
    await go("/lab", ".orbit button");
    await l(".orbit button").first().click();
    await l(".labPrice input").first().fill("300");
    assert((await l(".lab h3").first().innerText()).includes("20"));
    await go("/week", ".weekGrid article");
    await p.getByLabel("Plan length").selectOption("1");
    await btn("Save dates and pack").click();
    await p.getByText("Packing list saved in Travel.").waitFor();
    if (process.env.CAPTURE_DEMO && width === 1360 && !live) {
      for (const [path, selector, name] of [
        ["/", ".cover", "home"],
        ["/dna", ".portraitHero", "dna"],
      ]) {
        await go(path, selector);
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({
          path: "docs/screens/live-" + name + ".png",
          animations: "disabled",
        });
      }
    }
    await go("/discover", ".inspiration article");
    await btn("Share").first().click();
    assert(
      (await p.getByLabel("Share link").inputValue()).includes("similar="),
    );
    await go("/swipe", ".swipeBoard");
    for (let i = 0; i < 10; i++) await btn(i % 2 ? "Like" : "Dislike").click();
    await btn("Explore").click();
    await l("dialog a[href='/lab']").click();
    await l(".metrics").waitFor();
    console.log(await l(".metrics").innerText());
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
