import { catalog } from "../frontend/src/catalog.js";
import { Garment, Outfit } from "./models.js";
const originals = new Map(catalog.map((g) => [g.asset, g]));
export function expand(row) {
  const base = originals.get(row.asset);
  return base ? { ...base, ...row } : row;
}
export async function seed(owner, extended = true, includeExisting = false) {
  if (!owner) throw Error("An account is required.");
  if (
    !includeExisting &&
    ((await Garment.exists({ owner })) || (await Outfit.exists({ owner })))
  )
    return;
  const g = await Garment.insertMany(
    (extended ? catalog : catalog.slice(0, 9)).map(
      ({ asset, name, aesthetic, favorite, ...rest }) => ({
        asset,
        name,
        aesthetic,
        favorite,
        owner,
        ...(process.env.VERCEL === "1" ? {} : rest),
      }),
    ),
  );
  for (const [name, occasion, aesthetic, layout] of [
    [
      "Off-duty denim",
      "Weekend",
      "Vintage",
      [
        [3, 68, 49, 76, 5],
        [0, 30, 31, 49, -6],
        [2, 26, 73, 33, 6],
        [4, 48, 32, 26, 5],
      ],
    ],
    [
      "After hours",
      "Dinner",
      "Minimal",
      [
        [6, 65, 49, 80, 4],
        [7, 26, 30, 42, -7],
        [5, 29, 79, 30, 0],
      ],
    ],
    [
      "Blush hour",
      "Weekend",
      "Classic",
      [
        [8, 63, 55, 69, 6],
        [4, 30, 27, 46, -5],
        [2, 20, 71, 32, 5],
        [5, 82, 83, 26, -9],
      ],
    ],
  ]) {
    await Outfit.create({
      owner,
      name,
      occasion,
      aesthetic,
      items: layout.map(([i, x, y, size, angle]) => ({
        garment: g[i]._id,
        x,
        y,
        size,
        angle,
      })),
    });
  }
}
