import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load local environment variables from apps/website/backend/.env regardless of cwd
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const emptyToUndefined = (val) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const envSchema = z.object({
  PORT: z.coerce.number().default(4100),
  CORS_ORIGIN: z.string().default("http://127.0.0.1:5173,http://localhost:5173"),
  DATABASE_URL: z.string().optional(),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  CENTRAL_AUTH_URL: z.string().url().default("http://127.0.0.1:4000"),
  CENTRAL_AUTH_ISSUER: z.string().default("https://auth.fillcart.internal"),
  CENTRAL_AUTH_AUDIENCE: z.string().default("customer-backend"),
  JWKS_CACHE_TTL_MS: z.coerce.number().default(3600000),
  ALLOW_DUMMY_PAYMENTS: z
    .string()
    .optional()
    .default("false")
    .transform((val) => val === "true"),
  SMTP_HOST: z.preprocess(emptyToUndefined, z.string().optional()),
  SMTP_PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional()),
  SMTP_SECURE: z
    .string()
    .optional()
    .default("false")
    .transform((val) => val === "true"),
  SMTP_USER: z.preprocess(emptyToUndefined, z.string().optional()),
  SMTP_PASS: z.preprocess(emptyToUndefined, z.string().optional()),
  SMTP_FROM: z.preprocess(emptyToUndefined, z.string().optional()),
  CONTACT_RECEIVER_EMAIL: z.preprocess(emptyToUndefined, z.string().optional()),
  RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  CONTACT_EMAIL: z.preprocess(emptyToUndefined, z.string().optional()),
  RESEND_FROM_EMAIL: z.preprocess(emptyToUndefined, z.string().optional()),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration:", parsedEnv.error.format());
  process.exit(1);
}

export const env = {
  ...parsedEnv.data,
  corsOrigins: parsedEnv.data.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
};
