/**
 * Boots a persistent local MongoDB on port 27017 using mongodb-memory-server.
 * Handy for development when you don't want to create an Atlas cluster.
 *
 *   npm run mongo:local
 *
 * Data lives in `.data/mongo` (git-ignored) so it survives restarts.
 * Prefer Atlas in production – just point MONGODB_URI at your cluster.
 */
import { MongoMemoryServer } from "mongodb-memory-server";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dbPath = path.join(root, ".data", "mongo");
fs.mkdirSync(dbPath, { recursive: true });

const port = Number(process.env.MONGO_PORT || 27017);

const mongod = await MongoMemoryServer.create({
  instance: { port, dbPath, storageEngine: "wiredTiger" },
});

console.log(`✅ Local MongoDB running at ${mongod.getUri()} (dbPath: ${dbPath})`);
console.log("   Press Ctrl+C to stop.");

const stop = async () => {
  await mongod.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
