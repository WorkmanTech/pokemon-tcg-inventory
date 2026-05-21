import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// drizzle-kit's built-in env injector targets .env, not .env.local. Load it
// here so push/migrate/studio see DATABASE_URL when run via npm scripts.
config({ path: ".env.local" });

const databaseUrl = process.env.DATABASE_URL ?? "";

export default defineConfig({
  schema: "./src/lib/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: databaseUrl },
  strict: true,
  verbose: true,
});
