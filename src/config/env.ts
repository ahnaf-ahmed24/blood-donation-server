import dotenv from "dotenv";
import path from "path";

// Load `.env` from the server root – works no matter where the process was started from.
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const requiredInProduction = ["MONGODB_URI", "JWT_SECRET"] as const;

function read(key: string, fallback = ""): string {
  const value = process.env[key];
  if (value !== undefined && value !== "") return value;
  if (process.env.NODE_ENV === "production" && requiredInProduction.includes(key as never)) {
    throw new Error(`[env] Missing required environment variable: ${key}`);
  }
  return fallback;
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
  mongoUri: read("MONGODB_URI", "mongodb://127.0.0.1:27017/lifelink"),
  jwtSecret: read("JWT_SECRET", "lifelink_dev_secret_please_change_in_production_9f3a7c21"),
  jwtExpiresIn: read("JWT_EXPIRES_IN", "7d"),
  clientUrl: read("CLIENT_URL", "http://localhost:3000"),
  corsOrigins: readList("CORS_ORIGINS", ["http://localhost:3000"]),
  stripe: {
    secretKey: read("STRIPE_SECRET_KEY", ""),
    currency: read("STRIPE_CURRENCY", "usd"),
  },
  ai: {
    apiKey: read("AI_API_KEY", ""),
    baseUrl: read("AI_BASE_URL", "https://api.openai.com/v1"),
    model: read("AI_MODEL", "gpt-4o-mini"),
  },
} as const;

export default env;
