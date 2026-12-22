import mongoose from "mongoose";
import { z } from "zod";
import { Garment, Outfit } from "./models.js";
import { fail } from "./services.js";
import { edits } from "../frontend/src/edits.js";
import { catalog } from "../frontend/src/catalog.js";
import { features } from "../frontend/src/features.js";
const day = 86400000;
const stamp = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
const expires = { type: Date, expires: 0 };
const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, required: true },
    date: { type: String, index: true },
    expires,
    metrics: { type: Map, of: Number },
  },
  { versionKey: false },
);
schema.index({ owner: 1, date: 1 }, { unique: true });
export const Activity = mongoose.model("Activity", schema);
const Counter = mongoose.model(
  "ServiceDay",
  new mongoose.Schema({
    _id: String,
    expires,
    submitted: Number,
    completed: Number,
    failures: Number,
  }),
);
// Operational counts contain no account identifier, address, request body or URL.
export async function count(key) {
  const now = Date.now();
  await Counter.updateOne(
    { _id: stamp(now) },
    { $inc: { [key]: 1 }, $setOnInsert: { expires: new Date(now + 90 * day) } },
    { upsert: true },
  ).catch(() => console.warn("Service counter unavailable"));
}
export function isOwner(user) {
  const address = (
    process.env.VESTIAIRE_OWNER_EMAIL || process.env.VESTIAIRE_FROM
  )
    ?.trim()
    .toLowerCase();
  return Boolean(address && user?.verified === true && user.email === address);
}
const event = z
  .object({
    feature: z.enum(Object.keys(features)),
    action: z.enum(["open", "save", "minute"]),
  })
  .strict();
const top = (map) =>
  Array.from(map, ([name, n]) => ({ name, n }))
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
    .slice(0, 8);
const add = (map, key, n = 1) => map.set(key, (map.get(key) || 0) + n);
export function summarizeActivity(rows, now = Date.now()) {
  const from = (n) => stamp(now - (n - 1) * day);
  const days = new Map(),
    pages = new Map(),
    history = new Map();
  for (const { owner, date, metrics } of rows) {
    if (date > from(1) || date < from(90)) continue;
    const id = String(owner);
    if (!history.has(id)) history.set(id, new Set());
    history.get(id).add(date);
    if (date < from(30)) continue;
    add(days, date);
    for (const [k, n] of Object.entries(metrics || {})) {
      const [feature, action] = k.split("_");
      if (
        !Object.hasOwn(features, feature) ||
        !["open", "save", "minute"].includes(action)
      )
        continue;
      if (!pages.has(feature))
        pages.set(feature, {
          name: features[feature],
          open: 0,
          minute: 0,
          save: 0,
          noSave: 0,
        });
      pages.get(feature)[action] += n;
      if (action === "open" && !metrics[feature + "_save"])
        pages.get(feature).noSave++;
    }
  }
  const groups = [...history.values()].map((s) => [...s].sort());
  const active = (n) => groups.filter((g) => g.at(-1) >= from(n)).length;
  const retained = groups.filter(
    (g) => g.at(-1) >= from(30) && g.some((d) => d < from(30) && d >= from(60)),
  ).length;
  const previous = groups.filter((g) =>
    g.some((d) => d < from(30) && d >= from(60)),
  ).length;
  const segments = [0, 0, 0];
  for (const dates of groups) {
    const n = dates.filter((d) => d >= from(30)).length;
    if (n) segments[n >= 8 ? 2 : n > 1 ? 1 : 0]++;
  }
  const cohorts = [];
  for (let i = 1; i <= 8; i++) {
    const members = groups.filter(
      (g) => g[0] >= from(i * 7 + 7) && g[0] < from(i * 7),
    );
    cohorts.push({
      start: from(i * 7 + 7),
      size: members.length,
      back: members.filter((g) =>
        g.some((d) => d >= from(i * 7) && d < from(i * 7 - 7)),
      ).length,
    });
  }
  return {
    daily: active(1),
    weekly: active(7),
    monthly: active(30),
    previous,
    retained,
    segments,
    cohorts,
    series: Array.from({ length: 30 }, (_, i) => ({
      date: from(30 - i),
      n: days.get(from(30 - i)) || 0,
    })),
    pages: [...pages.values()].sort((a, b) => b.open - a.open),
  };
}
// Missing means no preference was ever recorded. A stored false always wins.
const usageFilter = { analytics: { $ne: false } };
const trendFilter = { analytics: true, catalogueTrends: { $ne: false } };
function settings(u) {
  const enabled = u.analytics !== false;
  return {
    enabled,
    notice: !u.analyticsNoticeSeen && u.analytics !== true,
    trends: u.analytics === true && u.catalogueTrends !== false,
    owner: isOwner(u),
    opinion: u.opinion || "",
  };
}
async function trends(User) {
  const names = new Map(edits.map((e) => [e.name, e.style]));
  const labels = new Map(catalog.map((g) => [g.asset, g.name]));
  const today = stamp(),
    since = stamp(Date.now() - 29 * day),
    before = stamp(Date.now() - 59 * day);
  const recent = new Map(),
    prior = new Map();
  const styles = new Map(),
    likes = new Map(),
    pins = new Map(),
    pieces = new Map();
  const users = User.find({ ...trendFilter, ready: true })
    .select("preferences.ratings preferences.pins")
    .lean()
    .cursor();
  let sample = 0;
  for await (const u of users) {
    sample++;
    const stylesOnce = new Set(),
      current = new Set(),
      previous = new Set();
    for (const v of u.preferences?.ratings || [])
      if (v.vote === "like" && names.has(v.name)) {
        add(likes, v.name);
        if (v.date >= before && v.date <= today)
          (v.date >= since ? current : previous).add(names.get(v.name));
        stylesOnce.add(names.get(v.name));
      }
    for (const name of new Set((u.preferences?.pins || []).map((p) => p.name)))
      if (names.has(name)) {
        add(pins, name);
        stylesOnce.add(names.get(name));
      }
    for (const s of stylesOnce) add(styles, s);
    for (const s of current) add(recent, s);
    for (const s of previous) add(prior, s);
  }
  if (sample >= 5) {
    const items = await Garment.aggregate([
      { $match: { favorite: true, chosen: true, asset: { $type: "string" } } },
      {
        $lookup: {
          from: User.collection.name,
          localField: "owner",
          foreignField: "_id",
          pipeline: [{ $match: trendFilter }, { $project: { _id: 1 } }],
          as: "consent",
        },
      },
      { $match: { "consent.0": { $exists: true } } },
      { $group: { _id: { asset: "$asset", owner: "$owner" } } },
      { $group: { _id: "$_id.asset", n: { $sum: 1 } } },
    ]);
    for (const row of items)
      if (labels.has(row._id))
        add(pieces, labels.get(row._id) + " · " + row._id.slice(8, -5), row.n);
  }
  const safe = (m) => top(m).filter((r) => r.n >= 5);
  return {
    sample,
    enabled: await User.countDocuments({ ...usageFilter, ready: true }),
    styles: safe(styles),
    shifts: safe(recent)
      .filter((r) => prior.get(r.name) >= 5)
      .map((r) => ({ ...r, then: prior.get(r.name) })),
    likes: safe(likes),
    pins: safe(pins),
    pieces: safe(pieces),
  };
}
export function pulse(app, User, mutate, budget) {
  app.get("/api/pulse", async (req, res) => {
    const u = await User.findById(req.owner).select(
      "analytics analyticsNoticeSeen catalogueTrends email verified opinion",
    );
    res.json(settings(u));
  });
  app.put("/api/pulse", async (req, res) => {
    const input = z
      .union([
        z.object({ enabled: z.boolean() }).strict(),
        z.object({ notice: z.literal(false) }).strict(),
        z.object({ trends: z.boolean() }).strict(),
        z
          .object({
            opinion: z.enum(["Helpful", "Confusing", "Missing features", ""]),
          })
          .strict(),
      ])
      .parse(req.body);
    await mutate(req.owner, async () => {
      if ("notice" in input)
        await User.updateOne(
          { _id: req.owner },
          { $set: { analyticsNoticeSeen: true } },
        );
      else if ("trends" in input) {
        const changed = await User.updateOne(
          { _id: req.owner, ...usageFilter },
          {
            $set: {
              analytics: true,
              catalogueTrends: input.trends,
              analyticsNoticeSeen: true,
            },
          },
        );
        if (!changed.matchedCount) fail(409, "Enable usage analytics first.");
      } else if ("opinion" in input)
        await User.updateOne(
          { _id: req.owner },
          { $set: { opinion: input.opinion } },
        );
      else {
        await User.updateOne(
          { _id: req.owner },
          {
            $set: {
              analytics: input.enabled,
              analyticsNoticeSeen: true,
              catalogueTrends: false,
            },
          },
        );
        if (!input.enabled) await Activity.deleteMany({ owner: req.owner });
      }
    });
    res.sendStatus(204);
  });
  app.post("/api/pulse", async (req, res) => {
    const { feature, action } = event.parse(req.body);
    const now = Date.now();
    await mutate(req.owner, async () => {
      if (!(await User.exists({ _id: req.owner, ...usageFilter })))
        fail(403, "Analytics are off.");
      await Activity.updateOne(
        { owner: req.owner, date: stamp(now) },
        {
          $inc: { ["metrics." + feature + "_" + action]: 1 },
          $setOnInsert: { expires: new Date(now + 90 * day) },
        },
        { upsert: true },
      );
    });
    res.sendStatus(204);
  });
  app.get("/api/owner", async (req, res) => {
    const u = await User.findById(req.owner).select("verified email");
    if (!isOwner(u)) fail(403, "Owner access required.");
    await budget("dashboard:" + req.owner, 12);
    const now = Date.now(),
      since = stamp(now - 29 * day);
    const [
      accounts,
      joined,
      outfits,
      uploads,
      opinions,
      usage,
      service,
      health,
      signals,
    ] = await Promise.all([
      User.countDocuments({ ready: true }),
      User.countDocuments({
        ready: true,
        createdAt: { $gte: new Date(since) },
      }),
      Outfit.countDocuments({ madeByUser: true }),
      Garment.countDocuments({ asset: null }),

      User.aggregate([
        {
          $match: {
            opinion: { $in: ["Helpful", "Confusing", "Missing features"] },
          },
        },
        { $group: { _id: "$opinion", n: { $sum: 1 } } },
      ]),
      Activity.find({ date: { $gte: stamp(now - 89 * day) } })
        .select("owner date metrics")
        .lean(),
      Counter.aggregate([
        { $match: { _id: { $gte: since } } },
        {
          $group: {
            _id: null,
            submitted: { $sum: "$submitted" },
            completed: { $sum: "$completed" },
            errors: { $sum: "$failures" },
          },
        },
      ]),
      mongoose
        .model("DailyHealth")
        .findOne()
        .sort({ measuredAt: -1 })
        .select("state percent latencyMs measuredAt scheduledAt -_id")
        .lean(),
      trends(User),
    ]);
    res.json({
      asOf: new Date(now),
      accounts,
      joined,
      outfits,
      uploads,
      opinions,
      health,
      signals,
      service: service[0] || { submitted: 0, completed: 0, errors: 0 },
      ...summarizeActivity(usage, now),
    });
  });
}
