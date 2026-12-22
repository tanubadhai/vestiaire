import { it, expect } from "vitest";
import { catalog } from "../frontend/src/catalog.js";
import { edits } from "../frontend/src/edits.js";
import {
  cosine,
  taste,
  diversify,
  recreate,
  alternatives,
} from "../frontend/src/recommendations.js";
import { dates, schedule } from "../frontend/src/planning.js";
import { rankLooks } from "../frontend/src/styling.js";
const garments = catalog.map((g, i) => ({ ...g, _id: String(i) }));
const today = "2026-12-31",
  days = dates(today, 7);
const modelFor = (ratings) =>
  taste({ garments, preferences: { ratings } }, today);
const rows = rankLooks({ pools: [garments], model: modelFor([]) });
it("handles a cold start and scale independent similarity", () => {
  expect(cosine(new Map(), new Map())).toBe(0);
  expect(cosine(new Map([["a", 5]]), new Map([["a", 2]]))).toBe(1);
});
it("ranks explicit feedback and expires only today's skip", () => {
  const [a, b, c, d] = edits;
  const model = modelFor(
    [a, b, c, d].map(({ name }, i) => ({
      name,
      date: i === 3 ? "2026-12-30" : today,
      vote: ["like", "dislike", "skip", "skip"][i],
    })),
  );
  const ranked = rankLooks({ pools: [garments], model });
  expect(ranked[0].edit.name).toBe(a.name);
  expect(model.hidden).toEqual(new Set([b.name, c.name]));
  expect(ranked).toHaveLength(rows.length - 2);
  expect(alternatives(ranked[0], ranked).every((r) => r.edit !== a)).toBe(true);
});
it("diversifies bases without penalising locked items", () => {
  const row = (i, score) => ({
    pieces: [garments[i]],
    score,
    edit: { style: "test" },
  });
  const options = [row(0, 4), row(0, 3), row(1, 2)];
  expect(diversify(options)[1].score).toBe(2);
  expect(diversify(options, new Set(["0"]))[1].score).toBe(3);
});
it("recreates with ready uploads only", () => {
  const look = rows[0],
    g = look.pieces.find(Boolean),
    upload = { ...g, asset: null, _id: "mine" };
  expect(recreate(look, [upload])).toContain(upload);
  expect(recreate(look, [{ ...upload, state: "Laundry" }])).toEqual(
    look.pieces,
  );
});
it("plans across years, keeps locks and avoids laundry and duplicate outfits", () => {
  const config = { rows, days, plans: [], outfits: [], garments };
  const week = schedule(config);
  expect(days.at(-1)).toBe("2027-01-06");
  expect(new Set(week.map((d) => d.id)).size).toBe(7);
  const lock = week[1],
    locked = { [lock.date]: lock.id };
  expect(schedule({ ...config, locked, round: 1 })[1].id).toBe(lock.id);
  const dirty = week[0].row.pieces.find(Boolean);
  const next = schedule({
    ...config,
    rows: rows.map((r) => ({
      ...r,
      pieces: r.pieces.map((p) =>
        p === dirty ? { ...p, state: "Laundry" } : p,
      ),
    })),
  });
  expect(
    next.every((d) => d.row.pieces.every((p) => p?._id !== dirty._id)),
  ).toBe(true);
  const outfit = {
    _id: "booked",
    items: week[1].row.pieces.filter(Boolean).map((g) => ({ garment: g._id })),
  };
  const result = schedule({
    ...config,
    plans: [{ date: days[1], outfit: outfit._id }],
    outfits: [outfit],
    occasions: { [today]: "Unmatched" },
  });
  expect(result[0].row).toBeUndefined();
  expect(result[1].booked).toBe(true);
  expect(result[1].row.outfit).toBe(outfit);
});
