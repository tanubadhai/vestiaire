import { transactions, associations, bestPair, train } from "./signals.js";
import { slot, ready } from "./stylist.js";
import { edits } from "./edits.js";
import { themeScore } from "./themes.js";

export function vector(pieces, style, occasion) {
  const values = new Map();
  function add(key, w) {
    values.set(key, (values.get(key) || 0) + w);
  }
  if (style) add("style/" + style, 3);
  if (occasion) add("occasion/" + occasion, 1);
  for (const g of pieces.filter(Boolean)) {
    const weight = slot(g) < 4 ? 1 : 0.5;
    if (g.colour) add("colour/" + g.colour.toLowerCase(), weight);
    if (g.subcategory) add(slot(g) + "/" + g.subcategory.toLowerCase(), weight);
    if (g.aesthetic) add("style/" + g.aesthetic, weight * 0.45);
  }
  return values;
}
export function cosine(a, b) {
  let dot = 0,
    x = 0,
    y = 0;
  for (const [key, value] of a) {
    dot += value * (b.get(key) || 0);
    x += value * value;
  }
  for (const value of b.values()) y += value * value;
  return x && y ? dot / Math.sqrt(x * y) : 0;
}
export function taste(
  { garments, outfits = [], preferences = {}, notes = [], community },
  today,
) {
  const assets = new Map(garments.map((g) => [g.asset, g])),
    byId = new Map(garments.map((g) => [g._id, g]));
  const samples = [];
  const events = transactions(garments, notes, today, outfits);
  const weights = new Map(),
    hidden = new Set(),
    liked = new Set();
  function learn(v, n) {
    for (const [key, value] of v)
      weights.set(key, (weights.get(key) || 0) + value * n);
  }
  for (const g of garments) if (g.favorite) learn(vector([g]), 0.6);
  for (const o of outfits)
    learn(
      vector(
        o.items.map((i) => byId.get(i.garment)),
        o.aesthetic,
        o.occasion,
      ),
      o.favorite ? 1.2 : 0.25,
    );
  for (const entry of events.slice(-20)) {
    const age = today
      ? Math.max(0, Date.parse(today) - Date.parse(entry.date)) / 86400000
      : 0;
    learn(vector(entry.pieces, entry.style), 0.35 * 2 ** (-age / 60));
  }
  for (const vote of preferences.ratings || []) {
    const edit = edits.find((e) => e.name === vote.name);
    if (!edit) continue;
    if (vote.vote === "skip") {
      if (today === vote.date) hidden.add(edit.name);
      continue;
    }
    if (vote.vote === "dislike") hidden.add(edit.name);
    else liked.add(edit.name);
    const v = vector(
      edit.ids.map((id) => assets.get("/retail/" + id + ".webp")),
      edit.style,
      edit.occasion,
    );
    if (!vote.reason) samples.push({ v, y: Number(vote.vote === "like") });
    if (vote.reason === "Weather") continue;
    if (vote.reason) {
      for (const k of v.keys()) {
        const keep =
          vote.reason === "Fit"
            ? /^\d+\//.test(k)
            : k.startsWith(vote.reason.toLowerCase() + "/");
        if (!keep) v.delete(k);
      }
    }
    learn(v, vote.vote === "like" ? 2 : -0.8);
  }
  for (const name of new Set((preferences.pins || []).map((p) => p.name))) {
    const edit = edits.find((e) => e.name === name);
    if (edit && !hidden.has(name))
      learn(
        vector(
          edit.ids.map((id) => assets.get("/retail/" + id + ".webp")),
          edit.style,
          edit.occasion,
        ),
        0.65,
      );
  }
  return {
    weights,
    community: new Set(community?.enabled ? community.picks : []),
    hidden,
    liked,
    predict: train(samples),
    rules: associations(events),
  };
}
export function affinity(model, edit, pieces) {
  if (!model) return 0;
  const v = vector(pieces, edit.style, edit.occasion);
  const pair = bestPair(pieces, model.rules);
  return (
    cosine(model.weights, v) +
    (model.community?.has(edit.name) ? 0.22 : 0) +
    (model.predict ? (model.predict(v) - 0.5) * 0.65 : 0) +
    (pair ? Math.min(0.25, (pair.lift - 1) * 0.1) : 0) +
    (model.liked.has(edit.name) ? 0.5 : 0)
  );
}
// Maximal marginal relevance. Shared base garments matter more than accessories.
export function diversify(rows, locked = new Set()) {
  const pending = rows.map((row) => ({
    ...row,
    similarity: 0,
    base: row.pieces
      .slice(0, 4)
      .filter((g) => g && !locked.has(g._id))
      .map((g) => g._id),
  }));
  const result = [];
  while (pending.length) {
    const value = (r) => r.score - 4 * r.similarity;
    let best = 0;
    for (let i = 1; i < pending.length; i++)
      if (value(pending[i]) > value(pending[best])) best = i;
    const chosen = pending.splice(best, 1)[0];
    result.push(chosen);
    for (const other of pending) {
      const common = chosen.base.filter((id) => other.base.includes(id)).length;
      const overlap =
        common / Math.max(1, other.base.length + chosen.base.length - common);
      other.similarity = Math.max(
        other.similarity,
        overlap * 0.8 + Number(chosen.edit.style === other.edit.style) * 0.2,
      );
    }
  }
  return result;
}
export function recreate(look, garments) {
  const used = new Set();
  return look.pieces.map((g, i) => {
    if (!g) return null;
    const options = garments.filter(
      (p) => ready(p) && !p.asset && slot(p) === i && !used.has(p._id),
    );
    const score = (p) =>
      Number(p.colour.toLowerCase() === g.colour.toLowerCase()) * 4 +
      Number(p.category === g.category) * 2 +
      Number(p.subcategory && p.subcategory === g.subcategory) * 4 +
      Number(
        p.aesthetic === look.edit.style ||
          (p.aesthetic && p.aesthetic === g.aesthetic),
      ) *
        3;
    const pick = options.sort((a, b) => score(b) - score(a))[0];
    if (!pick || score(pick) < 4) return g;
    used.add(pick._id);
    return pick;
  });
}
export function alternatives(row, rows) {
  const base = row.pieces.slice(0, 4).filter(Boolean);
  return rows
    .filter((other) => other.edit.name !== row.edit.name)
    .map((other) => ({
      ...other,
      closeness:
        other.pieces.filter((g) => g && base.includes(g)).length * 4 +
        Number(row.edit.style === other.edit.style) * 3 +
        Number(row.edit.occasion === other.edit.occasion),
    }))
    .sort((a, b) => b.closeness - a.closeness)
    .slice(0, 3);
}
export function why(row, model) {
  if (model.community?.has(row.edit.name))
    return "Liked by people with similar taste.";
  const pieces = row.pieces.filter(Boolean),
    fav = pieces.find((g) => g.favorite);
  if (model.liked.has(row.edit.name)) return "You liked this look.";
  const pair = bestPair(pieces, model.rules);
  if (pair)
    return (
      "You wore " +
      pair.a.name +
      " and " +
      pair.b.name +
      " together " +
      pair.count +
      " times."
    );
  if (fav) return "Includes a favourite, " + fav.name.toLowerCase() + ".";
  if ((model.weights.get("style/" + row.edit.style) || 0) > 1)
    return "Matches your interest in " + row.edit.style + ".";
  return themeScore(pieces, row.edit.style)
    ? "Styled for " + row.edit.style + " · " + row.edit.occasion
    : "A new combination for " + row.edit.occasion.toLowerCase();
}
