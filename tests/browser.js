import { chromium } from "playwright";
import express from "express";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { app } from "../backend/app.js";
import { connect } from "../backend/database.js";
import { seed } from "../backend/seed.js";
const close = await connect(true);
app.use(express.static("frontend/dist"));
app.get("/{*path}", (req, res) =>
  res.sendFile(resolve("frontend/dist/index.html")),
);
const server = app.listen(0, "127.0.0.1");
let browser;
try {
  await seed();
  browser = await chromium.launch({ channel: "chrome" });
  const url = "http://127.0.0.1:" + server.address().port;
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  p.setDefaultTimeout(6000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const snap = async (name) => {
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => i.decode()));
    });
    await p.screenshot({
      path: "docs/screens/" + name + ".png",
      fullPage: true,
    });
  };
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 900 });
    for (const page of [
      "wardrobe",
      "studio",
      "lookbook",
      "calendar",
      "insights",
    ]) {
      await p.goto(url + (page === "wardrobe" ? "/" : "/" + page));
      await p.waitForSelector("h1");
      if (page === "studio") {
        await p.locator(".tray button").first().click();
      }
      if (page === "calendar" && width === 1440) {
        await p.locator("select").selectOption({ index: 1 });
        await p.waitForSelector("article");
      }
      await snap(page + width);
      assert(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
        page + width,
      );
    }
  }
  await p.goto(url);
  await click("Tops");
  assert.equal(await p.locator("article").count(), 2);
  await click("All pieces");
  await click("Search wardrobe");
  await p.getByLabel("Search pieces").fill("jeans");
  assert.equal(await p.locator("article").count(), 1);
  await click("Clear all");
  await click("Filters");
  await p.getByLabel("colour", { exact: true }).selectOption("Ivory");
  assert.equal(await p.locator("article").count(), 1);
  await click("Clear all");
  await click("Favourite Leather Bomber");
  await p
    .locator(
      'button[aria-label="Favourite Leather Bomber"][aria-pressed=false]',
    )
    .waitFor();
  await p.getByLabel("Favourite pieces").click();
  assert.equal(await p.locator("article").count(), 2);
  await click("Clear all");
  await click("Compact grid");
  await click("Large grid");
  await click("Add piece");
  await p.locator("[type=file]").setInputFiles("frontend/public/pieces/0.webp");
  await p.locator("[name=name]").fill("Test coat");
  await p.locator("[name=colour]").fill("Tan");
  await click("Save piece");
  await p.getByText("Test coat", { exact: true }).click();
  await p.locator("[name=name]").fill("Updated coat");
  await click("Save piece");
  await p.getByText("Updated coat", { exact: true }).click();
  p.on("dialog", (d) => d.accept());
  await click("Delete piece");
  await p.waitForSelector("dialog", { state: "detached" });
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto(url + "/studio");
  const tray = p.locator(".tray button");
  await tray.first().dragTo(p.locator(".board"));
  const layer = p.locator(".layer").first();
  await layer.waitFor();
  const r = await layer.boundingBox();
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width / 2 + 40, r.y + r.height / 2 + 10, {
    steps: 5,
  });
  await p.mouse.up();
  assert(parseFloat(await layer.evaluate((el) => el.style.left)) > 52);
  await layer.press("ArrowRight");
  await tray.nth(1).click();
  await click("Send to back");
  await click("Bring to front");
  await click("Remove layer");
  await click("Undo");
  await p.locator("[type=range]").first().press("ArrowRight");
  await p.locator("[type=range]").last().press("ArrowRight");
  await p.locator("[name=name]").fill("Test look");
  await click("Save look");
  await p.getByText("Test look", { exact: true }).click();
  await p.getByText("Edit look").click();
  await p.reload();
  await p.waitForSelector(".layer");
  assert.equal(await p.locator(".layer").count(), 2);
  assert.equal(
    await p
      .locator(".layer")
      .last()
      .evaluate((el) => el.style.width),
    "43%",
  );
  await click("Reset");
  await click("Undo");
  await click("Save look");
  await click("Favourite Test look");
  await p
    .locator('button[aria-label="Favourite Test look"][aria-pressed=true]')
    .waitFor();
  await click("Favourites");
  assert.equal(await p.locator("article").count(), 1);
  await click("Favourites");
  await p.getByLabel("occasion").selectOption("Dinner");
  assert.equal(await p.locator("article").count(), 1);
  await p.getByLabel("occasion").selectOption("");
  await p.getByLabel("aesthetic").selectOption("Classic");
  assert.equal(await p.locator("article").count(), 1);
  await p.getByLabel("aesthetic").selectOption("");
  await p.getByText("Test look", { exact: true }).click();
  await click("Delete look");
  await p.waitForSelector("dialog", { state: "detached" });
  assert.deepEqual(errors, []);
  console.log("Browser flows passed");
} finally {
  await browser?.close();
  server.close();
  await close();
}
