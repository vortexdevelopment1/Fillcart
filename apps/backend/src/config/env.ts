import { fileURLToPath } from "node:url";
import path from "node:path";
import dotenv from "dotenv";
import { envSchema, type AppConfig } from "./env.schema.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, "../..");

/**
 * Default .env file location anchored to apps/backend/.env
 * (traversing up from src/config to the apps/backend workspace root).
 */
export const DEFAULT_ENV_PATH = path.join(BACKEND_ROOT, ".env");

/**
 * Loads environment variables from the designated file into process.env.
 * Uses DEFAULT_ENV_PATH unless an explicit customPath is provided.
 */
export function loadEnv(customPath?: string): void {
  const targetPath = customPath ?? DEFAULT_ENV_PATH;
  dotenv.config({ path: targetPath });
}

/**
 * Pure validation function that runs raw inputs against envSchema.
 * Never mutates or reads directly from process.env, enabling deterministic testing.
 */
export function validateConfig(raw: Record<string, unknown>): AppConfig {
  if (typeof raw.DATABASE_URL !== "string" || !raw.DATABASE_URL.trim()) {
    throw new Error(
      "Environment validation failed:\n - DATABASE_URL: required; set it in apps/backend/.env or the process environment"
    );
  }

  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const errorDetails = result.error.issues
      .map((issue) => ` - ${issue.path.join(".") || "config"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Environment validation failed:\n${errorDetails}`);
  }
  return result.data;
}
