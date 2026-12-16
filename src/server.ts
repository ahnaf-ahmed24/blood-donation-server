import { createApp } from "./app";
import { connectDB, disconnectDB } from "./config/db";
import env from "./config/env";
import logger from "./utils/logger";

async function bootstrap() {
  await connectDB();

  const app = createApp();

  const server = app.listen(env.port, () => {
    logger.info(`LifeLink API listening on http://localhost:${env.port}`);
    logger.info(`Allowed CORS origins: ${env.corsOrigins.join(", ")}`);
  });

  const shutdown = async (signal: string) => {
    logger.warn(`${signal} received – shutting down gracefully`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    // Failsafe so a hung socket can never keep the process alive forever.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("unhandledRejection", (reason) => {
    logger.error("Unhandled promise rejection", reason);
  });
  process.on("uncaughtException", (error) => {
    logger.error("Uncaught exception", error);
  });
}

bootstrap().catch((error) => {
  logger.error(`Failed to start server: ${error.message}`);
  process.exit(1);
});
