import { grams } from "./lab.js";
import { ready, slot } from "./stylist.js";
export function dates(start, n) {
  if (!start || !Number.isFinite(Date.parse(start))) return [];
  return Array.from({ length: n }, (_, i) =>
    new Date(Date.parse(start) + 86400000 * i).toISOString().slice(0, 10),
  );
}
export function schedule({
  rows,
  days,
  plans,
  outfits,
  garments,
  weather,
  occasions = {},
  locked = {},
  round = 0,
  hidden = new Set(),
  travel = false,
  capacity = 7000,
}) {
  const items = new Map(garments.map((g) => [g._id, g]));
  const saved = outfits
    .map((o) => {
      const pieces = Array(8).fill(null);
      for (const item of o.items) {
        const g = items.get(item.garment);
        if (!g || pieces[slot(g)]) return null;
        pieces[slot(g)] = g;
      }
      return {
        edit: { name: o.name, occasion: o.occasion, style: o.aesthetic },
        pieces,
        outfit: o,
        score: 0,
      };
    })
    .filter(Boolean);
  const fixed = new Map(
    plans.map((p) => [
      p.date,
      saved.find((r) => r.outfit._id === p.outfit) || {
        outfit: outfits.find((o) => o._id === p.outfit),
        pieces: [],
      },
    ]),
  );
  const pool = [
    ...rows,
    ...saved.filter(
      (r) =>
        !hidden.has(r.edit.name) &&
        (r.pieces[2] || (r.pieces[0] && r.pieces[1])),
    ),
  ].filter((r) => r.pieces.every((g) => !g || ready(g)));
  const used = new Set(),
    packed = new Set();
  const key = (r) =>
    r.pieces
      .filter(Boolean)
      .map((g) => g._id)
      .join("|");
  const get = (date) =>
    fixed.get(date) ||
    (locked[date] && pool.find((r) => key(r) === locked[date]));
  for (const day of days) {
    const r = get(day);
    if (r) {
      used.add(key(r));
      r.pieces.filter(Boolean).forEach((g) => packed.add(g._id));
    }
  }
  let previous = get(
    dates(days[0], 1).length
      ? new Date(Date.parse(days[0]) - 86400000).toISOString().slice(0, 10)
      : "",
  );
  return days.map((date) => {
    const next = get(dates(date, 2)[1]);
    const avoid = [previous, next].flatMap(
      (r) => r?.pieces.slice(0, 3).filter(Boolean) || [],
    );
    const remaining =
      capacity - [...packed].reduce((n, id) => n + grams(items.get(id)), 0);
    const extra = (r) =>
      r.pieces.reduce(
        (n, g) => n + (g && !packed.has(g._id) ? grams(g) : 0),
        0,
      );
    const options = pool.filter(
      (r) =>
        (!travel || extra(r) <= remaining) &&
        !used.has(key(r)) &&
        (!occasions[date] || r.edit.occasion === occasions[date]) &&
        !r.pieces.slice(0, 3).some((g) => g && avoid.includes(g)),
    );
    function score(r) {
      const clothes = r.pieces.slice(0, 4).filter(Boolean);
      const layer = !!r.pieces[3],
        shoe = r.pieces[4]?.name || "";
      const fit =
        weather === "Cold"
          ? Number(layer) + Number(clothes.some((g) => g.season === "Winter"))
          : weather === "Hot"
            ? Number(!layer) +
              Number(clothes.some((g) => g.season === "Summer")) -
              Number(clothes.some((g) => g.season === "Winter"))
            : weather === "Rain"
              ? Number(layer) + Number(/boot|trainer|sneaker/i.test(shoe))
              : 0;
      const reuse = r.pieces
        .slice(4)
        .filter((g) => g && packed.has(g._id)).length;
      return (
        fit * 15 +
        Math.min(10, r.score) +
        (travel ? reuse * 6 - extra(r) / 200 : -reuse)
      );
    }
    options.sort((a, b) => score(b) - score(a));
    const row =
      get(date) || options[round % Math.max(1, Math.min(5, options.length))];
    previous = row;
    if (row) {
      used.add(key(row));
      row.pieces.filter(Boolean).forEach((g) => packed.add(g._id));
    }
    return { date, row, id: row && key(row), booked: fixed.has(date) };
  });
}
