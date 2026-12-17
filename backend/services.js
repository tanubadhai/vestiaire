import sharp from "sharp";
import { Garment, Outfit, Plan } from "./models.js";
export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}
export async function photo(value) {
  const match =
    typeof value === "string" &&
    /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(value);
  if (!match) fail(400, "Choose a PNG, JPEG or WebP photo.");
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > 5 * 1024 * 1024) fail(413, "Photo exceeds 5 MB.");
  try {
    const decoder = sharp(bytes, { limitInputPixels: 24000000 });
    if ((await decoder.metadata()).format === match[1])
      return await decoder
        .rotate()
        .resize(1000, 1000, { fit: "inside", withoutEnlargement: true })
        .webp()
        .toBuffer();
  } catch {
    /* Decode errors share one public message. */
  }
  fail(400, "Invalid photo. Use a matching format under 24 megapixels.");
}
export async function references(Model, data) {
  if (Model === Outfit) {
    const ids = [...new Set(data.items.map((i) => i.garment))];
    if ((await Garment.countDocuments({ _id: { $in: ids } })) !== ids.length)
      fail(409, "A garment is missing. Reload your wardrobe.");
  }
  if (Model === Plan && !(await Outfit.exists({ _id: data.outfit })))
    fail(409, "Look no longer exists.");
}
export async function remove(Model, id) {
  if (Model === Garment && (await Outfit.exists({ "items.garment": id })))
    fail(409, "Remove this piece from saved looks first.");
  if (Model === Outfit && (await Plan.exists({ outfit: id })))
    fail(409, "Clear this look from your calendar first.");
  if (!(await Model.findByIdAndDelete(id))) fail(404, "Already removed.");
}
// Serialize reference checks and writes within this single local process.
let tail = Promise.resolve();
export function enqueue(work) {
  const next = tail.then(work);
  tail = next.catch(() => {});
  return next;
}
