import dotenv from "dotenv";
import path from "path";

// Load `.env` from the server root – works no matter where the process was started from.
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const SETUP_HINT = "Copy `.env.example` to `.env`, fill it in, then restart the server.";

/** Fails fast when a mandatory variable is missing or blank. */
function readRequired(key: string, why: string): string {
  const value = process.env[key]?.trim();
  if (!value) {
    throw new Error(`[env] Missing required environment variable: ${key} – ${why}. ${SETUP_HINT}`);
  }
  return value;
}

/** Optional value; blank counts as "not configured". */
function read(key: string, fallback = ""): string {
  const value = process.env[key]?.trim();
  return value ? value : fallback;
}

function readList(key: string, fallback: string[]): string[] {
  const raw = read(key, "");
  if (!raw) return fallback;
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export const env = {
  nodeEnv: read("NODE_ENV", "development"),
  isProduction: read("NODE_ENV", "development") === "production",
  port: Number(read("PORT", "5001")),

  // Secrets and connections – no fallbacks, so nothing can silently run with a
  // guessable default or a hardcoded credential.
  mongoUri: readRequired(
    "MONGODB_URI",
    "it is the MongoDB connection string (Atlas or a local mongod)"
  ),
  jwtSecret: readRequired(
    "JWT_SECRET",
    "it must be identical to JWT_SECRET in client/.env.local or every private API call is rejected"
  ),
  jwtExpiresIn: read("JWT_EXPIRES_IN", "7d"),

  // CORS
  clientUrl: read("CLIENT_URL", "http://localhost:3000"),
  corsOrigins: readList("CORS_ORIGINS", ["http://localhost:3000"]),

  stripe: {
    secretKey: read("STRIPE_SECRET_KEY", ""),
    publishableKey: read("STRIPE_PUBLISHABLE_KEY", ""),
    currency: read("STRIPE_CURRENCY", "usd"),
  },

  ai: {
    apiKey: read("AI_API_KEY", ""),
    baseUrl: read("AI_BASE_URL", "https://api.openai.com/v1"),
    model: read("AI_MODEL", "gpt-4o-mini"),
  },
} as const;

export default env;
