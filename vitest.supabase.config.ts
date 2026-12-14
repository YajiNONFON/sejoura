import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

// Tests qui exigent Supabase local (`supabase start`) : sessions réelles et Data API.
export default defineConfig({
  resolve: { alias: { "@": resolve(__dirname, "src"), "#tests": resolve(__dirname, "tests") } },
  test: { include: ["tests/supabase/**/*.test.ts"], environment: "node", fileParallelism: false, testTimeout: 30_000, setupFiles: ["tests/setup/env.ts"] },
});
