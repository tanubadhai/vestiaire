const dayMs = 86400000;
const dateKey = (time) => new Date(time).toISOString().slice(0, 10);

// Keep each entry as its own outfit. Two looks on one day count as one active day.
export function wearTrends(garments, notes, today) {
  const known = new Map(garments.map((g) => [g._id, g]));
  const end = Date.parse(today);
  const weeks = Array.from({ length: 4 }, (_, i) => ({
    start: dateKey(end - (27 - i * 7) * dayMs),
    end: dateKey(end - (21 - i * 7) * dayMs),
    dates: new Set(),
    pieces: new Set(),
    entries: 0,
  }));
  const counts = new Map(),
    pairs = new Map(),
    days = new Set();
  let total = 0;
  for (const { kind, payload } of notes) {
    if (kind !== "wear" || !payload.date) continue;
    const week = weeks.find(
      (w) => w.start <= payload.date && payload.date <= w.end,
    );
    if (!week) continue;
    const ids = [...new Set(payload.garments)]
      .filter((id) => known.has(id))
      .sort();
    if (!ids.length) continue;
    total++;
    week.entries++;
    week.dates.add(payload.date);
    days.add(payload.date);
    ids.forEach((id, i) => {
      week.pieces.add(id);
      counts.set(id, (counts.get(id) || 0) + 1);
      for (let j = i + 1; j < ids.length; j++) {
        const other = ids[j],
          key = id + "|" + other;
        const pair = pairs.get(key) || { id, other, together: 0 };
        pair.together++;
        pairs.set(key, pair);
      }
    });
  }
  // Lift compares observed co-wear with independent selection at each item's base rate.
  const frequent = [...pairs.values()]
    .filter((p) => p.together >= 3)
    .map((p) => ({
      first: known.get(p.id),
      second: known.get(p.other),
      together: p.together,
      lift: (p.together * total) / (counts.get(p.id) * counts.get(p.other)),
    }))
    .sort((a, b) => b.together - a.together || b.lift - a.lift);
  return {
    weeks: weeks.map((w) => ({
      start: w.start,
      end: w.end,
      entries: w.entries,
      days: w.dates.size,
      distinct: w.pieces.size,
    })),
    days: days.size,
    total,
    distinct: counts.size,
    repeat: [...counts.values()].filter((n) => n > 1).length,
    pair: frequent[0],
  };
}
export function weeklyCsv(weeks) {
  return [
    "start_date,end_date,days_logged,diary_entries,distinct_pieces",
    ...weeks.map((w) =>
      [w.start, w.end, w.days, w.entries, w.distinct].join(","),
    ),
  ].join("\r\n");
}
