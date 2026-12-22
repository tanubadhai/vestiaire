import { pulse, count } from "./pulse.js";
import { monitor } from "./monitor.js";
import { community } from "./community.js";
import mongoose from "mongoose";
import { expand } from "./seed.js";
import { auth, User, budget } from "./auth.js";
import express from "express";
import { z } from "zod";
import { preference, draft, resources, id, Garment, Note } from "./models.js";
import { enqueue, fail, photo, references, remove } from "./services.js";
export const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const cloud = process.env.VERCEL === "1";
  const host = req.get("host");
  const allowed = cloud
    ? [
        process.env.VERCEL_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
        process.env.VERCEL_BRANCH_URL,
        process.env.VESTIAIRE_HOST,
      ]
        .filter(Boolean)
        .includes(host)
    : ["localhost", "127.0.0.1"].includes(req.hostname);
  const origin = (cloud ? "https://" : "http://") + host;
  if (
    !allowed ||
    (req.headers.origin && req.headers.origin !== origin) ||
    (cloud &&
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.headers.origin !== origin)
  )
    return res.status(403).json({ error: "Untrusted request origin." });
  next();
});
app.get("/api/ops/health", monitor);
app.use(
  "/api",
  auth,
  async (req, res, next) => {
    if (
      process.env.VERCEL === "1" &&
      ["POST", "PUT", "PATCH"].includes(req.method)
    )
      await budget(
        (req.path.toLowerCase().replace(/\/$/, "") === "/pulse"
          ? "pulse:"
          : "write:") + req.owner,
        100,
      );
    next();
  },
  express.json({ limit: process.env.VERCEL === "1" ? "4mb" : "7mb" }),
);
community(app, User, budget);
app.get("/api/analytics/months", async (req, res) => {
  const through = z.iso.date().parse(req.query.through);
  const rows = await Note.aggregate([
    {
      $match: {
        owner: req.owner,
        kind: "wear",
        "payload.date": { $lte: through, $type: "string" },
      },
    },
    {
      $group: {
        _id: { $substrBytes: ["$payload.date", 0, 7] },
        dates: { $addToSet: "$payload.date" },
        looks: { $sum: 1 },
      },
    },
    { $sort: { _id: -1 } },
    { $limit: 12 },
    {
      $project: { _id: 0, month: "$_id", days: { $size: "$dates" }, looks: 1 },
    },
  ]);
  res.set("Cache-Control", "private, no-store").json(rows);
});
app.get("/api/preferences", async (req, res) => {
  const row = await User.findById(req.owner).select("preferences");
  res.json(row.preferences || {});
});
app.put("/api/preferences", async (req, res) => {
  const { key, value } = z.union([preference, draft]).parse(req.body);
  const field = "preferences." + key;
  const ids =
    key === "recent"
      ? value
      : ["theme", "ratings", "pins"].includes(key)
        ? []
        : (value || []).map((i) => i.garment);
  if (
    ids.length &&
    (await Garment.countDocuments({ owner: req.owner, _id: { $in: ids } })) !==
      new Set(ids).size
  )
    fail(409, "A wardrobe piece is unavailable.");
  if (
    key.startsWith("studio-") &&
    key !== "studio-new" &&
    value !== null &&
    !(await resources.outfits[0].exists({
      _id: key.slice(7),
      owner: req.owner,
    }))
  )
    fail(404, "Outfit not found.");
  await User.updateOne(
    { _id: req.owner },
    value === null ? { $unset: { [field]: 1 } } : { $set: { [field]: value } },
  );
  res.sendStatus(204);
});
app.get("/api/photo/:id", async (req, res) => {
  const g = await Garment.findOne({
    owner: req.owner,
    _id: id.parse(req.params.id),
  }).select("+image");
  if (!g?.image) fail(404, "Photo not found.");
  res.type("webp").send(g.image);
});
async function mutate(owner, work) {
  if (process.env.VERCEL !== "1") return enqueue(work);
  // Serialize conflicting changes across function instances using one account document.
  return mongoose.connection.transaction(async () => {
    const lock = await User.updateOne(
      { _id: owner },
      { $inc: { revision: 1 } },
    );
    if (!lock.matchedCount) fail(401, "Please sign in again.");
    return work();
  });
}
pulse(app, User, mutate, budget);
for (const [key, [Model, schema]] of Object.entries(resources)) {
  const path = "/api/" + key;
  app.get(path, async (req, res) => {
    const filter = { owner: req.owner };
    if (req.query.after) filter._id = { $gt: id.parse(req.query.after) };
    const query = Model.find(filter).sort({ _id: 1 });
    if (req.query.page !== "1" && process.env.VERCEL !== "1")
      return res.json(await query);
    const rows = [];
    let bytes = 0;
    for await (const row of query.limit(150).lean().cursor()) {
      const length = Buffer.byteLength(JSON.stringify(row));
      if (bytes + length > 4100000) break;
      rows.push(Model === Garment ? expand(row) : row);
      bytes += length + 1;
    }
    res.json({ rows, after: rows.length ? rows.at(-1)._id : null });
  });
  app.get(path + "/:id", async (req, res) => {
    const row = await Model.findOne({
      owner: req.owner,
      _id: id.parse(req.params.id),
    });
    if (!row) fail(404, "Record not found.");
    res.json(Model === Garment ? expand(row.toObject()) : row);
  });
  const write = async (req, res) => {
    const saved = await mutate(req.owner, async () => {
      const keyId = req.params.id && id.parse(req.params.id);
      if (req.method === "DELETE") {
        await remove(Model, keyId, req.owner);
        return null;
      }
      const data = (
        req.method === "PATCH" ? z.object({ favorite: z.boolean() }) : schema
      ).parse(req.body);
      if (req.method !== "PATCH") {
        if (process.env.VERCEL === "1") {
          if (
            !keyId &&
            (await Model.countDocuments({ owner: req.owner })) >=
              { garments: 650, notes: 4000, outfits: 600, plans: 1500 }[key]
          )
            fail(
              409,
              "Account limit reached. Remove unused entries before adding more.",
            );
          if ((Model === Garment && req.body.image) || Model === Note) {
            const [total] = await Model.aggregate([
              {
                $match: {
                  owner: req.owner,
                  ...(keyId
                    ? { _id: { $ne: new mongoose.Types.ObjectId(keyId) } }
                    : {}),
                },
              },
              {
                $group: { _id: null, size: { $sum: { $bsonSize: "$$ROOT" } } },
              },
            ]);
            if (
              (total?.size || 0) +
                Buffer.byteLength(JSON.stringify(req.body)) +
                512 >
              12 * 1024 * 1024
            )
              fail(
                409,
                "Storage limit reached. Remove older uploads or boards first.",
              );
          }
        }
        await references(Model, data, req.owner);
        if (Model === Garment) {
          if (!keyId || req.body.image !== undefined) {
            data.image = await photo(req.body.image);
            data.asset = null;
          }
          if (keyId && data.weight === undefined) data.weight = null;
          if (keyId && data.price === undefined) data.price = null;
        }
      }
      if (key === "outfits" && !keyId) data.madeByUser = true;
      if (Model === Garment && data.favorite !== undefined) data.chosen = true;
      const result = keyId
        ? await Model.findOneAndUpdate(
            { _id: keyId, owner: req.owner },
            { $set: data },
            { returnDocument: "after", runValidators: true },
          )
        : await Model.create({ ...data, owner: req.owner });
      if (!result) fail(404, "Record not found.");
      const out = result.toObject();
      delete out.image;
      delete out.owner;
      return Model === Garment ? expand(out) : out;
    });
    if (!saved) return res.sendStatus(204);
    res.status(req.params.id ? 200 : 201).json(saved);
  };
  app.post(path, write);
  app.put(path + "/:id", write);
  if (key !== "plans" && key !== "notes") app.patch(path + "/:id", write);
  app.delete(path + "/:id", write);
}
app.use("/api", (req, res) =>
  res.status(404).json({ error: "Unknown endpoint." }),
);
app.use(async (err, req, res, next) => {
  if (err instanceof z.ZodError) {
    const issue = err.issues[0];
    return res.status(400).json({
      error: (issue.path.join(".") || "Input") + " — " + issue.message,
    });
  }
  if (err.code === 11000 && err.keyPattern?.email)
    return res
      .status(409)
      .json({ error: "Unable to register this email. Try signing in." });
  if (err.code === 11000)
    return res.status(409).json({ error: "That date already has a look." });
  const status = err.status || 500;
  if (status >= 500) await count("failures");
  res.status(status).json({
    error:
      status >= 500
        ? "Database unavailable. Try again."
        : err.type
          ? "Invalid request body."
          : err.message,
  });
});
