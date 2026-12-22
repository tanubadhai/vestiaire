import { expect, it } from "vitest";
import sharp from "sharp";
import collection from "../frontend/src/publicCollection.json" with { type: "json" };

function image(index) {
  return sharp("frontend/open/retail/" + collection[index].id + ".webp");
}

it("keeps the faded denim intact and removes the scene around the bag", async () => {
  const alpha = async (index) =>
    image(index)
      .resize(100, 100, { fit: "fill" })
      .ensureAlpha()
      .extractChannel(3)
      .raw()
      .toBuffer();
  const jeans = await alpha(3);
  const bag = await alpha(2);
  // Sample both legs, including the light washes that the original mask erased.
  for (let y = 15; y < 91; y++) {
    for (const x of [31, 72]) expect(jeans[y * 100 + x]).toBeGreaterThan(240);
  }
  expect(jeans[8050]).toBe(0);
  expect(bag[5050]).toBe(255);
  expect(bag[0]).toBe(0);
  expect(bag[9999]).toBe(0);
});

it("removes the measuring tape beside the speckled tee without removing its body", async () => {
  const mask = await image(29)
    .resize(100, 100, { fit: "fill" })
    .extractChannel(3)
    .raw()
    .toBuffer();
  expect(mask[6510]).toBe(0);
  expect(mask[6550]).toBe(255);
});

it("ships a readable public photo with transparency for every wardrobe entry", async () => {
  expect(collection).toHaveLength(450);
  for (let i = 0; i < collection.length; i++) {
    const data = await image(i)
      .resize(32, 32, { fit: "fill" })
      .ensureAlpha()
      .extractChannel(3)
      .raw()
      .toBuffer();
    expect(Math.min(...data), collection[i].id).toBeLessThan(128);
    expect(Math.max(...data), collection[i].id).toBeGreaterThan(128);
  }
}, 30000);
