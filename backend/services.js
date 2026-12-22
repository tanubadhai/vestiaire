import sharp from "sharp";
import { Garment, Outfit, Plan, Note } from "./models.js";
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
export async function references(Model, data, owner) {
  if (Model === Note) {
    const p = data.payload;
    if (data.kind === "quiz") {
      const garments = await Garment.find({
        owner,
        _id: { $in: p.answers.map((a) => a.piece) },
      }).select("aesthetic");
      const tags = p.answers.map(({ piece, tag }) => {
        if (
          !garments.some((g) => String(g._id) === piece && g.aesthetic === tag)
        )
          fail(409, "A quiz piece changed. Please restart the quiz.");
        return tag;
      });
      // Keep the first choice in a tie. Preserve the answer snapshot if a piece is later deleted.
      const count = (t) => tags.filter((v) => v === t).length;
      data.name = [...tags].sort((a, b) => count(b) - count(a))[0];
      data.payload = { date: p.date, answers: p.answers, tags };
    }
    const ids = [
      ...new Set([
        ...(p.garments || []),
        ...(p.layers || [])
          .map((l) => l.source)
          .filter((s) => s?.length === 24),
      ]),
    ];
    if (
      (await Garment.countDocuments({ owner, _id: { $in: ids } })) !==
      ids.length
    )
      fail(409, "A referenced piece is missing.");
    const looks = [...new Set(p.outfits || [])];
    if (looks.length) {
      const linked = await Outfit.find({ owner, _id: { $in: looks } })
        .select("aesthetic")
        .lean();
      if (linked.length !== looks.length)
        fail(409, "A referenced outfit is missing.");
      // Keep the style at wear time even if a saved look is restyled later.
      if (data.kind === "wear" && linked.length === 1)
        p.wornStyle = linked[0].aesthetic || "";
    }
    if (p.checked?.some((k) => !ids.includes(k)))
      fail(400, "Check only packed pieces.");
  }
  if (Model === Outfit) {
    const ids = [...new Set(data.items.map((i) => i.garment))];
    if (
      (await Garment.countDocuments({ owner, _id: { $in: ids } })) !==
      ids.length
    )
      fail(409, "A garment is missing. Reload your wardrobe.");
  }
  if (Model === Plan && !(await Outfit.exists({ owner, _id: data.outfit })))
    fail(409, "Look no longer exists.");
}
export async function remove(Model, id, owner) {
  if (
    Model === Garment &&
    (await Outfit.exists({ owner, "items.garment": id }))
  )
    fail(409, "Remove this piece from saved looks first.");
  if (Model === Outfit && (await Plan.exists({ owner, outfit: id })))
    fail(409, "Clear this look from your calendar first.");
  if (
    Model === Garment &&
    (await Note.exists({
      owner,
      $or: [{ "payload.garments": id }, { "payload.layers.source": id }],
    }))
  )
    fail(409, "This piece is in a saved activity. Remove that entry first.");
  if (Model === Outfit && (await Note.exists({ owner, "payload.outfits": id })))
    fail(409, "This look is in a saved activity. Remove that entry first.");
  if (!(await Model.findOneAndDelete({ _id: id, owner })))
    fail(404, "Already removed.");
}
// Serialize reference checks and writes within this single local process.
let tail = Promise.resolve();
export function enqueue(work) {
  const next = tail.then(work);
  tail = next.catch(() => {});
  return next;
}
