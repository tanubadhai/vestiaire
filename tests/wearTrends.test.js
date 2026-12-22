import { expect, it } from "vitest";
import { wearTrends, weeklyCsv } from "../frontend/src/wearMetrics.js";
const garments = ["a", "b", "c"].map((_id) => ({ _id, name: "Black tee" }));
const wear = (date, ids) => ({
  kind: "wear",
  payload: { date, garments: ids },
});
it("counts a rolling four weeks by calendar date and skips unavailable records", () => {
  const rows = [
    wear("2025-12-30", ["a"]),
    wear("2025-12-31", ["a", "a", "b"]),
    wear("2025-12-31", ["b"]),
    wear("2026-01-27", ["c"]),
    wear("2026-01-28", ["c"]),
    wear("2026-01-01", ["gone"]),
    { kind: "trip" },
  ];
  const result = wearTrends(garments, rows, "2026-01-27");
  expect(result).toMatchObject({
    total: 3,
    days: 2,
    distinct: 3,
    repeat: 1,
    pair: undefined,
  });
  expect(result.weeks.map((w) => w.days)).toEqual([1, 0, 0, 1]);
  expect(weeklyCsv(result.weeks)).toContain("2025-12-31,2026-01-06,1,2,2");
});
it("separates namesakes, never pairs across entries and calculates lift", () => {
  const entry = (ids) => wear("2026-01-01", ids);
  const result = wearTrends(
    garments,
    [
      entry(["a", "b"]),
      entry(["b", "a"]),
      entry(["a", "b"]),
      entry(["c"]),
      entry(["a"]),
      entry(["c"]),
    ],
    "2026-01-02",
  );
  expect(result.pair).toMatchObject({
    first: { _id: "a" },
    second: { _id: "b" },
    together: 3,
    lift: 1.5,
  });
  expect(result.days).toBe(1);
});
