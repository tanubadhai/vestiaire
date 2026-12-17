import { Garment, Outfit } from "./models.js";
const pieces = [
  ["Leather Bomber", "Outerwear", "Chocolate", "Autumn", "Vintage"],
  ["Cable Knit Sweater", "Tops", "Ivory", "Winter", "Classic"],
  ["Structured Tote", "Accessories", "Burgundy", "All seasons", "Classic"],
  ["Wide-Leg Jeans", "Bottoms", "Denim", "All seasons", "Relaxed"],
  ["Striped Oxford", "Tops", "Sky blue", "Spring", "Preppy"],
  ["Ballet Flats", "Shoes", "Black", "Spring", "Classic"],
  ["Silk Slip Dress", "Dresses", "Butter", "Summer", "Minimal"],
  ["Tailored Blazer", "Outerwear", "Charcoal", "Winter", "Minimal"],
  ["Pleated Midi Skirt", "Bottoms", "Olive", "Autumn", "Vintage"],
];
export async function seed() {
  const existing = await Garment.find().sort({ asset: 1 });
  if (
    existing.length &&
    (existing.length !== pieces.length ||
      existing.some((v, i) => v.asset !== "/pieces/" + i + ".webp") ||
      (await Outfit.exists({})))
  )
    return;
  const g = existing;
  if (!existing.length)
    for (const [
      i,
      [name, category, colour, season, aesthetic],
    ] of pieces.entries())
      g.push(
        await Garment.create({
          name,
          category,
          colour,
          season,
          aesthetic,
          asset: "/pieces/" + i + ".webp",
          favorite: [0, 2, 6].includes(i),
        }),
      );
  for (const [name, occasion, aesthetic, layout] of [
    [
      "Sunday in the city",
      "Weekend",
      "Vintage",
      [
        [3, 62, 55, 78, 6],
        [0, 33, 32, 53, -7],
        [2, 28, 74, 29, -9],
      ],
    ],
    [
      "After hours",
      "Dinner",
      "Minimal",
      [
        [6, 58, 48, 88, 8],
        [7, 32, 34, 53, -9],
        [5, 29, 79, 30, 0],
      ],
    ],
    [
      "A slow morning",
      "Weekend",
      "Classic",
      [
        [8, 56, 64, 63, 6],
        [1, 38, 29, 49, -5],
        [2, 25, 72, 31, 5],
      ],
    ],
  ]) {
    await Outfit.create({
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
