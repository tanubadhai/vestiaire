import express from "express";
import { resolve } from "node:path";
import { app } from "./app.js";
import { connect } from "./database.js";
import { seed } from "./seed.js";
const close = await connect();
const mode = process.argv[2];
if (mode === "seed") {
  try {
    await seed();
  } finally {
    await close();
  }
} else {
  if (mode === "production") {
    app.use(express.static("frontend/dist"));
    app.get("/{*path}", (req, res) =>
      res.sendFile(resolve("frontend/dist/index.html")),
    );
  } else {
    const { createServer } = await import("vite");
    const vite = await createServer({
      root: "frontend",
      server: { middlewareMode: true, hmr: false },
    });
    app.use(vite.middlewares);
  }
  const port = Number(process.env.PORT || 4173);
  const server = app.listen(port, "127.0.0.1", () =>
    console.log("http://127.0.0.1:" + port),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, async () => {
      server.close();
      await close();
      process.exit();
    });
}
