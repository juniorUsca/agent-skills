import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { buildSync } from "esbuild";

const require = createRequire(import.meta.url);
const tsc = require.resolve("typescript/bin/tsc");
const typeRoots = [dirname(dirname(require.resolve("@types/node/package.json")))];
const references = resolve(process.argv[2] ?? "skills/typescript-functional-ddd", "references");
const read = (file) => readFileSync(join(references, file), "utf8").replaceAll("\r\n", "\n");
const options = (file) => JSON.parse(read(file).match(/```json\n([\s\S]+?)\n```/)[1]).compilerOptions;
const strict = options("functional-ddd-guidelines.md");
const { paths } = options("module-blueprints.md");
assert.deepEqual(strict, { strict: true, noUncheckedIndexedAccess: true, exactOptionalPropertyTypes: true });

// A path above each example names the file that the reader would create.
const sources = new Map();
for (const file of readdirSync(references).filter((name) => name.endsWith(".md"))) {
  const markdown = read(file);
  const owner = file === "event-publishers.md" ? "payments" : "orders";
  for (const block of markdown.matchAll(/^```ts\n([\s\S]*?)\n```$/gm)) {
    const label = markdown.slice(0, block.index).match(/(?:^|\n)`([\w./-]+\.ts)`\n\n$/)?.[1];
    assert(
      label && !label.startsWith("/") && !label.split("/").includes(".."),
      file + ": missing or unsafe example path",
    );
    const path = label.startsWith("src/") ? label : "src/modules/" + owner + "/" + label;
    assert(!sources.has(path), "Duplicate example: " + path);
    sources.set(path, block[1]);
  }
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text + "\n");
}

function checkExamples(root, layout) {
  const workspace = layout !== "standalone";
  const sharedCore = layout === "workspace-shared";
  const commerce = workspace ? "apps/commerce/" : "";
  const payments = workspace ? "apps/payments/" : "";
  const tests = [];
  for (const [path, source] of sources) {
    let destination = (path.startsWith("src/modules/payments/") ? payments : commerce) + path;
    let code = source;
    if (workspace) {
      if (path.startsWith("src/contracts/")) {
        destination = path.replace("src/contracts/", "packages/contracts/");
      }
      code = code.replaceAll('"@/contracts"', '"@platform/contracts"');
    }
    if (sharedCore) {
      if (path.startsWith("src/shared/core/")) {
        destination = path.replace("src/shared/core/", "packages/shared-core/");
      }
      code = code.replaceAll('"@/shared/core"', '"@platform/shared-core"');
    }
    write(join(root, destination), code);
    if (path.endsWith(".test.ts")) tests.push(destination);
  }
  assert(tests.length > 0);
  const orderTests = commerce + "src/modules/orders/regression.test.ts";
  write(join(root, orderTests), readFileSync(new URL("./orders.test.ts", import.meta.url), "utf8"));
  tests.push(orderTests);
  const typeChecks = readFileSync(new URL("./consumer.types.ts", import.meta.url), "utf8");
  write(join(root, commerce, "src/consumer.types.ts"), typeChecks);
  for (const app of new Set([commerce, payments])) {
    const aliases = { ...paths };
    if (workspace) aliases["@platform/contracts"] = ["../../packages/contracts/index.ts"];
    if (sharedCore) aliases["@platform/shared-core"] = ["../../packages/shared-core/index.ts"];
    const compilerOptions = {
      ...strict,
      target: "ES2022",
      module: "ESNext",
      moduleResolution: "Bundler",
      noEmit: true,
      types: ["node"],
      typeRoots,
      paths: aliases,
      verbatimModuleSyntax: true,
    };
    const config = join(root, app, "tsconfig.json");
    write(config, JSON.stringify({ compilerOptions, include: ["src/**/*.ts"] }));
    execFileSync(process.execPath, [tsc, "-p", config], { stdio: "inherit" });
  }

  // Keep producer and consumer separate. Only serialized events cross the test boundary.
  const publisher = payments + "src/modules/payments/infrastructure/outbound/publishers/payment-events/";
  const consumer = commerce + "src/modules/orders/infrastructure/inbound/consumers/payment-approved/";
  const entryPoints = [
    ...tests,
    { in: publisher + "payment-approved.mapper.ts", out: "v1" },
    { in: publisher + "payment-approved-v2.mapper.ts", out: "v2" },
    { in: consumer + "payment-approved.consumer.ts", out: "consumer" },
    { in: publisher + "payment-events.publisher.adapter.ts", out: "publisher" },
    {
      in:
        payments +
        "src/modules/payments/application/commands/dispatch-payment-events/dispatch-payment-events.command.ts",
      out: "dispatch",
    },
  ];
  buildSync({
    absWorkingDir: root,
    entryPoints,
    outbase: ".",
    outdir: "out",
    bundle: true,
    platform: "node",
    format: "cjs",
    sourcemap: "inline",
  });
  const programs = tests.map((file) => join(root, "out", file.replace(/\.ts$/, ".js")));
  programs.push(fileURLToPath(new URL("./roundtrip.test.mjs", import.meta.url)));
  execFileSync(process.execPath, ["--enable-source-maps", "--test", ...programs], {
    cwd: root,
    stdio: "inherit",
  });
}

for (const layout of ["standalone", "workspace-local", "workspace-shared"]) {
  console.log(layout, sources.size, "TypeScript examples");
  const root = mkdtempSync(join(tmpdir(), "typescript-functional-ddd-"));
  try {
    checkExamples(root, layout);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
