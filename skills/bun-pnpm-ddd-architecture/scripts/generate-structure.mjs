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
    database: args.get("database") ?? "postgres",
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

const assertSupportedDatabase = (database) => {
  if (!["postgres", "sqlserver", "dynamodb", "none"].includes(database)) {
    throw new Error(`Unsupported database: ${database}. Use postgres, sqlserver, dynamodb, or none.`);
  }
};

const rootPackageJson = ({ packageManager, database, backends, frontend }) => {
  const scriptPrefix = packageManager === "bun" ? "bun --cwd" : "pnpm --dir";
  const scripts = {
    [`dev:${frontend}`]: `${scriptPrefix} apps/${frontend} dev`,
    test: packageManager === "bun" ? "bun test" : "pnpm -r test",
  };

  for (const backend of backends) {
    scripts[`dev:${backend}`] = `${scriptPrefix} apps/backend-${backend} dev`;

    if (database === "dynamodb") {
      scripts[`deploy:persistence:${backend}`] = `${scriptPrefix} apps/backend-${backend} deploy:persistence`;
    } else if (database !== "none") {
      scripts[`migrate:${backend}`] = `${scriptPrefix} apps/backend-${backend} migrate`;
    }
  }

  if (packageManager === "bun") {
    return `${JSON.stringify(
      {
        name: "my-platform",
        private: true,
        type: "module",
        workspaces: ["apps/*", "packages/*"],
        scripts,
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
      scripts,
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
        "@platform/persistence/*": ["packages/persistence/src/*"],
      },
    },
  },
  null,
  2,
)}\n`;

const backendPackageJson = (backend, { database }) => {
  const scripts = {
    dev: "bun run src/main.ts",
    test: "bun test",
  };

  if (database === "dynamodb") {
    scripts["deploy:persistence"] = "bun run scripts/deploy-persistence.ts";
  } else if (database !== "none") {
    scripts.migrate = "bun run scripts/migrate.ts";
  }

  const dependencies = {
    "@platform/contracts": "workspace:*",
    "@platform/env": "workspace:*",
    "@platform/event-bus": "workspace:*",
    "@platform/logger": "workspace:*",
    "@platform/shared-kernel": "workspace:*",
  };

  if (["postgres", "sqlserver"].includes(database)) {
    dependencies["@platform/database"] = "workspace:*";
  }

  if (database === "dynamodb") {
    dependencies["@platform/persistence"] = "workspace:*";
  }

  return `${JSON.stringify(
    {
    name: `@platform/backend-${backend}`,
    type: "module",
    scripts,
    dependencies,
    },
    null,
    2,
  )}\n`;
};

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

const createSqlServerConfig = `export type SqlServerConfig = Readonly<{\n  connectionString: string;\n}>;\n\nexport const createSqlServerConfig = (connectionString: string): SqlServerConfig => ({\n  connectionString,\n});\n`;

const createDynamoDbConfig = `export type DynamoDbConfig = Readonly<{\n  region: string;\n  endpoint?: string;\n}>;\n\nexport const createDynamoDbConfig = (input: DynamoDbConfig): DynamoDbConfig => input;\n`;

const runMigrations = `import { readdir } from "node:fs/promises";\nimport { join } from "node:path";\nimport type { SQL } from "bun";\n\nexport const runMigrations = async (\n  db: SQL,\n  migrationsPath: string,\n): Promise<readonly string[]> => {\n  await db\`\n    CREATE TABLE IF NOT EXISTS schema_migrations (\n      id SERIAL PRIMARY KEY,\n      filename TEXT NOT NULL UNIQUE,\n      executed_at TIMESTAMP NOT NULL DEFAULT NOW()\n    )\n  \`;\n\n  const files = (await readdir(migrationsPath))\n    .filter((file) => file.endsWith(".sql"))\n    .sort();\n\n  const executed: string[] = [];\n\n  for (const file of files) {\n    const alreadyExecuted = await db\`\n      SELECT filename FROM schema_migrations WHERE filename = \${file}\n    \`;\n\n    if (alreadyExecuted.length > 0) continue;\n\n    const migrationSql = await Bun.file(join(migrationsPath, file)).text();\n\n    await db.begin(async (tx) => {\n      await tx.unsafe(migrationSql);\n      await tx\`INSERT INTO schema_migrations (filename) VALUES (\${file})\`;\n    });\n\n    executed.push(file);\n  }\n\n  return executed;\n};\n`;

const databaseIndex = (database) => {
  if (database === "sqlserver") {
    return `export * from "./sqlserver/create-sqlserver-config";\n`;
  }

  return `export * from "./postgres/create-postgres-client";\nexport * from "./migrations/run-migrations";\n`;
};

const persistenceIndex = `export * from "./dynamodb/create-dynamodb-config";\n`;

const paymentContract = `export type CreatePaymentRequest = Readonly<{\n  orderId: string;\n  customerId: string;\n  amountCents: number;\n  currency: "PEN" | "USD";\n}>;\n\nexport type CreatePaymentResponse = Readonly<{\n  paymentId: string;\n  status: "PENDING" | "APPROVED" | "REJECTED";\n  checkoutUrl?: string;\n}>;\n`;

const contractsIndex = `export * from "./payment/create-payment.contract";\n`;

const migrateScript = (backend, database) => {
  if (database === "sqlserver") {
    return `import { join } from "node:path";\nimport { createSqlServerConfig } from "@platform/database";\n\nconst envName = "${backend.toUpperCase()}_SQLSERVER_URL";\nconst connectionString = process.env[envName];\n\nif (!connectionString) {\n  throw new Error(envName + " is required");\n}\n\nconst config = createSqlServerConfig(connectionString);\nconst migrationsPath = join(import.meta.dir, "../migrations");\n\nconsole.error("SQL Server migration runner is project-specific. Wire this script to mssql, node-pg-migrate, Umzug, Prisma, Drizzle, or your chosen migration tool.");\nconsole.log(JSON.stringify({ backend: "${backend}", database: "sqlserver", migrationsPath, configLoaded: Boolean(config.connectionString) }, null, 2));\n`;
  }

  return `import { join } from "node:path";\nimport { createPostgresClient, runMigrations } from "@platform/database";\n\nconst envName = "${backend.toUpperCase()}_DATABASE_URL";\nconst databaseUrl = process.env[envName];\n\nif (!databaseUrl) {\n  throw new Error(envName + " is required");\n}\n\nconst db = createPostgresClient(databaseUrl);\nconst executed = await runMigrations(db, join(import.meta.dir, "../migrations"));\n\nconsole.log(JSON.stringify({ backend: "${backend}", database: "postgres", executed }, null, 2));\n`;
};

const deployPersistenceScript = (backend) => `import { join } from "node:path";\nimport { createDynamoDbConfig } from "@platform/persistence";\n\nconst config = createDynamoDbConfig({\n  region: process.env.AWS_REGION ?? "us-east-1",\n  endpoint: process.env.DYNAMODB_ENDPOINT,\n});\n\nconst definitionsPath = join(import.meta.dir, "../infra/dynamodb");\n\nconsole.error("DynamoDB table deployment is project-specific. Wire this script to AWS CDK, SST, Terraform, Pulumi, or your chosen IaC tool.");\nconsole.log(JSON.stringify({ backend: "${backend}", database: "dynamodb", definitionsPath, region: config.region }, null, 2));\n`;

const moduleIndex = `export {};\n`;

const persistenceDirByDatabase = {
  postgres: "infrastructure/persistence/postgres",
  sqlserver: "infrastructure/persistence/sqlserver",
  dynamodb: "infrastructure/persistence/dynamodb",
  none: "infrastructure/persistence",
};

const createModule = async (root, backend, moduleName, { database }) => {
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
    persistenceDirByDatabase[database],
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

const toIdentifier = (value) =>
  value
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, char) => char.toUpperCase())
    .replace(/^[^a-zA-Z_]+/, "") || "backend";

const toSchemaName = (value) =>
  value
    .replace(/[^a-zA-Z0-9_]/g, "_")
    .replace(/^[^a-zA-Z_]+/, "schema_");

const initialMigration = (backend, database) => {
  const schemaName = toSchemaName(backend);

  if (database === "sqlserver") {
    return `IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = N'${schemaName}')\nBEGIN\n  EXEC('CREATE SCHEMA [${schemaName}]');\nEND;\n`;
  }

  return `CREATE SCHEMA IF NOT EXISTS ${schemaName};\n`;
};

const createBackend = async (root, backend, config) => {
  const backendRoot = join(root, "apps", `backend-${backend}`);
  const modules = modulesByBackend[backend] ?? [backend];

  await ensureDir(join(backendRoot, "src", "shared", "application"));
  await ensureDir(join(backendRoot, "src", "shared", "infrastructure"));
  await ensureDir(join(backendRoot, "src", "shared", "config"));
  await ensureDir(join(backendRoot, "scripts"));

  await writeTextFile(join(backendRoot, "package.json"), backendPackageJson(backend, config));
  await writeTextFile(join(backendRoot, "src", "main.ts"), `console.log("backend-${backend} started");\n`);

  if (["postgres", "sqlserver"].includes(config.database)) {
    await ensureDir(join(backendRoot, "migrations"));
    await writeTextFile(join(backendRoot, "scripts", "migrate.ts"), migrateScript(backend, config.database));
    await writeTextFile(join(backendRoot, "migrations", `001_create_${backend}_schema.sql`), initialMigration(backend, config.database));
  }

  if (config.database === "dynamodb") {
    await ensureDir(join(backendRoot, "infra", "dynamodb"));
    await writeTextFile(join(backendRoot, "scripts", "deploy-persistence.ts"), deployPersistenceScript(backend));
    await writeTextFile(join(backendRoot, "infra", "dynamodb", `${backend}.tables.ts`), `export const ${toIdentifier(backend)}Tables = [] as const;\n`);
  }

  await Promise.all(modules.map((moduleName) => createModule(root, backend, moduleName, config)));
};

const createPackages = async (root, { database }) => {
  const packages = ["shared-kernel", "contracts", "logger", "env", "errors", "event-bus", "tsconfig"];

  if (["postgres", "sqlserver"].includes(database)) {
    packages.push("database");
  }

  if (database === "dynamodb") {
    packages.push("persistence");
  }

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

  if (database === "postgres") {
    await ensureDir(join(root, "packages", "database", "src", "postgres"));
    await ensureDir(join(root, "packages", "database", "src", "migrations"));
    await writeTextFile(join(root, "packages", "database", "src", "postgres", "create-postgres-client.ts"), createPostgresClient);
    await writeTextFile(join(root, "packages", "database", "src", "migrations", "run-migrations.ts"), runMigrations);
    await writeTextFile(join(root, "packages", "database", "src", "index.ts"), databaseIndex(database));
  }

  if (database === "sqlserver") {
    await ensureDir(join(root, "packages", "database", "src", "sqlserver"));
    await writeTextFile(join(root, "packages", "database", "src", "sqlserver", "create-sqlserver-config.ts"), createSqlServerConfig);
    await writeTextFile(join(root, "packages", "database", "src", "index.ts"), databaseIndex(database));
  }

  if (database === "dynamodb") {
    await ensureDir(join(root, "packages", "persistence", "src", "dynamodb"));
    await writeTextFile(join(root, "packages", "persistence", "src", "dynamodb", "create-dynamodb-config.ts"), createDynamoDbConfig);
    await writeTextFile(join(root, "packages", "persistence", "src", "index.ts"), persistenceIndex);
  }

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
  assertSupportedDatabase(config.database);

  console.error(`Creating ${config.packageManager} DDD monorepo with ${config.database} persistence at ${config.target}`);

  await ensureDir(config.target);
  await writeTextFile(join(config.target, "package.json"), rootPackageJson(config));
  await writeTextFile(join(config.target, "tsconfig.json"), tsconfig);
  await writeTextFile(join(config.target, "README.md"), `# my-platform\n\nGenerated Bun/pnpm functional DDD monorepo.\n\nPersistence: ${config.database}.\n`);

  if (config.packageManager === "pnpm") {
    await writeTextFile(join(config.target, "pnpm-workspace.yaml"), pnpmWorkspaceYaml);
  }

  await createFrontend(config.target, config.frontend);
  await Promise.all(config.backends.map((backend) => createBackend(config.target, backend, config)));
  await createPackages(config.target, config);

  console.log(JSON.stringify({ ok: true, target: config.target, packageManager: config.packageManager, database: config.database, backends: config.backends }, null, 2));
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  console.log(JSON.stringify({ ok: false, error: String(error) }, null, 2));
  process.exit(1);
});
