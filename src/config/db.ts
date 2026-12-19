import mongoose from "mongoose";
import { MongoClient } from "mongodb";
import dns from "dns";
import net from "net";
import env from "./env";
import logger from "../utils/logger";

type ConnectionState = "disconnected" | "connected" | "connecting" | "disconnecting";

let connectionPromise: Promise<typeof mongoose> | null = null;

/** Every host in the connection string, without credentials or ports. */
function seedHosts(uri: string): string[] {
  const authority = uri.replace(/^mongodb(\+srv)?:\/\//, "").split("/")[0];
  return [...new Set(authority.split(","))].map((entry) => (entry.split("@").pop() ?? "").split(":")[0]);
}

/**
 * DNS + TCP reachability for every seed host. Logged when a connect fails so a
 * broken deploy can be told apart from an Atlas-side rejection without a
 * reproducible local environment.
 */
async function diagnose(uri: string): Promise<string> {
  const seeds = seedHosts(uri);
  const resolved = await Promise.all(
    seeds.map(
      (seed) =>
        new Promise<string>((resolve) =>
          dns.lookup(seed, (error, address) =>
            resolve(`${seed}→${error ? `ERR:${(error as NodeJS.ErrnoException).code}` : address}`)
          )
        )
    )
  );

  const first = resolved[0]?.split("→")[1] ?? "";
  const reachable = await new Promise<string>((resolve) => {
    if (!first || first.startsWith("ERR")) return resolve("tcp-skipped");
    const socket = net.connect(27017, first);
    socket.setTimeout(8000, () => {
      socket.destroy();
      resolve("tcp-timeout");
    });
    socket.once("connect", () => {
      socket.end();
      resolve("tcp-open");
    });
    socket.once("error", (error) => resolve(`tcp-error:${(error as NodeJS.ErrnoException).code}`));
  });

  return ` | seeds ${resolved.join(", ")} ${reachable}`;
}

/**
 * Walks the error chain – the driver nests per-server failures under `cause`,
 * and mongoose wraps that again, so a flat `error.message` hides the cause.
 */
function describeError(error: unknown): string {
  const parts: string[] = [];
  let current = error as
    | {
        name?: string;
        message?: string;
        code?: unknown;
        errors?: unknown[];
        cause?: unknown;
        reason?: { name?: string; message?: string };
      }
    | undefined;
  let depth = 0;
  while (current && depth < 5) {
    parts.push(`${current.name ?? "Error"}: ${current.message ?? ""}`.trim());
    if (current.code !== undefined) parts.push(`code=${current.code}`);
    if (current.reason) parts.push(`reason=${current.reason.name}:${current.reason.message}`);
    if (Array.isArray(current.errors)) {
      parts.push(
        `errors=[${current.errors
          .map((entry) => {
            const item = entry as { name?: string; code?: unknown; message?: string };
            return `${item.name ?? "?"}:${item.code ?? ""}:${item.message ?? ""}`;
          })
          .join(" ; ")}]`
      );
    }
    current = current.cause as typeof current;
    depth++;
  }
  return parts.join(" | ");
}

/**
 * Opens the socket with the bare driver and then hands the live client to
 * mongoose through `Connection#setClient`.
 *
 * mongoose builds its own MongoClient while the serverless instance is still
 * starting up and loses that race on Vercel, even though the identical URI
 * opened a moment later by the driver connects immediately. Letting the driver
 * own the socket and mongoose own the models keeps both behaviours we want.
 */
async function openConnection(): Promise<typeof mongoose> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= 3; attempt++) {
    const client = new MongoClient(env.mongoUri, {
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
      maxPoolSize: 20,
    });

    try {
      await client.connect();

      if (mongoose.connection.readyState === 1) {
        await client.close().catch(() => undefined);
        return mongoose;
      }
      // A previous failed `mongoose.connect()` leaves the state at "connecting".
      // `readyState` is read-only in the typings but has a runtime setter.
      if (mongoose.connection.readyState !== 0) {
        (mongoose.connection as unknown as { readyState: number }).readyState = 0;
      }
      mongoose.connection.setClient(client);
      return mongoose;
    } catch (error) {
      lastError = error;
      await client.close().catch(() => undefined);
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 700 * attempt));
    }
  }

  // Last resort: fall back to mongoose's own connector rather than stay down.
  try {
    return await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 8000, autoIndex: true });
  } catch (error) {
    throw lastError ?? error;
  }
}

export async function connectDB(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (connectionPromise) return connectionPromise;

  mongoose.set("strictQuery", true);

  connectionPromise = openConnection()
    .then((instance) => {
      logger.info(`MongoDB connected → ${instance.connection.name}`);
      return instance;
    })
    .catch(async (error) => {
      connectionPromise = null;
      let detail = "";
      try {
        detail = await diagnose(env.mongoUri);
      } catch {
        detail = " | diagnosis unavailable";
      }
      logger.error(`MongoDB connection failed: ${describeError(error)}${detail}`);
      throw error;
    });

  return connectionPromise;
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    connectionPromise = null;
    logger.info("MongoDB connection closed");
  }
}

export function connectionState(): ConnectionState {
  const states: Record<number, ConnectionState> = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return states[mongoose.connection.readyState] ?? "disconnected";
}

export default connectDB;
