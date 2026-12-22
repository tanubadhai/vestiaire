// Diary entries are transactions. Ignore unknown IDs and never merge outfits by date.
export function transactions(garments, notes, today, outfits = []) {
  const known = new Map(garments.map((g) => [g._id, g]));
  const styles = new Map(outfits.map((o) => [o._id, o.aesthetic]));
  return notes
    .filter(
      (n) => n.kind === "wear" && n.payload.date && n.payload.date <= today,
    )
    .map(({ payload }) => {
      const pieces = [...new Set(payload.garments)]
        .map((id) => known.get(id))
        .filter(Boolean);
      // Older entries have only the linked outfit ID. Individual pieces use their tags.
      const saved =
        payload.outfits?.length === 1 ? styles.get(payload.outfits[0]) : null;
      const style =
        (payload.wornStyle ?? saved) ||
        tally(pieces.map((g) => g.aesthetic))[0]?.[0];
      return { date: payload.date, pieces, style };
    })
    .filter((r) => r.pieces.length)
    .sort((a, b) => a.date.localeCompare(b.date));
}
export const owned = (g) => g.owned ?? !g.asset;
export function tally(values) {
  const counts = new Map();
  for (const v of values) if (v) counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}
export function summary(events, month) {
  const rows = month ? events.filter((e) => e.date.startsWith(month)) : events;
  const pieces = rows.flatMap((e) => e.pieces),
    items = tally(pieces);
  return {
    days: new Set(rows.map((e) => e.date)).size,
    looks: rows.length,
    items,
    colours: tally(pieces.map((g) => g.colour)),
    styles: tally(rows.map((r) => r.style)),
    repeated: items.filter(([, n]) => n > 1).length,
  };
}
// Apriori up to size two. Prune infrequent items before counting combinations.
export function associations(events) {
  const singles = new Map(
    tally(events.flatMap((e) => e.pieces.map((g) => g._id))),
  );
  const pairs = new Map();
  for (const { pieces } of events) {
    const ids = pieces
      .map((g) => g._id)
      .filter((id) => singles.get(id) >= 3)
      .sort();
    for (let i = 0; i < ids.length; i++)
      for (const other of ids.slice(i + 1)) {
        const key = ids[i] + "|" + other;
        pairs.set(key, (pairs.get(key) || 0) + 1);
      }
  }
  const rules = new Map();
  for (const [key, count] of pairs) {
    if (count < 3) continue;
    const [a, b] = key.split("|"),
      lift = (count * events.length) / (singles.get(a) * singles.get(b));
    if (lift > 1)
      rules.set(key, {
        count,
        lift,
        support: count / events.length,
        confidence: count / singles.get(a),
      });
  }
  return rules;
}
export function bestPair(pieces, rules) {
  if (!rules?.size) return;
  const list = pieces.filter(Boolean);
  let best;
  for (let i = 0; i < list.length; i++)
    for (const b of list.slice(i + 1)) {
      const a = list[i],
        rule = rules.get([a._id, b._id].sort().join("|"));
      if (rule && (!best || rule.lift > best.lift)) best = { ...rule, a, b };
    }
  return best;
}
function distance(a, b) {
  let d = 0;
  for (const [k, n] of a) d += (n - (b.get(k) || 0)) ** 2;
  for (const [k, n] of b) if (!a.has(k)) d += n * n;
  return d;
}
// Deterministic farthest-first seeding makes groups stable on page reload.
export function clusters(samples) {
  if (samples.length < 6) return [];
  const centres = [samples[0].v];
  while (centres.length < Math.min(3, Math.floor(samples.length / 3))) {
    const closest = samples.map((s) =>
      Math.min(...centres.map((c) => distance(s.v, c))),
    );
    const max = Math.max(...closest);
    if (!max) break;
    centres.push(samples[closest.indexOf(max)].v);
  }
  let groups;
  for (let pass = 0; pass < 12; pass++) {
    groups = centres.map(() => []);
    for (const s of samples) {
      const ds = centres.map((c) => distance(s.v, c));
      groups[ds.indexOf(Math.min(...ds))].push(s);
    }
    groups.forEach((group, i) => {
      if (!group.length) return;
      const mean = new Map();
      for (const s of group)
        for (const [key, n] of s.v)
          mean.set(key, (mean.get(key) || 0) + n / group.length);
      centres[i] = mean;
    });
  }
  return groups.filter((g) => g.length).sort((a, b) => b.length - a.length);
}
// Small regularised logistic classifier. Don't infer a negative vote from a skip.
export function train(samples) {
  if ([0, 1].some((y) => samples.filter((s) => s.y === y).length < 3))
    return null;
  const w = new Map();
  function predict(v) {
    let z = 0;
    for (const [k, n] of v) z += n * (w.get(k) || 0);
    return 1 / (1 + Math.exp(-z));
  }
  for (let step = 0; step < 60; step++) {
    const grad = new Map();
    for (const { v, y } of samples) {
      const error = y - predict(v);
      for (const [k, n] of v) grad.set(k, (grad.get(k) || 0) + n * error);
    }
    for (const [k, g] of grad)
      w.set(k, (w.get(k) || 0) * 0.98 + (0.09 * g) / samples.length);
  }
  return predict;
}
export function snapshot(events) {
  const index = new Map();
  return {
    version: 1,
    wears: events.flatMap(({ date, pieces }, i) =>
      pieces.map((g) => {
        if (!index.has(g._id)) index.set(g._id, index.size + 1);
        return {
          entry: i + 1,
          date,
          piece: index.get(g._id),
          category: g.category,
        };
      }),
    ),
  };
}
