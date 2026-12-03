import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const TEST_DATABASE_URL = "file:./test-rbac.db";

/**
 * Recreate a disposable SQLite database for the authorization suite.
 * The file lives next to database/app.db and is never used by the app.
 */
export default function setup(): void {
  const databaseDir = path.resolve(__dirname, "../database");
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    const file = path.join(databaseDir, `test-rbac.db${suffix}`);
    if (existsSync(file)) rmSync(file);
  }

  const prismaCli = path.resolve(__dirname, "../node_modules/prisma/build/index.js");
  execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    cwd: path.resolve(__dirname, ".."),
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: "inherit",
  });
}
