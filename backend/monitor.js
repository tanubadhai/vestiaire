import mongoose from "mongoose";
import { timingSafeEqual } from "node:crypto";
const day = 86400000;
const Health = mongoose.model(
  "DailyHealth",
  new mongoose.Schema(
    {
      _id: String,
      measuredAt: Date,
      expires: { type: Date, expires: 0 },
      latencyMs: Number,
      dataBytes: Number,
      indexBytes: Number,
      percent: Number,
      state: String,
      scheduledAt: Date,
    },
    { versionKey: false },
  ),
);
export function summarize(dataBytes, indexBytes, latencyMs) {
  if (
    ![dataBytes, indexBytes, latencyMs].every(
      (n) => Number.isFinite(n) && n >= 0,
    )
  )
    throw Error("Missing database metrics");
  // Conservative decimal MB. This measures only the application's database.
  const percent = Math.ceil(((dataBytes + indexBytes) * 1000) / 512000000) / 10;
  const state =
    percent >= 90
      ? "critical"
      : percent >= 75 || latencyMs >= 1500
        ? "warning"
        : "ok";
  return { dataBytes, indexBytes, latencyMs, percent, state };
}
export async function monitor(req, res) {
  res.set("Cache-Control", "private, no-store");
  const key = process.env.CRON_SECRET?.trim();
  const supplied = Buffer.from(req.get("authorization") || "");
  const correct = Buffer.from("Bearer " + key);
  if (
    !key ||
    key.length < 32 ||
    correct.length !== supplied.length ||
    !timingSafeEqual(correct, supplied)
  )
    return res.sendStatus(401);
  try {
    const db = mongoose.connection.db;
    const start = Date.now();
    await db.command({ ping: 1 }, { timeoutMS: 4000 });
    const latencyMs = Date.now() - start;
    const stats = await db.command(
      { dbStats: 1, scale: 1 },
      { timeoutMS: 5000 },
    );
    const reading = summarize(
      Number(stats.dataSize),
      Number(stats.indexSize),
      latencyMs,
    );
    const now = new Date(),
      today = now.toISOString().slice(0, 10);
    const scheduled = req.get("user-agent") === "vercel-cron/1.0";
    const last = await Health.findOne({ scheduledAt: { $exists: true } })
      .sort({ scheduledAt: -1 })
      .lean();
    await Health.updateOne(
      { _id: today },
      {
        $set: {
          ...reading,
          measuredAt: now,
          expires: new Date(+now + 31 * day),
          ...(scheduled ? { scheduledAt: now } : {}),
        },
      },
      { upsert: true },
    );
    const history = await Health.find()
      .sort({ _id: -1 })
      .limit(31)
      .select("-expires")
      .lean();
    const stale = !!last && +now - last.scheduledAt.getTime() > 26 * 3600000;
    const log = reading.state === "ok" && !stale ? console.log : console.warn;
    log("Vestiaire database health", { ...reading, scheduled, stale });
    res.json({
      reading,
      scheduled,
      stale,
      lastScheduled: scheduled ? now : last?.scheduledAt || null,
      history,
    });
  } catch {
    console.error("Vestiaire database metrics unavailable");
    res.status(503).json({ error: "Database metrics unavailable." });
  }
}
