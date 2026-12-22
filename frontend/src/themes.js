import { records } from "./catalog.js";
import { edits } from "./edits.js";
import { slot } from "./stylist.js";
const profiles = new Map();
const pairs = new Map();
{
  for (const { style, ids } of edits) {
    if (!profiles.has(style)) {
      profiles.set(style, new Map());
      pairs.set(style, new Set());
    }
    const assets = ids.map((id) => "/retail/" + id + ".webp");
    for (const asset of assets) {
      const item = records.get(asset);
      profiles
        .get(style)
        .set(asset, { label: item.type, weight: slot(item) < 4 ? 3 : 1 });
      for (const other of assets)
        if (asset !== other) pairs.get(style).add(asset + "|" + other);
    }
  }
}
export const themes = [...profiles.keys()];
export function feature(g, style) {
  if (!style || !g) return;
  return (
    profiles.get(style)?.get(g.asset) ??
    (!g.asset && g.aesthetic?.trim().toLowerCase() === style.toLowerCase()
      ? { label: "Your tag", weight: 1 }
      : undefined)
  );
}
export function themeScore(pieces, style) {
  const selected = pieces.filter(Boolean);
  const matches = selected.map((g) => feature(g, style));
  if (!matches.length || matches.some((m) => !m)) return 0;
  {
    // Keep the top and bottom compatible. Score the other category pairs
    // by how often the combination is supported in the selected direction.
    const known = selected.filter((g) => g.asset);
    const paired = (a, b) => pairs.get(style)?.has(a.asset + "|" + b.asset);
    const top = known.find((g) => slot(g) === 0),
      bottom = known.find((g) => slot(g) === 1);
    if (top && bottom && !paired(top, bottom)) return 0;
    let total = 0,
      supported = 0;
    for (const [i, g] of known.entries())
      for (const other of known.slice(i + 1)) {
        total++;
        if (paired(g, other)) supported++;
      }
    return 1 + (total ? (6 * supported) / total : 0);
  }
}
export function byTheme(rows, style) {
  if (!style) return rows;
  return rows
    .filter((g) => feature(g, style))
    .sort(
      (a, b) =>
        feature(b, style).weight - feature(a, style).weight ||
        slot(a) - slot(b) ||
        a.name.localeCompare(b.name),
    );
}
export function swapOptions(pool, pieces, index, style) {
  if (!style) return pool;
  return byTheme(pool, style).filter((g) => {
    const next = [...pieces];
    if (index === 2) next[0] = next[1] = null;
    if (index < 2) next[2] = null;
    next[index] = g;
    return (!next[2] && (!next[0] || !next[1])) || themeScore(next, style) > 0;
  });
}
// Greedy relevance/diversity ranking. Compare garments, not shared jewellery.
// Keep the strongest look first, then favor variety within the next screen.
export function diverseLooks(looks) {
  const pending = [...looks],
    result = [];
  while (pending.length) {
    const recent = result.slice(-3);
    const value = (look) =>
      look.fit -
      recent.reduce(
        (penalty, prev) =>
          penalty +
          look.clothing.reduce(
            (n, id) => n + (prev.clothing.includes(id) ? 2 : 0),
            0,
          ),
        0,
      );
    let best = 0;
    for (let i = 1; i < pending.length; i++)
      if (value(pending[i]) > value(pending[best])) best = i;
    result.push(...pending.splice(best, 1));
  }
  return result;
}
