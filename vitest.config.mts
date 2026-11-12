import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import path from "node:path";

const env = loadEnv("development", process.cwd(), "");
if (!env.TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is missing in .env.local");

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/helpers/setup.ts"],
    // Tests share one database, so run test files one at a time
    fileParallelism: false,
    // Point the app's db code at the TEST database, never the real one
    env: { DATABASE_URL: env.TEST_DATABASE_URL },
  },
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
      // "server-only" throws outside Next.js, so tests get an empty stand-in
      "server-only": path.resolve(process.cwd(), "tests/helpers/server-only-stub.ts"),
    },
  },
});