import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Worker threads instead of child-process forks: lighter, and they also
    // work in restricted sandboxes that refuse to spawn child processes.
    pool: "threads",
  },
});
