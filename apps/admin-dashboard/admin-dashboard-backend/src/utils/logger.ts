import { pino, type Logger } from "pino";

let loggerInstance: Logger | null = null;

export function getLogger(): Logger {
  if (loggerInstance) {
    return loggerInstance;
  }

  const isDev = process.env.NODE_ENV !== "production";
  const logLevel = process.env.LOG_LEVEL ?? "info";

  const redactPaths = [
    "req.headers.authorization",
    "password",
    "token",
    "refreshToken",
    "accessToken",
  ];

  loggerInstance = pino({
    level: logLevel,
    redact: redactPaths,
  });

  return loggerInstance;
}
