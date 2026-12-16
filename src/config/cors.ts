import cors, { CorsOptions } from "cors";
import env from "./env";

const allowedOrigins = new Set<string>([
  ...env.corsOrigins,
  env.clientUrl,
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Allow server-to-server / curl / health-check requests (no Origin header)
    if (!origin) return callback(null, true);
    if (allowedOrigins.has(origin)) return callback(null, true);
    // Never reflect arbitrary origins back – that would defeat CORS entirely.
    return callback(new Error(`Blocked by CORS – origin "${origin}" is not allowed.`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  maxAge: 86400,
};

export const corsMiddleware = cors(corsOptions);
export default corsMiddleware;
