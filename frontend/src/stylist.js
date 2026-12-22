export const slots = [
  "Top",
  "Bottom",
  "Dress",
  "Outerwear",
  "Shoes",
  "Bag",
  "Jewellery",
  "Accessory",
];
export function slot(g) {
  if (g.category === "Indian wear")
    return /dupatta/i.test(g.name) ? 7 : /kurta|kurti/i.test(g.name) ? 0 : 2;
  return {
    Tops: 0,
    Bottoms: 1,
    Skirts: 1,
    Dresses: 2,
    Outerwear: 3,
    Shoes: 4,
    Bags: 5,
    Jewellery: 6,
    Accessories: 7,
  }[g.category];
}
export const ready = (g) => !g.state || g.state === "Ready";
export const warm = [
  "Oxblood",
  "Tangerine",
  "Burgundy",
  "Brown",
  "Orange",
  "Red",
  "Pink",
  "Yellow",
  "Beige",
  "Chamomile",
  "Gold",
  "Espresso",
  "Butter",
  "Rose",
  "Chocolate",
];
export const neutral = ["Black", "Ivory", "Pearl", "Silver", "Charcoal", "Ink"];
export const harmony = (a, b) =>
  !a ||
  neutral.includes(a) ||
  neutral.includes(b) ||
  warm.includes(a) === warm.includes(b);
export function recommend(
  pool,
  current,
  filters,
  profile,
  neglected,
  recent,
  context = [],
  compatibility = () => 0,
) {
  const candidates = pool.filter(
    (g) =>
      ready(g) &&
      g._id !== current?._id &&
      (!filters.exclude || !recent.has(g._id)),
  );
  const score = (g) =>
    compatibility(g) +
    match(g, context, filters.occasion) +
    Number(profile.includes(g.aesthetic)) * 2 +
    Number(harmony(filters.colour, g.colour)) +
    Number(!!filters.forgotten && neglected.has(g._id)) * 8 +
    ["aesthetic", "season", "occasion", "colour"].reduce(
      (n, k) => n + (filters[k] && g[k] === filters[k] ? 8 : 0),
      0,
    );
  return candidates.map((g) => [score(g), g]).sort(([a], [b]) => b - a)[0]?.[1];
}
export function layout(pieces) {
  const positions = [
    [33, 26, 43, -4],
    [33, 72, 45, 4],
    [33, 50, 66, -4],
    [74, 20, 32, 4],
    [75, 85, 25, -4],
    [76, 55, 30, 5],
    [13, 49, 18, -5],
    [52, 50, 18, 5],
  ];
  if (import.meta.env?.MODE === "cloud") {
    // Reserve a narrow centre column so accents never cover a neckline or hem.
    const drape = /sari|saree/i.test(pieces[7]?.name || "");
    const centre = drape ? 25 : 26;
    const size = drape ? 39 : 42;
    positions[0] = [centre, 25, size, -3];
    positions[1] = [centre, 74, size, 3];
    positions[3] = [77, 19, 31, 4];
    positions[4] = [77, 84, 26, -4];
    positions[5] = [77, 53, 29, 4];
    positions[6] = [53, 29, 14, -4];
    positions[7] = [54, 66, 15, 4];
    if (drape) {
      const rolled = pieces[7].asset === "/retail/117261170.webp";
      positions[7] = [53, 58, rolled ? 26 : 31, rolled ? 106 : 3];
      positions[6] = [52, 21, 15, -4];
    }
    if (pieces[2]) {
      positions[2] = [31, 49, 55, -3];
      positions[6] = [14, 12, 16, -5];
      positions[7] = [46, 88, 18, 4];
    }
    if (!pieces[3]) {
      if (pieces[6]) positions[6] = [77, 18, 20, -5];
      else if (pieces[7] && !drape) positions[7] = [77, 18, 22, 4];
    } else if (!drape && !pieces[2] && !(pieces[6] && pieces[7])) {
      positions[6] = [54.5, 49, 13, -4];
      positions[7] = [54.5, 49, 13, 4];
    }
  }
  return [1, 2, 0, 3, 4, 5, 7, 6]
    .filter((i) => pieces[i])
    .map((i) => {
      const [x, y, size, angle] = positions[i];
      return { garment: pieces[i]._id, x, y, size, angle };
    });
}
const categories =
  (...ids) =>
  (pieces) =>
    ids.every((i) => pieces.some((g) => slot(g) === i));
const colours = (p) => new Set(p.map((g) => g.colour)).size;
const extras = (p) => p.filter((g) => slot(g) > 4).length;
export const challenges = [
  [
    "A night in Paris",
    "Use at most three colours and a bag",
    (p) => colours(p) <= 3 && categories(5)(p),
  ],
  ["Main character Monday", "Wear three accessories", (p) => extras(p) >= 3],
  ["First day at work", "Include a jacket and a bag", categories(3, 5)],
  [
    "Wedding guest",
    "Pair a dress or Indian wear with jewellery",
    (p) =>
      p.some((g) => g.category === "Indian wear" || g.category === "Dresses") &&
      categories(6)(p),
  ],
  [
    "Under ₹5,000",
    "Use priced pieces totalling ₹5,000 or less",
    (p) =>
      p.every((g) => g.price != null) &&
      p.reduce((n, g) => n + g.price, 0) <= 5000,
  ],
  ["Monochrome muse", "Match every colour exactly", (p) => colours(p) === 1],
  [
    "Vintage affair",
    "Use a Vintage piece and jewellery",
    (p) => p.some((g) => g.aesthetic === "Vintage") && categories(6)(p),
  ],
  ["Airport diaries", "Wear separates and a bag", categories(0, 1, 5)],
  [
    "Bollywood night",
    "Wear a dress or Indian wear and two accessories",
    (p) =>
      p.some((g) => g.category === "Indian wear" || g.category === "Dresses") &&
      extras(p) >= 2,
  ],
  ["Café date", "Wear a dress and a bag", categories(2, 5)],
  ["Red carpet", "Choose a dress, jewellery and a bag", categories(2, 5, 6)],
  [
    "Forgotten favourites",
    "Use three pieces absent from saved looks",
    (p, unused) => p.filter((g) => unused.has(g._id)).length >= 3,
  ],
  [
    "Goa getaway",
    "Use two summer pieces",
    (p) => p.filter((g) => g.season === "Summer").length >= 2,
  ],
  [
    "Rainy day romance",
    "Use boots and an outer layer",
    (p) => categories(3)(p) && p.some((g) => /boot/i.test(g.name)),
  ],
  [
    "One top, three ways",
    "Save two other distinct outfits using this top",
    (p, u, looks) =>
      p.some(
        (g) =>
          slot(g) === 0 &&
          new Set([
            ...looks
              .filter((o) => o.items.some((i) => i.garment === g._id))
              .map((o) =>
                o.items
                  .map((i) => i.garment)
                  .sort()
                  .join(),
              ),
            p
              .map((i) => i._id)
              .sort()
              .join(),
          ]).size >= 3,
      ),
  ],
];
export function grade(id, p, unused, outfits) {
  const slotsUsed = p.map(slot);
  return [
    [
      40,
      "Dress or separates",
      slotsUsed.includes(2) || [0, 1].every((i) => slotsUsed.includes(i)),
    ],
    [20, "Footwear", slotsUsed.includes(4)],
    [40, challenges[id][1], challenges[id][2](p, unused, outfits)],
  ];
}
const muted = new Set([
  "Black",
  "White",
  "Grey",
  "Charcoal",
  "Navy",
  "Beige",
  "Cream",
  "Taupe",
  "Tan",
  "Brown",
  "Ivory",
  "Camel",
  "Silver",
  "Gold",
  "Pearl",
]);
export const printed = (g) =>
  /print|stripe|plaid|check|leopard|floral|houndstooth|gingham|sequin|patchwork|graphic/i.test(
    g.name,
  );
const casual = (g) =>
  /trainer|sneaker|high top|backpack|baseball|distressed|ripped|cutoff|sweatshirt|hoodie/i.test(
    g.name,
  );
export const loose = (g) =>
  /wide|relaxed|oversized|slouch|palazzo|full skirt/i.test(g.name);
const family = (c) =>
  ["Rose", "Blush", "Pink", "Burgundy", "Red"].includes(c)
    ? "rose"
    : ["Teal", "Sage", "Green", "Olive", "Mint"].includes(c)
      ? "green"
      : ["Blue", "Navy"].includes(c)
        ? "blue"
        : ["Orange", "Rust", "Yellow", "Bronze"].includes(c)
          ? "warm"
          : c;
export function match(g, pieces, occasion) {
  const others = pieces.filter((p) => p && slot(p) !== slot(g));
  const colours = others.map((p) => family(p.colour));
  const accents = new Set(
    others.filter((p) => !muted.has(p.colour)).map((p) => family(p.colour)),
  );
  let score = colours.includes(family(g.colour))
    ? 5
    : muted.has(g.colour)
      ? 2
      : accents.size
        ? -10
        : 0;
  if (printed(g) && others.some(printed)) score -= 14;
  if (loose(g) && others.some(loose)) score -= 7;
  if (casual(g) && ["Work", "Wedding", "Dinner"].includes(occasion))
    score -= 14;
  if (
    /heel|stiletto|pump/i.test(g.name) &&
    ["Travel", "College"].includes(occasion)
  )
    score -= 9;
  if (
    ["Dinner", "Wedding"].includes(occasion) &&
    /shades|frames|aviators|cap|bucket hat|beanie|snood|sun hat|backpack|shopper/i.test(
      g.name,
    )
  )
    score -= 35;
  if (
    slot(g) === 6 &&
    /necklace|collar|choker/i.test(g.name) &&
    others.some((p) =>
      /halter|turtleneck|one shoulder|sequin|mock neck/i.test(p.name),
    )
  )
    score -= 18;
  if (g.occasion === occasion) score += 3;
  if (g.brand) score++;
  return score;
}
