#!/usr/bin/env node
/**
 * One-time institution owner bootstrap.
 *
 * This is the ONLY way to create the first OWNER account. It is a local CLI and
 * is never exposed as an HTTP route. The command refuses to run if an OWNER
 * already exists, so it cannot be used to silently create extra owners later.
 *
 * Usage:
 *   npm run db:bootstrap-owner -- --email owner@example.edu --name "Ada Lovelace" \
 *     --institution "Example University" --password "change-me-now"
 *
 * The password can also be supplied with BOOTSTRAP_OWNER_PASSWORD to keep it
 * out of shell history.
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { randomBytes, scryptSync } = require("node:crypto");

function loadEnvironment() {
  for (const file of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(file);
    } catch {
      // File may not exist; continue.
    }
  }
}

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const raw = argv[index];
    if (!raw.startsWith("--")) continue;
    const [key, ...rest] = raw.slice(2).split("=");
    if (!key) continue;
    if (rest.length > 0) {
      args[key] = rest.join("=");
      continue;
    }
    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      index += 1;
    } else {
      args[key] = true;
    }
  }
  return args;
}

function usage(message) {
  if (message) console.error(`Error: ${message}\n`);
  console.error(
    "Usage: npm run db:bootstrap-owner -- --email <email> --name <name> --institution <name> [--password <password>]"
  );
  process.exit(1);
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function uniqueSlug(prisma, name) {
  const base = slugify(name) || "institution";
  let candidate = base;
  let counter = 1;
  for (;;) {
    const existing = await prisma.institution.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

async function main() {
  loadEnvironment();

  const args = parseArgs(process.argv.slice(2));
  const email = String(args.email ?? "").trim().toLowerCase();
  const name = String(args.name ?? "").trim();
  const institutionName = String(args.institution ?? "").trim();
  const password = String(
    args.password ?? process.env.BOOTSTRAP_OWNER_PASSWORD ?? ""
  );

  if (!email || !name || !institutionName) {
    usage("email, name and institution are required");
  }
  if (password.length < 8) {
    usage("password must be at least 8 characters");
  }

  if (!process.env.DATABASE_URL) {
    usage("DATABASE_URL is not set. Create .env from .env.example first.");
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PrismaClient } = require("@prisma/client");
  const prisma = new PrismaClient();

  try {
    const existingOwners = await prisma.user.count({ where: { role: "OWNER" } });
    if (existingOwners > 0) {
      console.error(
        "Refusing to bootstrap: an OWNER already exists. Ownership must be transferred from within the application."
      );
      process.exitCode = 1;
      return;
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingUser) {
      console.error("Refusing to bootstrap: an account with this email already exists.");
      process.exitCode = 1;
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const institution = await tx.institution.create({
        data: {
          name: institutionName,
          slug: await uniqueSlug(tx, institutionName),
        },
      });

      const owner = await tx.user.create({
        data: {
          name,
          email,
          passwordHash: hashPassword(password),
          role: "OWNER",
          institutionId: institution.id,
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: owner.id,
          institutionId: institution.id,
          action: "institution.bootstrap_owner",
          resourceType: "Institution",
          resourceId: institution.id,
          metadata: { email },
        },
      });

      return { institution, owner };
    });

    console.log("Bootstrap complete.");
    console.log(`  Institution: ${result.institution.name} (${result.institution.id})`);
    console.log(`  Owner:       ${result.owner.email} (${result.owner.id})`);
    console.log("Sign in, then invite faculty or create student accounts.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("[bootstrap] failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
