import express from "express";
import { z } from "zod";
import { resources, id, Garment } from "./models.js";
import { enqueue, fail, photo, references, remove } from "./services.js";
export const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  if (
    !["localhost", "127.0.0.1"].includes(req.hostname) ||
    (req.headers.origin && req.headers.origin !== "http://" + req.headers.host)
  )
    return res.status(403).json({ error: "Local access only." });
  next();
});
app.use("/api", express.json({ limit: "7mb" }));
app.get("/api/photo/:id", async (req, res) => {
  const g = await Garment.findById(id.parse(req.params.id)).select("+image");
  if (!g?.image) fail(404, "Photo not found.");
  res.type("webp").send(g.image);
});
for (const [key, [Model, schema]] of Object.entries(resources)) {
  const path = "/api/" + key;
  app.get(path, async (req, res) =>
    res.json(await Model.find().sort({ createdAt: 1, _id: 1 })),
  );
  app.get(path + "/:id", async (req, res) => {
    const row = await Model.findById(id.parse(req.params.id));
    if (!row) fail(404, "Record not found.");
    res.json(row);
  });
  const write = (req, res) =>
    enqueue(async () => {
      const keyId = req.params.id && id.parse(req.params.id);
      if (req.method === "DELETE") {
        await remove(Model, keyId);
        return res.sendStatus(204);
      }
      const data = (
        req.method === "PATCH" ? z.object({ favorite: z.boolean() }) : schema
      ).parse(req.body);
      if (req.method !== "PATCH") {
        await references(Model, data);
        if (Model === Garment) {
          if (!keyId || req.body.image !== undefined) {
            data.image = await photo(req.body.image);
            data.asset = null;
          }
          if (keyId && data.price === undefined) data.price = null;
        }
      }
      const result = keyId
        ? await Model.findByIdAndUpdate(
            keyId,
            { $set: data },
            { returnDocument: "after", runValidators: true },
          )
        : await Model.create(data);
      if (!result) fail(404, "Record not found.");
      const out = result.toObject();
      delete out.image;
      res.status(keyId ? 200 : 201).json(out);
    });
  app.post(path, write);
  app.put(path + "/:id", write);
  if (key !== "plans") app.patch(path + "/:id", write);
  app.delete(path + "/:id", write);
}
app.use("/api", (req, res) =>
  res.status(404).json({ error: "Unknown endpoint." }),
);
app.use((err, req, res, next) => {
  if (err instanceof z.ZodError) {
    const issue = err.issues[0];
    return res
      .status(400)
      .json({
        error: (issue.path.join(".") || "Input") + " — " + issue.message,
      });
  }
  if (err.code === 11000)
    return res.status(409).json({ error: "That date already has a look." });
  const status = err.status || 500;
  res
    .status(status)
    .json({
      error:
        status >= 500
          ? "Database unavailable. Try again."
          : err.type
            ? "Invalid request body."
            : err.message,
    });
});
