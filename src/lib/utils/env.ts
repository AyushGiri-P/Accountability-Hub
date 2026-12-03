import "server-only";

/**
 * Validated, server-only access to environment variables.
 *
 * Reading `process.env` directly across the codebase makes it easy to ship a
 * typo or an undefined secret. Funnelling access through this helper keeps the
 * failure loud and centralised.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.length === 0) {
    throw new Error(
      `Missing required environment variable "${name}". Copy .env.example to .env.local and fill it in.`
    );
  }
  return value;
}

function optional(name: string, fallback: string): string {
  return process.env[name] && process.env[name]!.length > 0
    ? process.env[name]!
    : fallback;
}

export const env = {
  get NODE_ENV(): string {
    return optional("NODE_ENV", "development");
  },
  /** Prisma connection string for the local SQLite file (e.g. `file:./app.db`). */
  get DATABASE_URL(): string {
    return required("DATABASE_URL");
  },
  /** Secret used to sign session cookies. */
  get AUTH_SECRET(): string {
    return required("AUTH_SECRET");
  },
  /** 32-byte key (hex/base64) used to encrypt integration credentials at rest. */
  get CREDENTIALS_ENCRYPTION_KEY(): string {
    return required("CREDENTIALS_ENCRYPTION_KEY");
  },
  get GITHUB_TOKEN(): string | undefined {
    return process.env.GITHUB_TOKEN;
  },
  get GOOGLE_DRIVE_API_KEY(): string | undefined {
    return process.env.GOOGLE_DRIVE_API_KEY;
  },
  get FIGMA_ACCESS_TOKEN(): string | undefined {
    return process.env.FIGMA_ACCESS_TOKEN;
  },
} as const;
