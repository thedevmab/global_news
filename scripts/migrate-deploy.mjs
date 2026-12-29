import { execSync } from "node:child_process";

const FAILED_MIDDLE = "20261106120000_add_middle_ad_slot";
const skipSeed = process.argv.includes("--skip-seed");

/**
 * Resolves a direct (non-PgBouncer) PostgreSQL URL for Prisma migrations.
 * Neon `-pooler` endpoints use PgBouncer, which can time out (P1002) on
 * Prisma's session-level `pg_advisory_lock`. Removing `-pooler.` targets
 * Neon's direct compute host.
 */
function buildMigrateEnv({ disableAdvisoryLock = false } = {}) {
  const env = { ...process.env };
  const rawDirect = env.DIRECT_URL || env.DATABASE_URL || "";

  if (rawDirect.includes("-pooler.")) {
    env.DIRECT_URL = rawDirect.replace("-pooler.", ".");
    console.log("[migrate-deploy] Derived non-pooler DIRECT_URL for Prisma migrations.");
  } else if (!env.DIRECT_URL && env.DATABASE_URL) {
    env.DIRECT_URL = env.DATABASE_URL;
  }

  if (disableAdvisoryLock) {
    env.PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK = "1";
  }
  return env;
}

function runCommand(command, env) {
  try {
    execSync(command, { stdio: "inherit", env });
    return true;
  } catch {
    return false;
  }
}

function migrateDeploy(options = {}) {
  return runCommand("npx prisma migrate deploy", buildMigrateEnv(options));
}

function seedDatabase() {
  console.log("[migrate-deploy] Seeding categories, admin, and starter articles if needed...");
  return runCommand("npx prisma db seed", process.env);
}

if (!migrateDeploy()) {
  console.warn(
    "[migrate-deploy] Initial prisma migrate deploy failed; retrying with PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1...",
  );

  if (!migrateDeploy({ disableAdvisoryLock: true })) {
    console.warn(
      `[migrate-deploy] Retry failed; checking known failed migration ${FAILED_MIDDLE} then retrying once more.`,
    );
    runCommand(
      `npx prisma migrate resolve --rolled-back "${FAILED_MIDDLE}"`,
      buildMigrateEnv({ disableAdvisoryLock: true }),
    );
    if (!migrateDeploy({ disableAdvisoryLock: true })) {
      console.error(
        "[migrate-deploy] prisma migrate deploy still failed. Check _prisma_migrations and DB connectivity.",
      );
      process.exit(1);
    }
  }
}

if (!skipSeed && !seedDatabase()) {
  console.error(
    "[migrate-deploy] prisma db seed failed. Production homepage cannot match localhost without categories/articles.",
  );
  process.exit(1);
}
