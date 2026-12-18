import mongoose from "mongoose";
import env from "./env";
import logger from "../utils/logger";

type ConnectionState = "disconnected" | "connected" | "connecting" | "disconnecting";

let connectionPromise: Promise<typeof mongoose> | null = null;

export async function connectDB(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) return mongoose;
  if (connectionPromise) return connectionPromise;

  mongoose.set("strictQuery", true);

  connectionPromise = mongoose
    .connect(env.mongoUri, {
      serverSelectionTimeoutMS: 10000,
      autoIndex: true,
    })
    .then((instance) => {
      logger.info(`MongoDB connected → ${instance.connection.name}`);
      return instance;
    })
    .catch((error) => {
      connectionPromise = null;
      // Surface the driver's root cause (DNS, refused socket, TLS, auth) so a
      // failing deploy can be diagnosed from logs alone.
      const cause = (error as { cause?: { code?: string; message?: string } }).cause;
      logger.error(
        `MongoDB connection failed: ${error.name}: ${error.message}` +
          (cause ? ` | cause: ${cause.code ?? ""} ${cause.message ?? ""}` : "")
      );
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
