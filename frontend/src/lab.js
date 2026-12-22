import { match, slot } from "./stylist.js";
import { affinity, taste } from "./recommendations.js";
import { tally } from "./signals.js";

export function fitScore(pieces, occasion) {
  const group = pieces.filter(Boolean);
  if (group.length < 2) return null;
  const context = occasion || tally(group.map((g) => g.occasion))[0]?.[0];
  const points = group.map((g) => match(g, group, context));
  return {
    score: Math.min(
      100,
      Math.max(
        0,
        Math.round(72 + (points.reduce((a, b) => a + b, 0) * 3) / group.length),
      ),
    ),
    context,
    weak:
      Math.min(...points) < 0
        ? group[points.indexOf(Math.min(...points))].name
        : null,
  };
}
export function buying(g, owned, rows) {
  const matches = owned.filter(
    (p) =>
      p._id !== g._id && p.category === g.category && p.colour === g.colour,
  );
  const combos = new Map();
  for (const r of rows) {
    const i = slot(g),
      original = r.pieces[i];
    if (!original || original.category !== g.category) continue;
    const parts = r.pieces.map((p, j) => (j === i ? g : p)).filter(Boolean);
    if (
      !parts.every((p) => p === g || p.owned) ||
      match(g, parts, r.edit.occasion) < 0
    )
      continue;
    combos.set(
      parts
        .map((p) => p._id)
        .sort()
        .join(","),
      r,
    );
  }
  return { matches, looks: [...combos.values()] };
}
// Score only the most recent rated candidates. Never train on their labels or on later diary activity.
export function benchmark(garments, rows, ratings = []) {
  const lookup = new Map(rows.map((r) => [r.edit.name, r]));
  const votes = ratings
    .filter((v) => v.vote !== "skip" && !v.reason && lookup.has(v.name))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (votes.length < 10) return null;
  const test = votes.slice(-5),
    train = votes.slice(0, -5);
  const model = taste({
    garments: garments.map((g) => ({ ...g, favorite: false })),
    preferences: { ratings: train },
  });
  const scored = test
    .map((v) => {
      const r = lookup.get(v.name);
      return {
        y: Number(v.vote === "like"),
        s: affinity(model, r.edit, r.pieces),
      };
    })
    .sort((a, b) => b.s - a.s);
  const n = scored.reduce((s, r) => s + r.y, 0);
  const dcg = (arr) =>
    arr.slice(0, 3).reduce((s, r, i) => s + r.y / Math.log2(i + 2), 0);
  const hits = scored.slice(0, 3).reduce((s, r) => s + r.y, 0);
  return {
    training: train.length,
    precision: hits / 3,
    recall: n ? hits / n : null,
    ndcg: n ? dcg(scored) / dcg([...scored].sort((a, b) => b.y - a.y)) : null,
    random: n / 5,
  };
}
export function grams(g) {
  return g.weight ?? ([200, 420, 350, 650, 700, 400, 65, 100][slot(g)] || 200);
}
export function packed(rows) {
  const pieces = [
    ...new Set(rows.flatMap((r) => r?.pieces.filter(Boolean) || [])),
  ];
  return {
    total: pieces.reduce((s, g) => s + grams(g), 0),
    estimated: pieces.filter((g) => g.weight == null).length,
  };
}
