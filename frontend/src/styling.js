import { affinity, diversify } from "./recommendations.js";
import { themeScore } from "./themes.js";
import { edits } from "./edits.js";
import { match, printed, loose, ready, slots, slot, grade } from "./stylist.js";
export function piecesFor(edit, garments) {
  const result = slots.map(() => null);
  for (const id of edit.ids) {
    const g = garments.find(
      (g) => g.asset === "/retail/" + id + ".webp" && ready(g),
    );
    if (!g || result[slot(g)]) return null;
    result[slot(g)] = g;
  }
  return result;
}
export function rankLooks({
  pools,
  old = [],
  locks = [],
  filters = {},
  profile = [],
  recent = new Set(),
  unused = new Set(),
  brief,
  outfits = [],
  mood,
  model,
  includeHidden = false,
}) {
  const fixed = locks.map((i) => old[i]).filter(Boolean);
  const allowed = pools
    .flat()
    .filter((g) => !filters.exclude || !recent.has(g._id) || fixed.includes(g));
  const choices = [];
  for (const edit of edits) {
    if (!includeHidden && model?.hidden.has(edit.name)) continue;
    if (mood && edit.style !== mood) continue;
    const pieces = piecesFor(edit, allowed);
    if (
      !pieces ||
      fixed.some((g) => (slot(g) === 2 ? !pieces[2] : slot(g) < 2 && pieces[2]))
    )
      continue;
    let score = 0;
    for (const g of fixed) {
      const i = slot(g);
      if (pieces[i] === g) score += 50;
      else {
        score += match(g, pieces, edit.occasion);
        if (pieces[i]?.category === g.category) score += 4;
      }
      pieces[i] = g;
    }
    if (mood) {
      const fit = themeScore(pieces, mood);
      if (!fit) continue;
      score += fit;
    }
    score += affinity(model, edit, pieces) * 10;
    const selected = pieces.filter(Boolean);
    for (const key of ["aesthetic", "colour", "season", "occasion"]) {
      const filter = filters[key];
      if (!filter) continue;
      const count = selected.filter((g) => g[key] === filter).length;
      score +=
        key === "occasion"
          ? edit.occasion === filter
            ? 90
            : 0
          : count
            ? 25 + 5 * count
            : 0;
    }
    if (profile.length)
      score += selected.filter((g) => profile.includes(g.aesthetic)).length * 2;
    if (filters.forgotten)
      score += selected.filter((g) => unused.has(g._id)).length * 4;
    if (brief != null && grade(brief, selected, unused, outfits)[2][2])
      score += 120;
    choices.push({
      edit,
      pieces,
      score,
      exact: fixed.every((g) =>
        edit.ids.some((id) => g.asset === "/retail/" + id + ".webp"),
      ),
    });
  }
  if (model) return diversify(choices, new Set(fixed.map((g) => g._id)));
  return choices.sort((a, b) => b.score - a.score);
}
export function nextLook(ranked, current, previous) {
  const same = (row) => row.pieces.every((g, i) => g?._id === current[i]?._id);
  const i = ranked.findIndex(same);
  if (i < 0 || previous !== ranked[i].edit.name)
    return ranked.find((r) => !same(r)) || ranked[0];
  return ranked[(i + 1) % ranked.length];
}
export function advice(pieces) {
  const selected = pieces.filter(Boolean);
  if (!selected.length) return "Start with your favourite piece and lock it.";
  const repeat = selected.find((g) =>
    selected.some((p) => p !== g && g.colour === p.colour),
  );
  if (selected.filter(printed).length > 1)
    return "Two patterns are competing for attention. Try a solid layer in a colour from the print.";
  if (selected.filter(loose).length > 1)
    return "Define the waist with a front tuck or a shorter jacket to balance the volume.";
  if (repeat)
    return (
      "The repeated " +
      repeat.colour.toLowerCase() +
      " ties the look together. Keep the other accessories simple."
    );
  if (pieces[2])
    return "Let the dress lead. A small bag and earrings leave the neckline open.";
  return "Echo one colour from your top or bottoms in your shoes or bag.";
}
