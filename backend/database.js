import mongoose from "mongoose";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
export async function connect(test = false) {
  let uri = !test && process.env.MONGODB_URI,
    server;
  if (!uri) {
    const { MongoMemoryServer } = await import("mongodb-memory-server-core");
    const path = "C:/Program Files/MongoDB/Server/8.0/bin/mongod.exe";
    const systemBinary =
      process.env.MONGOMS_SYSTEM_BINARY ||
      (existsSync(path) ? path : undefined);
    const dbPath = test ? undefined : resolve(".local/db");
    if (dbPath) mkdirSync(dbPath, { recursive: true });
    server = await MongoMemoryServer.create({
      binary: { systemBinary, version: "8.0.13" },
      instance: { dbPath, storageEngine: "wiredTiger" },
    });
    uri = server.getUri("vestiaire");
  }
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    writeConcern: { w: 1, j: true },
  });
  return async () => {
    if (server && !test)
      await mongoose.connection.db.admin().command({ fsync: 1 });
    await mongoose.disconnect();
    await server?.stop({ doCleanup: test });
  };
}
