import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: { alias: { "@": resolve(__dirname, "src"), "#tests": resolve(__dirname, "tests") } },
  test: {
    include: ["src/**/tests/unit/**/*.test.ts", "tests/unit/**/*.test.ts", "tests/security/**/*.test.ts"],
    environment: "node",
    setupFiles: ["tests/setup/env.ts"],
  },
});
