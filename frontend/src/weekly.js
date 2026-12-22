import { transactions, summary } from "./signals.js";
export function weekly(data, today) {
  const since = (days) =>
    new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10);
  const history = transactions(data.garments, data.notes, today, data.outfits);
  const current = history.filter((e) => e.date >= since(6));
  const last = history.filter((e) => e.date >= since(13) && e.date < since(6));
  const stats = summary(current),
    previous = summary(last);
  const recent = new Set(current.flatMap((e) => e.pieces.map((g) => g._id)));
  const palette = stats.colours.slice(0, 2).map(([colour]) => colour);
  return { stats, previous, recent, palette, style: stats.styles[0]?.[0] };
}
// Preserve the original order on a cold start. Rerank a short, already curated shortlist.
export function rotation(rows, week) {
  if (!week.stats.looks) return rows;
  const ranked = rows.slice(0, 12).map((row, index) => {
    const pieces = row.pieces.filter(Boolean);
    const repeated = pieces.filter((g) => week.recent.has(g._id)).length;
    const palette = pieces.filter((g) =>
      week.palette.includes(g.colour),
    ).length;
    const value =
      Number(week.style === row.edit.style) * 2 +
      Math.min(2, palette) * 0.7 -
      3 * repeated -
      index * 0.45;
    return { row, value };
  });
  return [
    ...ranked.sort((a, b) => b.value - a.value).map((r) => r.row),
    ...rows.slice(12),
  ];
}
