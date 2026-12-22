import { connect } from "../../backend/database.js";
import { Garment, Outfit } from "../../backend/models.js";
import request from "supertest";
import { app } from "../../backend/app.js";
import { basename, dirname } from "node:path";
import { tmpdir } from "node:os";

if (
  !process.env.VESTIAIRE_DATA_DIR?.startsWith(process.cwd()) ||
  process.env.VESTIAIRE_RETAIL_URI ||
  dirname(process.cwd()) !== tmpdir() ||
  !basename(process.cwd()).startsWith("vestiaire-restart-")
)
  throw Error("Snapshot requires an isolated temporary directory");

const close = await connect();
try {
  const api = request.agent(app);
  const login = {
    name: "Restart",
    email: "test@example.test",
    password: "restart test 123",
    starter: "small",
  };
  if (process.argv[2] === "true") {
    await api.post("/api/auth/register").send(login).expect(201);
    await api
      .post("/api/notes")
      .send({
        name: "Feedback",
        kind: "feedback",
        payload: { text: "More linen" },
      })
      .expect(201);
  } else await api.post("/api/auth/login").send(login).expect(200);
  const feedback = (await api.get("/api/notes").expect(200)).body[0].payload
    .text;
  const garments = (await Garment.distinct("_id")).map(String).sort();
  const looks = await Outfit.find().sort({ _id: 1 }).select("items").lean();
  console.log(JSON.stringify({ garments, looks, feedback }));
} finally {
  await close();
}
