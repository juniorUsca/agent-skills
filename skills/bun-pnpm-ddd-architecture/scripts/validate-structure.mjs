#!/usr/bin/env node
import { basename, dirname, join, relative } from "node:path";
import { readFile } from "node:fs/promises";
import { listFilesRecursive, pathExists } from "../lib/file-utils.mjs";

const parseArgs = (argv) => {
  const targetIndex = argv.indexOf("--target");
  return {
    target: targetIndex >= 0 ? argv[targetIndex + 1] : ".",
  };
};

const issue = (level, code, message, path = null) => ({ level, code, message, path });

const readJsonIfExists = async (path) => {
  if (!(await pathExists(path))) return null;
  return JSON.parse(await readFile(path, "utf8"));
};

const containsAny = (text, values) => values.some((value) => text.includes(value));

const mutableDomainOperations = [
  ".push(",
  ".pop(",
  ".splice(",
  ".sort(",
  ".reverse(",
];

const domainInfrastructurePatterns = [
  "from \"bun\"",
  "from 'bun'",
  "from \"mssql\"",
  "from 'mssql'",
  "from \"@aws-sdk/",
  "from '@aws-sdk/",
  "from \"mongodb\"",
  "from 'mongodb'",
  "from \"redis\"",
  "from 'redis'",
  "from \"ioredis\"",
  "from 'ioredis'",
  "fetch(",
  "process.env",
  "Bun.env",
  "DynamoDBClient",
  "MongoClient",
];

const main = async () => {
  const { target } = parseArgs(process.argv.slice(2));
  const issues = [];

  console.error(`Validating DDD monorepo structure at ${target}`);

  const rootPackage = await readJsonIfExists(join(target, "package.json"));

  if (!rootPackage) {
    issues.push(issue("error", "MISSING_ROOT_PACKAGE", "Root package.json is missing"));
  }

  const hasBunWorkspaces = Boolean(rootPackage?.workspaces);
  const hasPnpmWorkspace = await pathExists(join(target, "pnpm-workspace.yaml"));

  if (!hasBunWorkspaces && !hasPnpmWorkspace) {
    issues.push(issue("warning", "NO_WORKSPACE_CONFIG", "Expected Bun workspaces in package.json or pnpm-workspace.yaml"));
  }

  if (!(await pathExists(join(target, "apps")))) {
    issues.push(issue("error", "MISSING_APPS", "Missing apps/ directory"));
  }

  if (!(await pathExists(join(target, "packages")))) {
    issues.push(issue("error", "MISSING_PACKAGES", "Missing packages/ directory"));
  }

  const files = await listFilesRecursive(target);
  const relativeFiles = files.map((file) => relative(target, file));

  const forbiddenSharedBusinessPatterns = [
    "packages/orders/",
    "packages/payments/",
    "packages/customers/",
    "packages/catalog/",
    "packages/products/",
  ];

  for (const pattern of forbiddenSharedBusinessPatterns) {
    if (relativeFiles.some((file) => file.startsWith(pattern))) {
      issues.push(issue("error", "BUSINESS_PACKAGE", `Business module appears inside packages/: ${pattern}`));
    }
  }

  const tsFiles = files.filter((file) => file.endsWith(".ts") || file.endsWith(".tsx"));

  for (const file of tsFiles) {
    const rel = relative(target, file);
    const text = await readFile(file, "utf8");

    if (rel.includes("/domain/") && containsAny(text, domainInfrastructurePatterns)) {
      issues.push(issue("error", "DOMAIN_INFRA_IMPORT", "Domain code appears to import or use infrastructure/runtime/database APIs", rel));
    }

    if (rel.includes("/domain/") && containsAny(text, mutableDomainOperations)) {
      issues.push(issue("warning", "DOMAIN_MUTATION", "Mutable array operation detected in domain. Prefer immutable updates", rel));
    }

    if (rel.includes("apps/backend-") && containsAny(text, ["../backend-", "../../backend-", "../../../backend-"])) {
      issues.push(issue("error", "CROSS_BACKEND_IMPORT", "Backend appears to import another backend internals", rel));
    }

    if (/class\s+[A-Z]/.test(text) && rel.includes("/domain/")) {
      issues.push(issue("warning", "DOMAIN_CLASS", "Class detected in domain. This skill prefers functional domain modeling", rel));
    }

    if (/class\s+[A-Z].*UseCase/.test(text)) {
      issues.push(issue("warning", "CLASS_USE_CASE", "Class-based use case detected. Prefer function factories", rel));
    }

    if (/Service\.ts$|service\.ts$/.test(rel) && !rel.includes("/domain/services/") && !rel.includes("/application/services/")) {
      issues.push(issue("warning", "SUSPICIOUS_SERVICE", "Service file outside explicit DDD service folders", rel));
    }
  }

  const aggregateFiles = tsFiles.filter((file) => {
    const rel = relative(target, file);
    return /\/domain\/aggregates\/[^/]+\.aggregate\.ts$/.test(rel);
  });

  for (const aggregateFile of aggregateFiles) {
    const aggregateDir = dirname(aggregateFile);
    const aggregateName = basename(aggregateFile, ".aggregate.ts");
    const rel = relative(target, aggregateFile);

    if (!(await pathExists(join(aggregateDir, `${aggregateName}.factory.ts`)))) {
      issues.push(issue("warning", "MISSING_AGGREGATE_FACTORY", "Aggregate is missing a sibling factory file", rel));
    }

    if (!(await pathExists(join(aggregateDir, `${aggregateName}.transitions.ts`)))) {
      issues.push(issue("warning", "MISSING_AGGREGATE_TRANSITIONS", "Aggregate is missing a sibling transitions file", rel));
    }
  }

  const backendRoots = relativeFiles
    .filter((file) => /^apps\/backend-[^/]+\/package\.json$/.test(file))
    .map((file) => file.split("/").slice(0, 2).join("/"));

  for (const backendRoot of backendRoots) {
    const hasMigrations = await pathExists(join(target, backendRoot, "migrations"));
    const hasPersistenceInfra = relativeFiles.some((file) =>
      file.startsWith(`${backendRoot}/infra/`) ||
      file.includes(`${backendRoot}/src/modules/`) && file.includes("/infrastructure/persistence/"),
    );

    if (!hasMigrations && !hasPersistenceInfra) {
      issues.push(issue("warning", "BACKEND_WITHOUT_PERSISTENCE_OWNER", "Backend is missing migrations/ or infrastructure persistence definitions", backendRoot));
    }
  }

  console.log(JSON.stringify({ ok: issues.every((item) => item.level !== "error"), issues }, null, 2));
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  console.log(JSON.stringify({ ok: false, error: String(error) }, null, 2));
  process.exit(1);
});
