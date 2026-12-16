import express, { Application } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import corsMiddleware from "./config/cors";
import routes from "./routes";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler";
import { connectionState } from "./config/db";
import env from "./config/env";

export function createApp(): Application {
  const app = express();

  // --- security & platform basics -----------------------------------------
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: false }));

  // --- CORS (explicit allow-list, never a wildcard) ------------------------
  app.use(corsMiddleware);

  // --- body parsing --------------------------------------------------------
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // --- global rate limit ---------------------------------------------------
  app.use(
    "/api/",
    rateLimit({
      windowMs: 60 * 1000,
      limit: 300,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { success: false, message: "Too many requests – please slow down." },
    })
  );

  // --- health check (used by uptime monitors / deployment smoke tests) -----
  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      success: true,
      message: "LifeLink API is running",
      env: env.nodeEnv,
      database: connectionState(),
      timestamp: new Date().toISOString(),
    });
  });

  // --- feature modules -----------------------------------------------------
  app.use("/api", routes);

  // --- fallbacks: JSON 404 instead of any HTML error page ------------------
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
