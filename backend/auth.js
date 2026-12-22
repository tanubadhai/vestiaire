import { Activity, count } from "./pulse.js";
import { installAccess } from "./access.js";
import { Share, view } from "./community.js";
import { catalog } from "../frontend/src/catalog.js";
import express from "express";
import mongoose from "mongoose";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { fail } from "./services.js";
import { seed } from "./seed.js";
import { Garment, Outfit, Plan, Note } from "./models.js";

export const User = mongoose.model(
  "User",
  new mongoose.Schema(
    {
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      salt: { type: String, required: true, select: false },
      hash: { type: Buffer, required: true, select: false },
      preferences: { type: Map, of: mongoose.Schema.Types.Mixed, default: {} },
      collectionVersion: Number,
      authVersion: { type: Number, default: 0 },
      community: { type: Boolean, index: true, default: false },
      recovery: { type: String, select: false },
      verified: Boolean,
      analytics: Boolean,
      analyticsNoticeSeen: Boolean,
      catalogueTrends: Boolean,
      opinion: String,
      mailCode: { type: String, select: false },
      mailCodeUntil: Date,
      verifyCode: { type: String, select: false },
      verifyCodeUntil: Date,
      verificationSession: { type: String, select: false },
      passkey: { type: mongoose.Schema.Types.Mixed, select: false },
      revision: { type: Number, default: 0 },
      ready: { type: Boolean, default: false },
    },
    { timestamps: true },
  ),
);
User.schema.index({ "passkey.id": 1 }, { unique: true, sparse: true });
export const Session = mongoose.model(
  "Session",
  new mongoose.Schema({
    version: Number,
    digest: { type: String, unique: true, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, expires: 0, required: true },
  }),
);
const credentials = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(12).max(128),
});
const registration = credentials.extend({
  name: z.string().trim().min(1).max(60),
  analytics: z.boolean().default(true),
  starter: z.enum(["full", "small", "empty"]).default("full"),
});
const derive = promisify(scrypt);
function passwordHash(password, salt) {
  return derive(password, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 192 * 1024 * 1024,
  });
}
const cookie = "vestiaire_session";
const cloud = process.env.VERCEL === "1";
const options = {
  secure: cloud,
  httpOnly: true,
  sameSite: "strict",
  path: "/api",
};
const duration = 7 * 86400000;
const fingerprint = (value) => createHash("sha256").update(value).digest("hex");
function current(req) {
  const token = req.headers.cookie
    ?.split(/;\s*/)
    .find((c) => c.startsWith(cookie + "="))
    ?.slice(cookie.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? fingerprint(token) : null;
}
function profile({ _id, name, email }) {
  return { id: _id, name, email };
}
async function signIn(req, res, user, status = 200) {
  const token = randomBytes(32).toString("hex");
  if (current(req)) await Session.deleteOne({ digest: current(req) });
  await Session.create({
    user: user._id,
    version: user.authVersion || 0,
    digest: fingerprint(token),
    expiresAt: new Date(Date.now() + duration),
  });
  res
    .cookie(cookie, token, { ...options, maxAge: duration })
    .status(status)
    .json(profile(user));
}
export const auth = express.Router();
auth.use("/auth", express.json({ limit: "20kb" }));
// Local-only budget bounds work and memory for password derivation.
let attempts = [],
  active = 0;
const Budget = mongoose.model(
  "AuthBudget",
  new mongoose.Schema({
    _id: String,
    count: Number,
    expires: { type: Date, expires: 0 },
  }),
);
export async function budget(scope, max, seconds = 60) {
  const now = Date.now(),
    ms = seconds * 1000;
  const bucket = await Budget.findByIdAndUpdate(
    fingerprint(scope + ":" + Math.floor(now / ms)),
    { $inc: { count: 1 }, $setOnInsert: { expires: new Date(now + 2 * ms) } },
    { upsert: true, returnDocument: "after" },
  );
  if (bucket.count > max)
    fail(429, "Too many requests. Please try again later.");
}
async function limit(req, res, next) {
  if (cloud) {
    const ip =
      req.get("x-vercel-forwarded-for") || req.get("x-forwarded-for") || req.ip;
    if (req.route.path === "/auth/register")
      await budget("signup:" + ip, 5, 600);
    const key = fingerprint(ip + ":" + Math.floor(Date.now() / 60000));
    const bucket = await Budget.findByIdAndUpdate(
      key,
      {
        $inc: { count: 1 },
        $setOnInsert: { expires: new Date(Date.now() + 120000) },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (bucket.count > 15)
      fail(429, "Please wait a minute before trying again.");
  }
  attempts = attempts.filter((t) => Date.now() - t < 60000);
  if (active >= 2 || attempts.length >= 20)
    return res
      .status(429)
      .json({ error: "Please wait a minute before trying again." });
  attempts.push(Date.now());
  active++;
  res.once("close", () => active--);
  next();
}
auth.post("/auth/register", limit, async (req, res) => {
  const { name, email, password, starter, analytics } = registration.parse(
    req.body,
  );
  if (cloud) await budget("all-signups", 40, 3600);
  await count("submitted");
  const salt = randomBytes(16).toString("hex");
  const user = await User.create({
    name,
    email,
    salt,
    hash: await passwordHash(password, salt),
    analytics,
    analyticsNoticeSeen: true,
    catalogueTrends: false,
  });
  const owner = user._id;
  try {
    if (cloud) {
      await seed(owner);
      user.collectionVersion = 2;
    } else if (starter !== "empty") await seed(owner, starter === "full");
    user.ready = true;
    await user.save();
  } catch (error) {
    await Promise.all([
      Garment.deleteMany({ owner }),
      Outfit.deleteMany({ owner }),
      User.deleteOne({ _id: owner }),
    ]);
    throw error;
  }
  await count("completed");
  await signIn(req, res, user, 201);
});
auth.post("/auth/login", limit, async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const user = await User.findOne({ email, ready: true }).select("+salt +hash");
  const hash = await passwordHash(
    password,
    user?.salt ?? randomBytes(16).toString("hex"),
  );
  if (!user || !timingSafeEqual(hash, user.hash))
    fail(401, "Email or password is incorrect.");
  await signIn(req, res, user);
});
auth.post("/auth/logout", async (req, res) => {
  const digest = current(req);
  if (digest) await Session.deleteOne({ digest });
  res.clearCookie(cookie, options).sendStatus(204);
});
const secure = installAccess({
  auth,
  User,
  Session,
  limit,
  signIn,
  passwordHash,
  fingerprint,
  budget,
  options,
  cloud,
});
auth.post("/auth/view", view);
auth.use(async (req, res, next) => {
  const digest = current(req);
  const session =
    digest &&
    (await Session.findOne({ digest, expiresAt: { $gt: new Date() } }).populate(
      "user",
      "name email ready collectionVersion authVersion",
    ));
  if (
    !session?.user?.ready ||
    (session.version || 0) !== (session.user.authVersion || 0)
  )
    fail(401, "Please sign in to your wardrobe.");
  req.owner = session.user._id;
  if (req.get("X-Account") && req.get("X-Account") !== String(req.owner))
    fail(401, "Account changed. Reload to continue.");
  // Claim and populate together so simultaneous tabs cannot duplicate starter pieces.
  if (cloud && (session.user.collectionVersion || 0) < 2) {
    await mongoose.connection.transaction(async () => {
      const claimed = await User.updateOne(
        {
          _id: req.owner,
          collectionVersion: session.user.collectionVersion ?? null,
        },
        { $set: { collectionVersion: 2 } },
      );
      if (claimed.modifiedCount) {
        if (!session.user.collectionVersion) await seed(req.owner, true, true);
        else
          await Garment.insertMany(
            catalog.slice(436, 450).map((g) => ({ ...g, owner: req.owner })),
          );
      }
    });
  }
  req.sessionDigest = session.digest;
  req.profile = profile(session.user);
  next();
});
secure();
auth.get("/auth/sessions", async (req, res) => {
  const rows = await Session.find({
    user: req.owner,
    expiresAt: { $gt: new Date() },
  }).sort({ expiresAt: -1 });
  res.json(
    rows.map((r) => ({
      current: r.digest === current(req),
      expires: r.expiresAt,
    })),
  );
});
auth.post("/auth/revoke", async (req, res) => {
  await Session.deleteMany({ user: req.owner, digest: { $ne: current(req) } });
  res.sendStatus(204);
});
auth.post("/auth/erase", limit, async (req, res) => {
  const user = await User.findById(req.owner).select("+salt +hash");
  const secret = z.string().min(12).max(128).parse(req.body.password);
  if (!timingSafeEqual(await passwordHash(secret, user.salt), user.hash))
    fail(403, "Check your password.");
  const erase = async () => {
    await User.deleteOne({ _id: req.owner });
    await Session.deleteMany({ user: req.owner });
    for (const model of [Activity, Share, Note, Plan, Outfit, Garment])
      await model.deleteMany({ owner: req.owner });
  };
  if (cloud) await mongoose.connection.transaction(erase);
  else await erase();
  res.clearCookie(cookie, options).sendStatus(204);
});
auth.get("/auth/me", (req, res) => res.json(req.profile));
