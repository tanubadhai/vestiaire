import { describe, it, expect } from "vitest";
import {
  transactions,
  summary,
  snapshot,
  associations,
  bestPair,
  clusters,
  train,
  owned,
} from "../frontend/src/signals.js";
const garments = ["a", "b", "c"].map((_id) => ({
  _id,
  name: "SECRET",
  asset: "/private.jpg",
  category: "Tops",
  aesthetic: "Prep",
  colour: "Rose",
}));
const row = (ids, date = "2026-12-05") => ({
  kind: "wear",
  payload: { garments: ids, date },
});
const events = transactions(
  garments,
  [
    row(["b", "a", "a", "gone"]),
    row(["b", "a"]),
    row(["a", "b"]),
    row(["c"]),
    row(["c"]),
    row(["b"], "2027-03-01"),
    row(["gone"]),
    { kind: "wish" },
  ],
  "2026-12-20",
);
describe("personal pipeline", () => {
  it("counts one style per wear and resolves historical outfit links within the current account", () => {
    const linked = {
      kind: "wear",
      payload: { ...row(["a", "b", "c"]).payload, outfits: ["look"] },
    };
    const snapshotWear = {
      kind: "wear",
      payload: { ...linked.payload, wornStyle: "Office Siren" },
    };
    const history = [linked, snapshotWear, row(["a"])];
    const events = transactions(garments, history, "2026-12-20", [
      { _id: "look", aesthetic: "Coquette" },
    ]);
    expect(summary(events, "2026-12").styles).toEqual([
      ["Coquette", 1],
      ["Office Siren", 1],
      ["Prep", 1],
    ]);
    expect(transactions(garments, [linked], "2026-12-20", [])[0].style).toBe(
      "Prep",
    );
    expect(JSON.stringify(snapshot(events))).not.toContain("Office Siren");
  });
  it("preserves transaction boundaries and excludes private fields", () => {
    expect(summary(events, "2026-12")).toMatchObject({
      days: 1,
      looks: 5,
      repeated: 3,
    });
    expect(summary(events, "2026-11").looks).toBe(0);
    expect(snapshot(events).wears).toHaveLength(8);
    expect(JSON.stringify(snapshot(events))).not.toMatch(/SECRET|private|Rose/);
    expect(owned(garments[0])).toBe(false);
    expect(owned({ ...garments[0], owned: true })).toBe(true);
    expect(owned({ _id: "new" })).toBe(true);
  });
  it("mines supported pairs without relying on piece names", () => {
    const rules = associations(events);
    expect(rules.size).toBe(1);
    expect(bestPair(garments, rules)).toMatchObject({
      count: 3,
      lift: 5 / 3,
      support: 0.6,
    });
    expect(associations(events.slice(1)).size).toBe(0);
  });
  it("requires evidence and separates repeated preferences", () => {
    const samples = Array.from({ length: 6 }, (_, i) => ({
      y: i % 2,
      v: new Map([[i % 2 ? "A" : "B", 1]]),
    }));
    expect(train(samples.slice(1))).toBeNull();
    const predict = train(samples);
    expect(predict(samples[1].v)).toBeGreaterThan(predict(samples[0].v));
    expect(clusters(samples).map((g) => g.length)).toEqual([3, 3]);
    expect(clusters(samples.slice(1))).toEqual([]);
    expect(clusters(Array(6).fill(samples[0]))).toHaveLength(1);
  });
});
