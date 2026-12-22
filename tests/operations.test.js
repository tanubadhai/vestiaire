import { it, expect } from "vitest";
import { freePlan } from "../backend/mail.js";
import { summarize } from "../backend/monitor.js";
it("prevents sending when provider credits or plan cannot be verified", () => {
  for (const plan of [
    [],
    [{ type: "free", credits: 0 }],
    [{ type: "paid", credits: 400 }],
    [
      { type: "free", credits: 1 },
      { type: "payAsYouGo", credits: 1 },
    ],
  ]) {
    expect(freePlan({ plan })).toBe(false);
  }
  expect(freePlan({ plan: [{ type: "free", credits: 1 }] })).toBe(true);
});
it("includes indexes and flags a slow ping separately from capacity", () => {
  expect(summarize(380000000, 4000000, 1).state).toBe("warning");
  expect(summarize(1000000, 0, 1800).state).toBe("warning");
  expect(summarize(461000000, 1, 2).state).toBe("critical");
  expect(() => summarize(0, NaN, 1)).toThrow();
});
