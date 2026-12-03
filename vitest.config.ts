import path from "node:path";
import { defineConfig } from "vitest/config";

const TEST_DATABASE_URL = "file:./test-rbac.db";

// The Prisma client and session layer read these at import time.
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.AUTH_SECRET = "test-only-auth-secret-for-authorization-suite";
process.env.CREDENTIALS_ENCRYPTION_KEY = "test-only-credentials-key";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["./tests/global-setup.ts"],
    setupFiles: ["./tests/setup.ts"],
    fileParallelism: false,
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      AUTH_SECRET: "test-only-auth-secret-for-authorization-suite",
      CREDENTIALS_ENCRYPTION_KEY: "test-only-credentials-key",
      NODE_ENV: "test",
    },
  },
});
