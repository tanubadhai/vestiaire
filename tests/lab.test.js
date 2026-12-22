import { it, expect } from "vitest";
import { fitScore, packed, benchmark, buying } from "../frontend/src/lab.js";
import { schedule } from "../frontend/src/planning.js";
import { catalog } from "../frontend/src/catalog.js";
import { rankLooks } from "../frontend/src/styling.js";
const garments = catalog.map((g, i) => ({ ...g, _id: String(i) }));
const rows = rankLooks({ pools: [garments] });
it("only reports purchase combinations completed from owned items", () => {
  const g = rows[0].pieces.find(Boolean);
  expect(buying(g, [], rows).looks).toEqual([]);
  expect(fitScore([g])).toBeNull();
  expect(fitScore(rows[0].pieces).score).toBeLessThanOrEqual(100);
});
it("counts reused items once and refuses over-budget suggestions", () => {
  const g = { ...garments[0], weight: 900 };
  expect(packed([{ pieces: [g] }, { pieces: [g] }])).toEqual({
    total: 900,
    estimated: 0,
  });
  const options = {
    rows,
    days: ["2026-12-22"],
    plans: [],
    outfits: [],
    garments,
    travel: true,
  };
  expect(schedule({ ...options, capacity: 1 })[0].row).toBeUndefined();
  expect(schedule(options)[0].row).toBeTruthy();
});
it("holds out five ratings and handles an all-negative evaluation set", () => {
  const votes = rows
    .slice(0, 10)
    .map((r, i) => ({
      name: r.edit.name,
      date: "2026-11-" + (10 + i),
      vote: i < 5 ? "like" : "dislike",
    }));
  expect(benchmark(garments, rows, votes.slice(0, 9))).toBeNull();
  expect(benchmark(garments, rows, votes)).toMatchObject({
    training: 5,
    precision: 0,
    recall: null,
    ndcg: null,
  });
});
