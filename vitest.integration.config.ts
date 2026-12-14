import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

// Tests d'intégration : base PostgreSQL réelle, un seul fichier à la fois.
export default defineConfig({
  resolve: { alias: { "@": resolve(__dirname, "src"), "#tests": resolve(__dirname, "tests") } },
  test: {
    include: ["src/**/tests/integration/**/*.test.ts"],
    environment: "node",
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    globalSetup: ["tests/setup/global-db.ts"],
    setupFiles: ["tests/setup/env.ts", "tests/setup/integration.ts"],
  },
});
