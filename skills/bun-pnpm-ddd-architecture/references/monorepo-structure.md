# Monorepo Structure

## Default repository structure

```txt
my-platform/
├── apps/
│   ├── frontend/
│   ├── backend-commerce/
│   └── backend-payments/
│
├── packages/
│   ├── shared-kernel/
│   ├── contracts/
│   ├── database/
│   ├── persistence/   # optional for non-SQL generic helpers
│   ├── logger/
│   ├── env/
│   ├── errors/
│   ├── event-bus/
│   └── tsconfig/
│
├── package.json
├── tsconfig.json
└── README.md
```

## Root `package.json` with Bun workspaces

```json
{
  "name": "my-platform",
  "private": true,
  "type": "module",
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "dev:commerce": "bun --cwd apps/backend-commerce dev",
    "dev:payments": "bun --cwd apps/backend-payments dev",
    "dev:frontend": "bun --cwd apps/frontend dev",
    "migrate:commerce": "bun --cwd apps/backend-commerce migrate",
    "migrate:payments": "bun --cwd apps/backend-payments migrate",
    "test": "bun test"
  }
}
```

## Root files with pnpm workspaces

`package.json`:

```json
{
  "name": "my-platform",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@10.0.0",
  "scripts": {
    "dev:commerce": "pnpm --dir apps/backend-commerce dev",
    "dev:payments": "pnpm --dir apps/backend-payments dev",
    "dev:frontend": "pnpm --dir apps/frontend dev",
    "migrate:commerce": "pnpm --dir apps/backend-commerce migrate",
    "migrate:payments": "pnpm --dir apps/backend-payments migrate",
    "test": "pnpm -r test"
  }
}
```

`pnpm-workspace.yaml`:

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

## App package examples

`apps/backend-commerce/package.json`:

```json
{
  "name": "@platform/backend-commerce",
  "type": "module",
  "scripts": {
    "dev": "bun run src/main.ts",
    "migrate": "bun run scripts/migrate.ts",
    "test": "bun test"
  },
  "dependencies": {
    "@platform/contracts": "workspace:*",
    "@platform/database": "workspace:*",
    "@platform/persistence": "workspace:*",
    "@platform/env": "workspace:*",
    "@platform/event-bus": "workspace:*",
    "@platform/logger": "workspace:*",
    "@platform/shared-kernel": "workspace:*"
  }
}
```

When using pnpm, keep the same `workspace:*` dependency references.

Use `@platform/database` for generic SQL helpers. Use `@platform/persistence` only when generic non-SQL helpers are useful. Do not add these packages if the project does not need shared helpers; backend-local infrastructure adapters are enough for many projects.

## TypeScript path policy

Prefer package imports for cross-package dependencies:

```ts
import type { CreatePaymentRequest } from "@platform/contracts/payment";
import { ok, err } from "@platform/shared-kernel/result";
```

Avoid deep relative imports across modules:

```ts
import { createPayment } from "../../../../backend-payments/src/modules/payments/application";
```

## App-internal module structure

```txt
apps/backend-commerce/src/modules/orders/
├── domain/
├── application/
├── infrastructure/
└── index.ts
```

Do not move `orders` to `packages/orders` if `orders` belongs only to commerce.
