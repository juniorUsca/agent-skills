---
name: bun-pnpm-ddd-architecture
description: Use when creating, reviewing, or refactoring TypeScript monorepos with Bun or pnpm, DDD, functional programming, configurable persistence, Postgres by default, SQL Server, DynamoDB/NoSQL, migrations, shared packages, multiple backends, ports/adapters, contracts, and backend boundaries. Triggers on requests like "organiza mi proyecto DDD", "estructura Bun monorepo", "pnpm DDD", "dónde van las migrations", "DDD funcional", "SQL Server con DDD", "DynamoDB con DDD", or "evita código espagueti".
---

# Bun/pnpm Functional DDD Architecture

Guide the agent to design scalable TypeScript monorepos using Bun or pnpm, DDD, architecture hexagonal, functional programming, and persistence adapters.

This skill is intentionally opinionated: it assumes the project will grow and must avoid simplified structures that later become inconsistent.

Default to Postgres when the user does not specify a database, but keep persistence configurable. SQL Server, DynamoDB, and other databases are infrastructure concerns and must not leak into domain or application code.

## Non-Negotiable Rules

1. Prefer functional programming. Use types, factories, pure functions, immutable updates, `Result`/`Either`, ports as object/function types, and dependency injection through function arguments.
2. Do not use classes unless absolutely necessary. Avoid class-based entities, class-based use cases, and service classes by default.
3. Support only Bun and pnpm. Do not propose Yarn.
4. Use full DDD module boundaries: `domain/`, `application/`, and `infrastructure/` are required for business modules.
5. Do not propose a simplified module structure that removes these boundaries.
6. `packages/` is for reusable technical libraries, shared kernel primitives, contracts, config, logging, persistence helpers, and event bus abstractions.
7. Never put backend-owned business entities, aggregates, use cases, repositories, or infrastructure adapters in `packages/`.
8. Each backend owns its DDD modules and persistence changes: migrations, schema definitions, indexes, table definitions, or IaC.
9. Modules and backends communicate through ports, integration contracts, and events, not by importing each other’s internals.
10. Domain code must not import HTTP frameworks, Bun SQL, PostgreSQL clients, SQL Server clients, DynamoDB SDKs, queues, provider SDKs, controllers, or environment variables.
11. Prefer readable control flow. Functional DDD does not require nested ternaries, clever pipelines, or expression-only use cases.
12. Use `Readonly` for domain records, but do not create setter-like functions for every property.
13. Aggregates should expose creation through factories and state changes through transition functions.
14. Do not model huge child collections as always-loaded aggregate fields. Use repositories, pagination, streaming, and batches.

## When to Apply

Use this skill when the user asks to:

- Create a Bun or pnpm monorepo structure.
- Organize a Node.js/TypeScript project with DDD.
- Decide what goes in `apps/` vs `packages/`.
- Decide where database migrations, schema changes, or infrastructure-owned persistence definitions should live.
- Choose Postgres, SQL Server, DynamoDB, or another database without breaking DDD boundaries.
- Split a system into multiple backends.
- Share code between backends without coupling them.
- Replace service-layer spaghetti with domain/application/infrastructure boundaries.
- Use DDD without class-heavy OOP.
- Model aggregates, entities, value objects, factories, and transitions in a functional style.
- Review whether a domain model is too mutable, too nested, too coupled, or too large to load safely.

## How It Works

1. Identify the package manager: Bun or pnpm. If unspecified, give both examples or ask only if the task cannot continue.
2. Identify the persistence target. Default to Postgres only when the user does not specify SQL Server, DynamoDB, or another database.
3. Identify apps/backends and bounded contexts.
4. Keep business modules inside the owning backend.
5. Use `packages/` only for generic tools, contracts, and optional shared infrastructure helpers.
6. For every business module, generate full DDD folders: `domain`, `application`, `infrastructure`, and `index.ts`.
7. Use functional domain examples from `references/functional-ddd-guidelines.md`, `references/aggregate-design.md`, and `references/code-examples.md`.
8. Place migrations/schema changes/IaC definitions in the backend that owns the data. Use `packages/database` or `packages/persistence` only for generic helpers.
9. Detect anti-patterns using `references/anti-patterns.md`.
10. Present results with a tree, reasoning, and concrete file examples.

## Required Reference Files

Read these when relevant:

- `references/architecture-principles.md` - core DDD and hexagonal rules.
- `references/functional-ddd-guidelines.md` - how to model DDD without OOP-heavy classes.
- `references/aggregate-design.md` - simple aggregate file layout, factories, transitions, child entities, `Readonly`, and large collections.
- `references/persistence-options.md` - Postgres default, SQL Server, DynamoDB/NoSQL, migrations, repository adapters, and ownership rules.
- `references/monorepo-structure.md` - Bun/pnpm layouts and package manager examples.
- `references/packages-and-migrations.md` - what belongs in `packages/`, persistence helper packages, and where migrations/schema changes go.
- `references/module-blueprints.md` - full module folder blueprints.
- `references/backend-boundaries-and-contracts.md` - cross-module/backend communication.
- `references/code-examples.md` - complete functional TypeScript and SQL examples.
- `references/anti-patterns.md` - common spaghetti-code traps.
- `references/review-checklist.md` - checklist for reviews.

## Scripts

Generate a starter structure. Scripts are optional helpers; when coding for the user, prefer the skill guidance over script output if the project needs a custom shape.

```bash
node scripts/generate-structure.mjs --target ./my-platform --package-manager bun --database postgres --backends commerce,payments --frontend frontend
```

With pnpm and SQL Server:

```bash
node scripts/generate-structure.mjs --target ./my-platform --package-manager pnpm --database sqlserver --backends commerce,payments --frontend frontend
```

Validate an existing structure:

```bash
node scripts/validate-structure.mjs --target ./my-platform
```

## Present Results to User

When answering, include:

1. The recommended repository name when asked.
2. A complete folder tree.
3. The difference between `apps/` and `packages/`.
4. Bun and pnpm workspace examples when package manager setup is discussed.
5. Persistence and migration/schema ownership rules.
6. Functional DDD examples, not class-based examples.
7. Anti-patterns that would create spaghetti code.
8. A direct recommendation, not multiple vague options, unless the tradeoff is important.

## Default Recommendation

Use this default unless the user provides a stronger reason:

```txt
apps/
  frontend/
  backend-commerce/
  backend-payments/
packages/
  shared-kernel/
  contracts/
  database/
  persistence/ # optional for non-SQL generic helpers
  logger/
  env/
  errors/
  event-bus/
  tsconfig/
```

Migrations default to:

```txt
apps/backend-commerce/migrations/
apps/backend-payments/migrations/
```

The rule of thumb:

```txt
packages comparte herramientas y contratos.
apps contienen negocio.
Postgres es el default, no una obligacion.
```
