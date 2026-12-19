import express, { Application } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import corsMiddleware from "./config/cors";
import routes from "./routes";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler";
import { connectDB, connectionState } from "./config/db";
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

/**
 * Vercel entry point -------------------------------------------------------
 *
 * Vercel detects Express by looking for an entry file that imports
 * `express` (one of `app.ts` / `index.ts` / `server.ts`, at the root or
 * under `src/`) and expects its default export to be the app itself.
 * `src/app.ts` is that file, so the default export must be a ready-to-serve
 * app instance rather than only the factory.
 *
 * The connection warm-up is safe in every environment: `connectDB()` is a
 * singleton (see `config/db.ts`), local dev still boots through
 * `src/server.ts`'s own `connectDB()` call, and mongoose buffers queries
 * until the connection is established. Failures are logged by `connectDB`
 * and surface on the first request.
 *
 * It is deferred by a tick on purpose: a socket opened *during* module
 * evaluation on a cold instance loses the race and burns the whole
 * server-selection timeout, which shows up as a ~10s stall on the first
 * request. Starting after the module has finished evaluating avoids it.
 */
const app = createApp();
setTimeout(() => {
  void connectDB().catch(() => {
    /* already logged – the first request will report it */
  });
}, 0).unref();

export default app;
