import { connect } from "../../backend/database.js";
import { Garment, Outfit } from "../../backend/models.js";
import { seed } from "../../backend/seed.js";
import { basename, dirname } from "node:path";
import { tmpdir } from "node:os";

if (
  process.env.MONGODB_URI ||
  dirname(process.cwd()) !== tmpdir() ||
  !basename(process.cwd()).startsWith("vestiaire-restart-")
)
  throw Error("Snapshot requires an isolated temporary directory");

const close = await connect();
try {
  if (process.argv[2] === "true") await seed();
  const garments = (await Garment.distinct("_id")).map(String).sort();
  const looks = await Outfit.find().sort({ _id: 1 }).select("items").lean();
  console.log(JSON.stringify({ garments, looks }));
} finally {
  await close();
}
