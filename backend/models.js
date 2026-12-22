import { categories } from "../frontend/src/catalog.js";
import mongoose from "mongoose";
import { z } from "zod";
const id = z.string().regex(/^[a-f0-9]{24}$/);
const short = z.string().trim().max(100);
const shared = {
  name: short.min(1),
  occasion: short.optional(),
  aesthetic: short.optional(),
  notes: z.string().max(2000).optional(),
  favorite: z.boolean().optional(),
};
const position = z.number().min(0).max(100);
const item = z.object({
  garment: id,
  x: position,
  y: position,
  size: z.number().min(10).max(100),
  angle: z.number().min(-180).max(180),
});
const title = short.min(1);
export const preference = z.discriminatedUnion("key", [
  z.object({ key: z.literal("theme"), value: z.enum(["light", "dark"]) }),
  z.object({
    key: z.literal("ratings"),
    value: z
      .array(
        z.object({
          name: title,
          vote: z.enum(["like", "dislike", "skip"]),
          date: z.iso.date(),
          reason: z.enum(["Colour", "Fit", "Occasion", "Weather"]).optional(),
        }),
      )
      .max(256)
      .refine((rows) => new Set(rows.map((r) => r.name)).size === rows.length),
  }),
  z.object({
    key: z.literal("pins"),
    value: z
      .array(z.object({ name: title, board: short.min(1).max(40) }))
      .max(500),
  }),
  z.object({ key: z.literal("recent"), value: z.array(id).max(10) }),
]);
export const draft = z.object({
  key: z.string().regex(/^studio-(new|[0-9a-f]{24})$/),
  value: z.array(item).max(40).nullable(),
});
const fields = {
  name: { type: String, required: true },
  occasion: String,
  aesthetic: String,
  notes: String,
  favorite: { type: Boolean, default: false },
};
const ref = (model) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: model,
  required: true,
});
const model = (name, shape) =>
  mongoose.model(
    name,
    new mongoose.Schema(
      {
        owner: { ...ref("User"), immutable: true, index: true, select: false },
        ...shape,
      },
      { timestamps: true, versionKey: false },
    ),
  );
export const Garment = model("Garment", {
  ...fields,
  category: String,
  subcategory: String,
  colour: String,
  season: String,
  brand: String,
  price: Number,
  owned: Boolean,
  folder: String,
  state: String,
  purchased: String,
  weight: Number,
  image: { type: Buffer, select: false },
  asset: String,
  chosen: Boolean,
});
export const Outfit = model("Outfit", {
  ...fields,
  madeByUser: Boolean,
  background: String,
  items: [
    {
      _id: false,
      garment: ref("Garment"),
      x: Number,
      y: Number,
      size: Number,
      angle: Number,
    },
  ],
});
// Separate collection preserves the legacy calendar's global date index.
const planSchema = new mongoose.Schema(
  {
    owner: { ...ref("User"), immutable: true, select: false },
    date: { type: String, required: true },
    outfit: ref("Outfit"),
  },
  { timestamps: true, versionKey: false },
);
planSchema.index({ owner: 1, date: 1 }, { unique: true });
export const Plan = mongoose.model("AccountPlan", planSchema);
const Note = model("Note", {
  kind: String,
  name: String,
  payload: mongoose.Schema.Types.Mixed,
});
const keys = z.array(id).max(500);
const saved = z
  .object({
    name: short.min(1),
    kind: z.enum([
      "quiz",
      "challenge",
      "wear",
      "wish",
      "feedback",
      "trip",
      "capsule",
      "board",
      "issue",
      "palette",
    ]),
    payload: z.object({
      date: z.iso.date().optional(),
      end: z.iso.date().optional(),
      garments: keys.optional(),
      outfits: keys.optional(),
      checked: keys.optional(),
      score: z.number().min(0).max(100).optional(),
      price: z.number().nonnegative().optional(),
      text: z.string().max(2000).optional(),
      answers: z
        .array(z.object({ piece: id, tag: short.min(1) }))
        .length(8)
        .optional(),
      tags: z.array(short).max(100).optional(),
      background: short.optional(),
      layers: z
        .array(
          z.object({
            source: z
              .string()
              .max(600000)
              .refine((v) =>
                /^(?:[a-f0-9]{24}|data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+)$/.test(
                  v,
                ),
              )
              .optional(),
            text: short.optional(),
            colour: short.optional(),
            x: position,
            y: position,
            size: position.min(1),
            angle: z.number().min(-180).max(180),
          }),
        )
        .max(40)
        .optional(),
    }),
  })
  .superRefine(({ kind, payload: p }, ctx) => {
    const required = {
      quiz: p.answers?.length === 8 && p.date,
      feedback: p.text?.trim().length,
      challenge: p.outfits?.length && p.score != null,
      wear: p.date && p.garments?.length && p.garments.length <= 180,
      trip:
        p.garments?.length &&
        p.tags?.length === 3 &&
        p.checked &&
        p.date &&
        p.end &&
        p.end >= p.date &&
        p.outfits?.length,
      capsule: p.date && p.garments?.length,
      board: p.layers?.length,
      issue: p.outfits?.length,
      palette: p.tags?.length,
      wish: true,
    };
    if (!required[kind] || JSON.stringify(p).length > 4000000)
      ctx.addIssue({
        code: "custom",
        message: "Incomplete entry or images too large (4 MB total).",
      });
  });
export const resources = {
  notes: [Note, saved],
  garments: [
    Garment,
    z.object({
      ...shared,
      category: z.enum(categories),
      subcategory: short.optional(),
      colour: short.min(1),
      season: short.optional(),
      brand: short.optional(),
      state: z
        .enum(["Ready", "Laundry", "Repair", "Donate", "Resell"])
        .optional(),
      folder: short.optional(),
      owned: z.boolean().optional(),
      purchased: z.union([z.literal(""), z.iso.date()]).optional(),
      weight: z.number().min(0).max(50000).optional(),
      price: z.number().nonnegative().optional(),
    }),
  ],
  outfits: [
    Outfit,
    z.object({
      ...shared,
      background: short.optional(),
      items: z.array(item).min(1).max(40),
    }),
  ],
  plans: [Plan, z.object({ date: z.iso.date(), outfit: id })],
};
export { id, Note };
