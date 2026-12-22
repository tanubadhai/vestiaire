import mongoose from "mongoose";
import { app } from "../backend/app.js";
let connection;
async function connect() {
  const uri =
    process.env.VESTIAIRE_RETAIL_URI ||
    process.env.MONGODB_URI ||
    process.env.MONGODB_URL;
  if (!uri) throw Error("Missing database configuration");
  mongoose.set("transactionAsyncLocalStorage", true);
  await mongoose.connect(uri, {
    dbName: "vestiaire",
    maxPoolSize: 5,
    minPoolSize: 0,
    maxIdleTimeMS: 30000,
    serverSelectionTimeoutMS: 7000,
  });
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init()),
  );
}
export default async function handler(req, res) {
  try {
    connection ??= connect();
    await connection;
  } catch {
    connection = undefined;
    console.error("Vestiaire database connection unavailable");
    res.setHeader("Cache-Control", "no-store");
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({ error: "Database unavailable. Please try again." }),
    );
    return;
  }
  return app(req, res);
}
