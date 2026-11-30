import { defineConfig } from "prisma/config";
import { loadEnv } from "./src/config/env.js";

loadEnv();

const migrationDatabaseUrl = process.env.MIGRATION_DATABASE_URL;

if (!migrationDatabaseUrl) {
  throw new Error(
    "Missing required environment variable: MIGRATION_DATABASE_URL. Prisma CLI and migration tooling must exclusively use MIGRATION_DATABASE_URL with schema-owner privileges."
  );
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seeds/seed.ts",
  },
  datasource: {
    url: migrationDatabaseUrl,
    ...(process.env.SHADOW_DATABASE_URL
      ? { shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL }
      : {}),
  },
});
