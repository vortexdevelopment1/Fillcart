import { z } from "../shared/validations/index.js";

export const adminEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  ALLOW_DEV_ADMIN: z
    .string()
    .default("false")
    .transform((value) => value.toLowerCase() === "true"),
  PORT: z
    .string()
    .default("5001")
    .transform((val) => parseInt(val, 10)),
  HOST: z.string().default("0.0.0.0"),
  CORS_ORIGINS: z.string().default("http://localhost:3000").transform((value) =>
    value.split(",").map((origin) => origin.trim()).filter(Boolean),
  ),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  DATABASE_URL: z.string({ error: "DATABASE_URL is required. Set it in the backend environment." })
    .min(1, "DATABASE_URL is required. Set it in the backend environment."),
  JWT_ISSUER_URL: z.string().default("http://127.0.0.1:4000"),
  JWT_ACTIVE_KID: z.string().default("k-default-dev-1"),
  JWT_ACTIVE_PUBLIC_KEY_PEM: z.string().default(""),
  JWT_ACTIVE_PRIVATE_KEY_PEM: z.string().optional(),
  JWT_RETIRED_PUBLIC_KEYS: z.string().default("[]").transform((val) => {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as Array<{ kid: string; publicKeyPem: string }>) : [];
    } catch {
      return [];
    }
  }),
  JWT_REVOKED_KIDS: z.string().default("").transform((val) => val.split(",").map((s) => s.trim()).filter(Boolean)),
  JWT_ACCESS_TOKEN_TTL: z.string().default("1h"),
  JWT_REFRESH_TOKEN_TTL: z.string().default("7d"),
  SETTINGS_MASTER_PASSWORD: z.string().optional(),
});

export type AdminAppConfig = z.infer<typeof adminEnvSchema>;

export function loadAdminEnv(): AdminAppConfig {
  const config = adminEnvSchema.parse(process.env);
  if (config.NODE_ENV === "production") {
    if (config.ALLOW_DEV_ADMIN) {
      throw new Error("ALLOW_DEV_ADMIN cannot be enabled in production.");
    }
    if (!config.SETTINGS_MASTER_PASSWORD?.trim() || /^(change.?me|placeholder|replace|your[-_ ]|<)/i.test(config.SETTINGS_MASTER_PASSWORD.trim())) {
      throw new Error("SETTINGS_MASTER_PASSWORD must be set to a non-placeholder value in production.");
    }
    if (!config.JWT_ACTIVE_PUBLIC_KEY_PEM.trim()) {
      throw new Error("JWT_ACTIVE_PUBLIC_KEY_PEM is required in production.");
    }
  }
  return config;
}
