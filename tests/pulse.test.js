import { expect, it } from "vitest";
import { summarizeActivity } from "../backend/pulse.js";
import { rotation, weekly } from "../frontend/src/weekly.js";
import { section } from "../frontend/src/features.js";
it("counts distinct participants, comparable periods and complete weekly cohorts", () => {
  const now = Date.parse("2026-07-01");
  const row = (owner, n, metrics = { studio_open: 1 }) => ({
    owner,
    date: new Date(now - n * 86400000).toISOString().slice(0, 10),
    metrics,
  });
  const s = summarizeActivity(
    [
      row("a", 0, { studio_open: 2, studio_save: 1 }),
      row("a", 1),
      row("a", 31),
      row("b", 8),
      row("b", 1),
      row("c", 50),
      row("d", 90),
    ],
    now,
  );
  expect(s).toMatchObject({
    daily: 1,
    weekly: 2,
    monthly: 2,
    previous: 2,
    retained: 1,
    segments: [0, 2, 0],
  });
  expect(s.pages[0]).toMatchObject({ open: 5, save: 1, noSave: 3 });
  expect(s.cohorts[0]).toMatchObject({ size: 1, back: 1 });
  expect(s.series).toHaveLength(30);
  expect(section("/studio/private-id")).toBe("studio");
  expect(section("/admin")).toBe(null);
  expect(section("/shared")).toBe(null);
});
it("adjusts the daily rotation using this account's last seven days only", () => {
  const garments = [
    { _id: "1", colour: "Sage" },
    { _id: "2", colour: "Sage" },
  ];
  const looks = garments.map((g) => ({
    edit: { style: "Coquette" },
    pieces: [g],
  }));
  const notes = ["2026-06-25", "2026-06-24", "2026-07-02"].map((date) => ({
    kind: "wear",
    payload: { date, garments: ["1"] },
  }));
  const week = weekly({ garments, notes }, "2026-07-01");
  expect(week.stats.looks).toBe(1);
  expect(week.previous.looks).toBe(1);
  expect(rotation(looks, week)[0]).toBe(looks[1]);
  expect(
    rotation(looks, weekly({ garments, notes: [] }, "2026-07-01"))[0],
  ).toBe(looks[0]);
});
