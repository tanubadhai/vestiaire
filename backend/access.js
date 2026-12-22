import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { z } from "zod";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { fail } from "./services.js";

const token = () => randomBytes(24).toString("hex");
const password = z.string().min(12).max(128);
const email = z.string().trim().toLowerCase().max(254).email();
const Challenge = mongoose.model(
  "Challenge",
  new mongoose.Schema({
    digest: { type: String, unique: true },
    challenge: String,
    purpose: String,
    owner: mongoose.Schema.Types.ObjectId,
    version: Number,
    expires: { type: Date, expires: 0 },
  }),
);
import { enabled as mail, deliver } from "./mail.js";
import { setTimeout as wait } from "node:timers/promises";
const binding = (req) => ({
  expectedOrigin:
    (process.env.VERCEL === "1" ? "https://" : "http://") + req.get("host"),
  expectedRPID: req.get("host").split(":")[0],
});
export function installAccess({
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
}) {
  const issue = async (req, res, opts, user, purpose = "access") => {
    const secret = token();
    await Challenge.create({
      digest: fingerprint(secret),
      challenge: opts.challenge,
      purpose,
      owner: user?._id || null,
      version: user?.authVersion,
      expires: new Date(Date.now() + 180000),
    });
    res
      .cookie("vestiaire_flow", secret, { ...options, maxAge: 180000 })
      .json(opts);
  };
  async function consume(req, owner = null, purpose = "access") {
    const secret = req.headers.cookie?.match(
      /(?:^|;\s*)vestiaire_flow=([0-9a-f]{48})(?:;|$)/,
    )?.[1];
    const c =
      secret &&
      (await Challenge.findOneAndDelete({
        digest: fingerprint(secret),
        owner,
        purpose,
        expires: { $gt: new Date() },
      }));
    if (!c) fail(400, "Start the passkey prompt again.");
    return c;
  }
  async function confirm(req) {
    const u = await User.findById(req.owner).select("+hash +salt");
    const { timingSafeEqual } = await import("node:crypto");
    if (
      !u ||
      !timingSafeEqual(
        await passwordHash(password.parse(req.body.password), u.salt),
        u.hash,
      )
    )
      fail(403, "Check your current password.");
    return u;
  }
  async function send(u, kind, sessionDigest) {
    if (!mail) fail(503, "Email delivery is unavailable.");
    await budget("mail:" + u._id, 3, 3600);
    await budget("all-mail", 50, 86400);
    const code =
      kind === "verifyCode" ? randomBytes(6).toString("hex") : token();
    await User.updateOne(
      { _id: u._id },
      {
        $set: {
          ...(kind === "verifyCode"
            ? { verificationSession: sessionDigest }
            : {}),
          [kind]: fingerprint(code),
          [kind + "Until"]: new Date(Date.now() + 900000),
        },
      },
    );
    try {
      await deliver(u.email, kind, code);
    } catch {
      await User.updateOne(
        { _id: u._id, [kind]: fingerprint(code) },
        {
          $unset: {
            [kind]: 1,
            [kind + "Until"]: 1,
            ...(kind === "verifyCode" ? { verificationSession: 1 } : {}),
          },
        },
      );
      console.warn(
        "Vestiaire email not sent. Check Free plan, credits and sender status.",
      );
      fail(503, "Email delivery is unavailable.");
    }
  }
  auth.get("/auth/methods", (_, res) => res.json({ mail }));
  auth.post("/auth/request", limit, async (req, res) => {
    if (!mail) fail(503, "Use your saved recovery code.");
    const started = Date.now();
    const u = await User.findOne({
      email: email.parse(req.body.email),
      verified: true,
      ready: true,
    });
    if (u) await send(u, "mailCode").catch(() => {});
    await wait(Math.max(0, 2400 - (Date.now() - started)));
    res.sendStatus(204);
  });
  auth.post("/auth/reset", limit, async (req, res) => {
    const code = fingerprint(z.string().trim().length(48).parse(req.body.code));
    const query = {
      email: email.parse(req.body.email),
      ready: true,
      $or: [
        { recovery: code },
        ...(mail
          ? [
              {
                verified: true,
                mailCode: code,
                mailCodeUntil: { $gt: new Date() },
              },
            ]
          : []),
      ],
    };
    const salt = randomBytes(16).toString("hex"),
      hash = await passwordHash(password.parse(req.body.password), salt);
    const reset = async () => {
      const user = await User.findOneAndUpdate(query, {
        $set: { salt, hash },
        $inc: { authVersion: 1 },
        $unset: {
          recovery: 1,
          mailCode: 1,
          verifyCode: 1,
          verificationSession: 1,
          verifyCodeUntil: 1,
          passkey: 1,
        },
      });
      if (!user) fail(400, "Invalid or expired recovery code.");
      await Session.deleteMany({ user: user._id });
    };
    if (cloud) await mongoose.connection.transaction(reset);
    else await reset();
    res.clearCookie("vestiaire_session", options).sendStatus(204);
  });
  auth.post("/auth/passkey/start", limit, async (req, res) => {
    const opts = await generateAuthenticationOptions({
      rpID: binding(req).expectedRPID,
      userVerification: "required",
      allowCredentials: [],
    });
    await issue(req, res, opts);
  });
  async function assertion(req, owner = null) {
    const c = await consume(req, owner, owner ? "change" : "access");
    const user = await User.findOne({
      "passkey.id": z.string().min(1).max(2048).parse(req.body.id),
      ready: true,
    }).select("+passkey");
    if (!user || (owner && String(owner) !== String(user._id)))
      fail(400, "Passkey not recognised.");
    const key = user.passkey;
    const v = await verifyAuthenticationResponse({
      response: req.body,
      expectedChallenge: c.challenge,
      ...binding(req),
      requireUserVerification: true,
      credential: {
        id: key.id,
        counter: key.counter,
        publicKey: new Uint8Array(Buffer.from(key.publicKey, "base64")),
      },
    }).catch(() => null);
    if (!v?.verified) fail(400, "Passkey could not be verified.");
    const result = await User.updateOne(
      { _id: user._id, "passkey.id": key.id, "passkey.counter": key.counter },
      { $set: { "passkey.counter": v.authenticationInfo.newCounter } },
    );
    if (!result.matchedCount) fail(400, "Please start again.");
    return user;
  }
  auth.post("/auth/passkey/finish", limit, async (req, res) =>
    signIn(req, res, await assertion(req)),
  );
  return () => {
    auth.post("/auth/change/start", limit, async (req, res) => {
      const user = await User.findById(req.owner).select("+passkey");
      if (!user.passkey) fail(400, "Register a passkey first.");
      const opts = await generateAuthenticationOptions({
        rpID: binding(req).expectedRPID,
        userVerification: "required",
        allowCredentials: [{ id: user.passkey.id }],
      });
      await issue(req, res, opts, user, "change");
    });
    auth.post("/auth/change/finish", limit, async (req, res) => {
      const next = password.parse(req.body.password);
      const u = await assertion(req, req.owner);
      const salt = randomBytes(16).toString("hex"),
        hash = await passwordHash(next, salt);
      const update = async () => {
        const changed = await User.updateOne(
          { _id: req.owner, "passkey.id": u.passkey.id },
          {
            $set: { salt, hash },
            $inc: { authVersion: 1 },
            $unset: {
              recovery: 1,
              mailCode: 1,
              verifyCode: 1,
              verificationSession: 1,
              verifyCodeUntil: 1,
            },
          },
        );
        if (!changed.matchedCount)
          fail(400, "Start again with your current passkey.");
        await Session.deleteMany({ user: req.owner });
      };
      if (cloud) await mongoose.connection.transaction(update);
      else await update();
      res.clearCookie("vestiaire_session", options).sendStatus(204);
    });
    auth.get("/auth/security", async (req, res) => {
      const u = await User.findById(req.owner).select(
        "+recovery +passkey +verificationSession +verifyCode",
      );
      res.json({
        backup: !!u.recovery,
        passkey: !!u.passkey,
        verified: !!u.verified,
        pendingUntil:
          u.verifyCode && u.verifyCodeUntil > Date.now()
            ? u.verifyCodeUntil
            : null,
        confirmedHere:
          !!u.verifyCode &&
          !!req.sessionDigest &&
          u.verificationSession === req.sessionDigest,
        mail,
      });
    });
    auth.post("/auth/verify", limit, async (req, res) => {
      if (!mail) fail(503, "Email delivery is unavailable.");
      if (req.body.code === undefined || req.body.code === "") {
        const user = await confirm(req);
        if (user.verified) return res.sendStatus(204);
        await send(user, "verifyCode", req.sessionDigest);
        return res.sendStatus(204);
      }
      const code = z
        .string()
        .max(256)
        .parse(req.body.code)
        .replace(/[\s-]/g, "")
        .toLowerCase();
      if (!/^(?:[a-f0-9]{12}|[a-f0-9]{48})$/.test(code))
        fail(
          400,
          "Paste the complete code from your newest verification email.",
        );
      const pending = await User.findById(req.owner).select(
        "+verifyCode +verificationSession",
      );
      if (!pending?.verifyCode || !(pending.verifyCodeUntil > Date.now()))
        fail(400, "No active code. Request a new verification email.");
      const sameSession =
        !!req.sessionDigest &&
        pending.verificationSession === req.sessionDigest;
      if (!sameSession) await confirm(req);
      await budget("verify-attempt:" + req.owner, 10, 900);
      const result = await User.updateOne(
        {
          _id: req.owner,
          verifyCode: fingerprint(code),
          verifyCodeUntil: { $gt: new Date() },
          ...(sameSession ? { verificationSession: req.sessionDigest } : {}),
        },
        {
          $set: { verified: true },
          $unset: { verifyCode: 1, verifyCodeUntil: 1, verificationSession: 1 },
        },
      );
      if (!result.matchedCount)
        fail(
          400,
          "Code does not match. Open the newest “Verify your Vestiaire email” message and copy its code.",
        );
      res.sendStatus(204);
    });
    auth.post("/auth/backup", limit, async (req, res) => {
      const u = await confirm(req),
        code = token();
      const result = await User.updateOne(
        { _id: req.owner, hash: u.hash },
        { $set: { recovery: fingerprint(code) } },
      );
      if (!result.matchedCount) fail(403, "Sign in again.");
      res.json({ code });
    });
    auth.post("/auth/enroll", limit, async (req, res) => {
      const user = await confirm(req);
      const opts = await generateRegistrationOptions({
        rpName: "Vestiaire",
        rpID: binding(req).expectedRPID,
        userName: user.email,
        userID: new Uint8Array(Buffer.from(String(user._id))),
        attestationType: "none",
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "required",
        },
      });
      await issue(req, res, opts, user);
    });
    auth.post("/auth/enroll/finish", limit, async (req, res) => {
      const c = await consume(req, req.owner);
      const v = await verifyRegistrationResponse({
        response: req.body,
        ...binding(req),
        expectedChallenge: c.challenge,
        requireUserVerification: true,
      }).catch(() => null);
      if (!v?.verified) fail(400, "Passkey could not be registered.");
      const { id, publicKey, counter } = v.registrationInfo.credential;
      const result = await User.updateOne(
        { _id: req.owner, authVersion: c.version || { $in: [null, 0] } },
        {
          $set: {
            passkey: {
              id,
              counter,
              publicKey: Buffer.from(publicKey).toString("base64"),
            },
          },
        },
      );
      if (!result.matchedCount) fail(403, "Sign in again.");
      res.sendStatus(204);
    });
    auth.post("/auth/unlink", limit, async (req, res) => {
      await confirm(req);
      await User.updateOne({ _id: req.owner }, { $unset: { passkey: 1 } });
      res.sendStatus(204);
    });
  };
}
