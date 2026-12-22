import { User } from "./auth.js";
import express from "express";
import { resolve } from "node:path";
import { app } from "./app.js";
import { connect } from "./database.js";
import { seed } from "./seed.js";
const close = await connect();
const mode = process.argv[2];
if (mode === "seed") {
  try {
    const email = process.argv[3]?.trim().toLowerCase();
    if (!email)
      throw Error(
        "Supply an existing account email with npm run seed -- email",
      );
    const user = await User.findOne({ email, ready: true });
    if (!user) throw Error("Create this account first.");
    await seed(user._id);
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
  const port = Number(process.env.V2_PORT || 4273);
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
