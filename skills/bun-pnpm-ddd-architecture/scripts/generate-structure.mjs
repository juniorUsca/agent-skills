#!/usr/bin/env node
import { join } from "node:path";
import { ensureDir, writeTextFile } from "../lib/file-utils.mjs";

const parseArgs = (argv) => {
  const args = new Map();

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) continue;

    const key = token.slice(2);
    const next = argv[index + 1];
    const value = next && !next.startsWith("--") ? next : "true";

    args.set(key, value);
    if (value !== "true") index += 1;
  }

  return {
    target: args.get("target") ?? "./my-platform",
    packageManager: args.get("package-manager") ?? "bun",
    backends: (args.get("backends") ?? "commerce,payments")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
    frontend: args.get("frontend") ?? "frontend",
  };
};

const assertSupportedPackageManager = (packageManager) => {
  if (!["bun", "pnpm"].includes(packageManager)) {
    throw new Error(`Unsupported package manager: ${packageManager}. Use bun or pnpm.`);
  }
};

const rootPackageJson = ({ packageManager }) => {
  if (packageManager === "bun") {
    return `${JSON.stringify(
      {
        name: "my-platform",
        private: true,
        type: "module",
        workspaces: ["apps/*", "packages/*"],
        scripts: {
          "dev:commerce": "bun --cwd apps/backend-commerce dev",
          "dev:payments": "bun --cwd apps/backend-payments dev",
          "dev:frontend": "bun --cwd apps/frontend dev",
          "migrate:commerce": "bun --cwd apps/backend-commerce migrate",
          "migrate:payments": "bun --cwd apps/backend-payments migrate",
          test: "bun test",
        },
      },
      null,
      2,
    )}\n`;
  }

  return `${JSON.stringify(
    {
      name: "my-platform",
      private: true,
      type: "module",
      packageManager: "pnpm@10.0.0",
      scripts: {
        "dev:commerce": "pnpm --dir apps/backend-commerce dev",
        "dev:payments": "pnpm --dir apps/backend-payments dev",
        "dev:frontend": "pnpm --dir apps/frontend dev",
        "migrate:commerce": "pnpm --dir apps/backend-commerce migrate",
        "migrate:payments": "pnpm --dir apps/backend-payments migrate",
        test: "pnpm -r test",
      },
    },
    null,
    2,
  )}\n`;
};

const pnpmWorkspaceYaml = `packages:\n  - "apps/*"\n  - "packages/*"\n`;

const tsconfig = `${JSON.stringify(
  {
    compilerOptions: {
      target: "ES2022",
      module: "ESNext",
      moduleResolution: "Bundler",
      strict: true,
      esModuleInterop: true,
      skipLibCheck: true,
      forceConsistentCasingInFileNames: true,
      baseUrl: ".",
      paths: {
        "@platform/shared-kernel/*": ["packages/shared-kernel/src/*"],
        "@platform/contracts/*": ["packages/contracts/src/*"],
        "@platform/database/*": ["packages/database/src/*"],
      },
    },
  },
  null,
  2,
)}\n`;

const backendPackageJson = (backend) => `${JSON.stringify(
  {
    name: `@platform/backend-${backend}`,
    type: "module",
    scripts: {
      dev: "bun run src/main.ts",
      migrate: "bun run scripts/migrate.ts",
      test: "bun test",
    },
    dependencies: {
      "@platform/contracts": "workspace:*",
      "@platform/database": "workspace:*",
      "@platform/env": "workspace:*",
      "@platform/event-bus": "workspace:*",
      "@platform/logger": "workspace:*",
      "@platform/shared-kernel": "workspace:*",
    },
  },
  null,
  2,
)}\n`;

const packageJson = (name) => `${JSON.stringify(
  {
    name: `@platform/${name}`,
    type: "module",
    exports: {
      ".": "./src/index.ts",
    },
  },
  null,
  2,
)}\n`;

const resultTs = `export type Result<T, E> =\n  | Readonly<{ ok: true; value: T }>\n  | Readonly<{ ok: false; error: E }>;\n\nexport const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });\n\nexport const err = <E>(error: E): Result<never, E> => ({ ok: false, error });\n`;

const brandTs = `export type Brand<T, Name extends string> = T & { readonly __brand: Name };\n`;

const domainErrorTs = `export type DomainError = Readonly<{\n  code: string;\n  message: string;\n  details?: Record<string, unknown>;\n}>;\n`;

const sharedKernelIndex = `export * from "./brand";\nexport * from "./domain-error";\nexport * from "./result";\n`;

const createPostgresClient = `import { SQL } from "bun";\n\nexport type PostgresClient = SQL;\n\nexport const createPostgresClient = (databaseUrl: string): SQL =>\n  new SQL({ url: databaseUrl });\n`;

const runMigrations = `import { readdir } from "node:fs/promises";\nimport { join } from "node:path";\nimport type { SQL } from "bun";\n\nexport const runMigrations = async (\n  db: SQL,\n  migrationsPath: string,\n): Promise<readonly string[]> => {\n  await db\`\n    CREATE TABLE IF NOT EXISTS schema_migrations (\n      id SERIAL PRIMARY KEY,\n      filename TEXT NOT NULL UNIQUE,\n      executed_at TIMESTAMP NOT NULL DEFAULT NOW()\n    )\n  \`;\n\n  const files = (await readdir(migrationsPath))\n    .filter((file) => file.endsWith(".sql"))\n    .sort();\n\n  const executed: string[] = [];\n\n  for (const file of files) {\n    const alreadyExecuted = await db\`\n      SELECT filename FROM schema_migrations WHERE filename = \${file}\n    \`;\n\n    if (alreadyExecuted.length > 0) continue;\n\n    const migrationSql = await Bun.file(join(migrationsPath, file)).text();\n\n    await db.begin(async (tx) => {\n      await tx.unsafe(migrationSql);\n      await tx\`INSERT INTO schema_migrations (filename) VALUES (\${file})\`;\n    });\n\n    executed.push(file);\n  }\n\n  return executed;\n};\n`;

const databaseIndex = `export * from "./postgres/create-postgres-client";\nexport * from "./migrations/run-migrations";\n`;

const paymentContract = `export type CreatePaymentRequest = Readonly<{\n  orderId: string;\n  customerId: string;\n  amountCents: number;\n  currency: "PEN" | "USD";\n}>;\n\nexport type CreatePaymentResponse = Readonly<{\n  paymentId: string;\n  status: "PENDING" | "APPROVED" | "REJECTED";\n  checkoutUrl?: string;\n}>;\n`;

const contractsIndex = `export * from "./payment/create-payment.contract";\n`;

const migrateScript = (backend) => `import { join } from "node:path";\nimport { createPostgresClient, runMigrations } from "@platform/database";\n\nconst envName = "${backend.toUpperCase()}_DATABASE_URL";\nconst databaseUrl = process.env[envName];\n\nif (!databaseUrl) {\n  throw new Error(envName + " is required");\n}\n\nconst db = createPostgresClient(databaseUrl);\nconst executed = await runMigrations(db, join(import.meta.dir, "../migrations"));\n\nconsole.log(JSON.stringify({ backend: "${backend}", executed }, null, 2));\n`;

const moduleIndex = `export {};\n`;

const createModule = async (root, backend, moduleName) => {
  const base = join(root, "apps", `backend-${backend}`, "src", "modules", moduleName);

  const dirs = [
    "domain/entities",
    "domain/value-objects",
    "domain/aggregates",
    "domain/events",
    "domain/repositories",
    "domain/services",
    "domain/errors",
    "application/use-cases",
    "application/ports",
    "application/services",
    "application/mappers",
    "infrastructure/persistence/postgres",
    "infrastructure/http",
    "infrastructure/clients",
    "infrastructure/events",
  ];

  await Promise.all(dirs.map((dir) => ensureDir(join(base, dir))));
  await writeTextFile(join(base, "domain/index.ts"), moduleIndex);
  await writeTextFile(join(base, "application/index.ts"), moduleIndex);
  await writeTextFile(join(base, "infrastructure/index.ts"), moduleIndex);
  await writeTextFile(join(base, "index.ts"), moduleIndex);
};

const modulesByBackend = {
  commerce: ["customers", "catalog", "orders", "inventory", "notifications"],
  payments: ["payments", "refunds", "tokens", "providers", "webhooks"],
};

const createBackend = async (root, backend) => {
  const backendRoot = join(root, "apps", `backend-${backend}`);
  const modules = modulesByBackend[backend] ?? [backend];

  await ensureDir(join(backendRoot, "src", "shared", "application"));
  await ensureDir(join(backendRoot, "src", "shared", "infrastructure"));
  await ensureDir(join(backendRoot, "src", "shared", "config"));
  await ensureDir(join(backendRoot, "migrations"));
  await ensureDir(join(backendRoot, "scripts"));

  await writeTextFile(join(backendRoot, "package.json"), backendPackageJson(backend));
  await writeTextFile(join(backendRoot, "src", "main.ts"), `console.log("backend-${backend} started");\n`);
  await writeTextFile(join(backendRoot, "scripts", "migrate.ts"), migrateScript(backend));
  await writeTextFile(join(backendRoot, "migrations", `001_create_${backend}_schema.sql`), `CREATE SCHEMA IF NOT EXISTS ${backend};\n`);

  await Promise.all(modules.map((moduleName) => createModule(root, backend, moduleName)));
};

const createPackages = async (root) => {
  const packages = ["shared-kernel", "contracts", "database", "logger", "env", "errors", "event-bus", "tsconfig"];

  await Promise.all(
    packages.map(async (name) => {
      await ensureDir(join(root, "packages", name, "src"));
      await writeTextFile(join(root, "packages", name, "package.json"), packageJson(name));
      await writeTextFile(join(root, "packages", name, "src", "index.ts"), "export {};\n");
    }),
  );

  await writeTextFile(join(root, "packages", "shared-kernel", "src", "result.ts"), resultTs);
  await writeTextFile(join(root, "packages", "shared-kernel", "src", "brand.ts"), brandTs);
  await writeTextFile(join(root, "packages", "shared-kernel", "src", "domain-error.ts"), domainErrorTs);
  await writeTextFile(join(root, "packages", "shared-kernel", "src", "index.ts"), sharedKernelIndex);

  await ensureDir(join(root, "packages", "database", "src", "postgres"));
  await ensureDir(join(root, "packages", "database", "src", "migrations"));
  await writeTextFile(join(root, "packages", "database", "src", "postgres", "create-postgres-client.ts"), createPostgresClient);
  await writeTextFile(join(root, "packages", "database", "src", "migrations", "run-migrations.ts"), runMigrations);
  await writeTextFile(join(root, "packages", "database", "src", "index.ts"), databaseIndex);

  await ensureDir(join(root, "packages", "contracts", "src", "payment"));
  await writeTextFile(join(root, "packages", "contracts", "src", "payment", "create-payment.contract.ts"), paymentContract);
  await writeTextFile(join(root, "packages", "contracts", "src", "index.ts"), contractsIndex);
};

const createFrontend = async (root, frontend) => {
  const frontendRoot = join(root, "apps", frontend);
  await ensureDir(join(frontendRoot, "src"));
  await writeTextFile(join(frontendRoot, "package.json"), `${JSON.stringify({ name: "@platform/frontend", type: "module", scripts: { dev: "echo frontend" } }, null, 2)}\n`);
  await writeTextFile(join(frontendRoot, "src", "index.ts"), "export {};\n");
};

const main = async () => {
  const config = parseArgs(process.argv.slice(2));
  assertSupportedPackageManager(config.packageManager);

  console.error(`Creating ${config.packageManager} DDD monorepo at ${config.target}`);

  await ensureDir(config.target);
  await writeTextFile(join(config.target, "package.json"), rootPackageJson(config));
  await writeTextFile(join(config.target, "tsconfig.json"), tsconfig);
  await writeTextFile(join(config.target, "README.md"), "# my-platform\n\nGenerated Bun/pnpm functional DDD monorepo.\n");

  if (config.packageManager === "pnpm") {
    await writeTextFile(join(config.target, "pnpm-workspace.yaml"), pnpmWorkspaceYaml);
  }

  await createFrontend(config.target, config.frontend);
  await Promise.all(config.backends.map((backend) => createBackend(config.target, backend)));
  await createPackages(config.target);

  console.log(JSON.stringify({ ok: true, target: config.target, packageManager: config.packageManager, backends: config.backends }, null, 2));
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  console.log(JSON.stringify({ ok: false, error: String(error) }, null, 2));
  process.exit(1);
});
