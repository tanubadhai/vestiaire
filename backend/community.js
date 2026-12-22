import mongoose from "mongoose";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import { fail, photo } from "./services.js";
import { Outfit, id } from "./models.js";
import { edits } from "../frontend/src/edits.js";
const digest = (value) => createHash("sha256").update(value).digest("hex");
export const Share = mongoose.model(
  "Share",
  new mongoose.Schema({
    owner: { type: mongoose.Schema.Types.ObjectId, index: true },
    look: mongoose.Schema.Types.ObjectId,
    digest: { type: String, unique: true },
    expires: { type: Date, expires: 0 },
    image: { type: Buffer, select: false },
  }),
);
export async function view(req, res) {
  const secret = z
    .string()
    .regex(/^[a-f0-9]{48}$/)
    .parse(req.body.token);
  const result = await Share.findOne({
    digest: digest(secret),
    expires: { $gt: new Date() },
  }).select("+image");
  if (!result) fail(404, "This link has expired or been revoked.");
  res.set("X-Robots-Tag", "noindex, nofollow").json({
    image: "data:image/webp;base64," + result.image.toString("base64"),
    expires: result.expires,
  });
}
const allowed = new Set(edits.map((e) => e.name));
function likes(votes) {
  return new Set(
    (votes || [])
      .filter((v) => v.vote === "like" && allowed.has(v.name))
      .map((v) => v.name),
  );
}
export function neighbours(own, others) {
  const picked = likes(own),
    seen = new Set((own || []).map((v) => v.name));
  const counts = new Map();
  if (picked.size < 3) return [];
  for (const votes of others) {
    const peer = likes(votes);
    const overlap = [...picked].filter((name) => peer.has(name)).length;
    if (overlap < 2) continue;
    const weight = overlap / Math.sqrt(peer.size * picked.size);
    for (const name of peer)
      if (!seen.has(name)) {
        const row = counts.get(name) || { name, n: 0, score: 0 };
        row.n++;
        row.score += weight;
        counts.set(name, row);
      }
  }
  return [...counts.values()]
    .filter((r) => r.n >= 5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((r) => r.name);
}
export function community(app, User, budget) {
  app.post("/api/shares", async (req, res) => {
    const { look, hours, image } = z
      .object({
        look: id,
        hours: z.union([z.literal(1), z.literal(24), z.literal(168)]),
        image: z.string().max(1500000),
      })
      .parse(req.body);
    if (!(await Outfit.exists({ owner: req.owner, _id: look })))
      fail(404, "Outfit not found.");
    await budget("publish:" + req.owner, 10, 3600);
    const bytes = await photo(image);
    if (bytes.length > 400000) fail(413, "Image too large.");
    const token = randomBytes(24).toString("hex"),
      expires = new Date(Date.now() + hours * 3600000);
    const save = async () => {
      await User.updateOne({ _id: req.owner }, { $inc: { revision: 1 } });
      if (
        (await Share.countDocuments({
          owner: req.owner,
          expires: { $gt: new Date() },
        })) >= 5
      )
        fail(409, "Revoke a link first. Five may be active.");
      await Share.create({
        owner: req.owner,
        look,
        digest: digest(token),
        image: bytes,
        expires,
      });
    };
    if (process.env.VERCEL === "1") await mongoose.connection.transaction(save);
    else await save();
    res.status(201).json({ token, expires });
  });
  app.get("/api/shares", async (req, res) =>
    res.json(
      await Share.find({
        owner: req.owner,
        expires: { $gt: new Date() },
      }).select("look expires"),
    ),
  );
  app.delete("/api/shares/:id", async (req, res) => {
    await Share.deleteOne({ owner: req.owner, _id: id.parse(req.params.id) });
    res.sendStatus(204);
  });
  app.get("/api/community", async (req, res) => {
    const u = await User.findById(req.owner)
      .select("community preferences.ratings")
      .lean();
    if (!u.community) return res.json({ enabled: false, picks: [] });
    const others = await User.find({
      _id: { $ne: req.owner },
      community: true,
      ready: true,
    })
      .select("preferences.ratings -_id")
      .limit(200)
      .lean();
    res.json({
      enabled: true,
      picks: neighbours(
        u.preferences?.ratings,
        others.map((r) => r.preferences?.ratings),
      ),
    });
  });
  app.put("/api/community", async (req, res) => {
    await User.updateOne(
      { _id: req.owner },
      { $set: { community: z.boolean().parse(req.body.enabled) } },
    );
    res.sendStatus(204);
  });
}
