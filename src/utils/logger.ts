/* Tiny dependency-free logger – keeps production logs readable and greppable. */

type Level = "info" | "warn" | "error" | "debug";

const LEVEL_PREFIX: Record<Level, string> = {
  info: "ℹ️ ",
  warn: "⚠️ ",
  error: "❌",
  debug: "🔍",
};

function stamp(): string {
  return new Date().toISOString();
}

function write(level: Level, message: string, meta?: unknown): void {
  if (level === "debug" && process.env.NODE_ENV === "production") return;
  const line = `${stamp()} ${LEVEL_PREFIX[level]} [${level.toUpperCase()}] ${message}`;
  if (meta !== undefined) {
    // eslint-disable-next-line no-console
    console[level === "debug" ? "log" : level](line, meta);
    return;
  }
  // eslint-disable-next-line no-console
  console[level === "debug" ? "log" : level](line);
}

export const logger = {
  info: (message: string, meta?: unknown) => write("info", message, meta),
  warn: (message: string, meta?: unknown) => write("warn", message, meta),
  error: (message: string, meta?: unknown) => write("error", message, meta),
  debug: (message: string, meta?: unknown) => write("debug", message, meta),
};

export default logger;
