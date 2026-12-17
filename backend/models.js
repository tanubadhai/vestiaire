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
    new mongoose.Schema(shape, { timestamps: true, versionKey: false }),
  );
export const Garment = model("Garment", {
  ...fields,
  category: String,
  subcategory: String,
  colour: String,
  season: String,
  brand: String,
  price: Number,
  image: { type: Buffer, select: false },
  asset: String,
});
export const Outfit = model("Outfit", {
  ...fields,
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
export const Plan = model("Plan", {
  date: { type: String, unique: true },
  outfit: ref("Outfit"),
});
export const resources = {
  garments: [
    Garment,
    z.object({
      ...shared,
      category: z.enum([
        "Tops",
        "Bottoms",
        "Outerwear",
        "Dresses",
        "Shoes",
        "Accessories",
      ]),
      subcategory: short.optional(),
      colour: short.min(1),
      season: short.optional(),
      brand: short.optional(),
      price: z.number().nonnegative().optional(),
    }),
  ],
  outfits: [
    Outfit,
    z.object({ ...shared, items: z.array(item).min(1).max(40) }),
  ],
  plans: [Plan, z.object({ date: z.iso.date(), outfit: id })],
};
export { id };
