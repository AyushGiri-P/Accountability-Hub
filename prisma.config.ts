import { defineConfig } from "prisma/config";

/**
 * Prisma CLI configuration.
 *
 * The schema and its migrations live outside `src/` in the top-level
 * `database/` directory, next to the SQLite file they describe. The CLI is
 * pointed at them here so every `prisma` script (`db:generate`, `db:migrate`,
 * `db:deploy`, `db:studio`, ...) works without repeating `--schema`.
 *
 * The datasource URL itself is defined in `database/schema.prisma` as
 * `env("DATABASE_URL")`, i.e. `file:./app.db`. Prisma resolves that relative
 * path against the schema directory, so the database file is always
 * `database/app.db` regardless of the current working directory.
 */

// The Prisma CLI does not auto-load `.env` once a config file is present, so
// load it explicitly (Node 20.12+). A pre-set DATABASE_URL still wins.
try {
  process.loadEnvFile();
} catch {
  // No `.env` file — rely on the environment that is already set.
}

export default defineConfig({
  schema: "database/schema.prisma",
  migrations: {
    path: "database/migrations",
  },
});
