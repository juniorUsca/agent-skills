---
name: bun-pnpm-ddd-architecture
description: Use when creating, reviewing, or refactoring TypeScript monorepos with Bun or pnpm, DDD, functional programming, PostgreSQL migrations, shared packages, multiple backends, ports/adapters, contracts, and backend boundaries. Triggers on requests like "organiza mi proyecto DDD", "estructura Bun monorepo", "pnpm DDD", "dónde van las migrations", "DDD funcional", or "evita código espagueti".
---

# Bun/pnpm Functional DDD Architecture

Guide the agent to design scalable TypeScript monorepos using Bun or pnpm, PostgreSQL, DDD, architecture hexagonal, and functional programming.

This skill is intentionally opinionated: it assumes the project will grow and must avoid simplified structures that later become inconsistent.

## Non-Negotiable Rules

1. Prefer functional programming. Use types, factories, pure functions, immutable updates, `Result`/`Either`, ports as object/function types, and dependency injection through function arguments.
2. Do not use classes unless absolutely necessary. Avoid class-based entities, class-based use cases, and service classes by default.
3. Support only Bun and pnpm. Do not propose Yarn.
4. Use full DDD module boundaries: `domain/`, `application/`, and `infrastructure/` are required for business modules.
5. Do not propose a simplified module structure that removes these boundaries.
6. `packages/` is for reusable technical libraries, shared kernel primitives, contracts, config, logging, database helpers, and event bus abstractions.
7. Never put backend-owned business entities, aggregates, use cases, repositories, or infrastructure adapters in `packages/`.
8. Each backend owns its DDD modules and migrations.
9. Modules and backends communicate through ports, integration contracts, and events, not by importing each other’s internals.
10. Domain code must not import HTTP frameworks, Bun SQL, PostgreSQL clients, queues, SDKs, controllers, or environment variables.
11. Prefer readable control flow. Functional DDD does not require nested ternaries, clever pipelines, or expression-only use cases.
12. Use `Readonly` for domain records, but do not create setter-like functions for every property.
13. Aggregates should expose creation through factories and state changes through transition functions.
14. Do not model huge child collections as always-loaded aggregate fields. Use repositories, pagination, streaming, and batches.

## When to Apply

Use this skill when the user asks to:

- Create a Bun or pnpm monorepo structure.
- Organize a Node.js/TypeScript project with DDD.
- Decide what goes in `apps/` vs `packages/`.
- Decide where PostgreSQL migrations should live.
- Split a system into multiple backends.
- Share code between backends without coupling them.
- Replace service-layer spaghetti with domain/application/infrastructure boundaries.
- Use DDD without class-heavy OOP.
- Model aggregates, entities, value objects, factories, and transitions in a functional style.
- Review whether a domain model is too mutable, too nested, too coupled, or too large to load safely.

## How It Works

1. Identify the package manager: Bun or pnpm. If unspecified, give both examples or ask only if the task cannot continue.
2. Identify apps/backends and bounded contexts.
3. Keep business modules inside the owning backend.
4. Use `packages/` only for generic tools and contracts.
5. For every business module, generate full DDD folders: `domain`, `application`, `infrastructure`, and `index.ts`.
6. Use functional domain examples from `references/functional-ddd-guidelines.md`, `references/aggregate-design.md`, and `references/code-examples.md`.
7. Place migrations in the backend that owns the data. Use `packages/database` only for connection helpers and a generic migrator.
8. Detect anti-patterns using `references/anti-patterns.md`.
9. Present results with a tree, reasoning, and concrete file examples.

## Required Reference Files

Read these when relevant:

- `references/architecture-principles.md` - core DDD and hexagonal rules.
- `references/functional-ddd-guidelines.md` - how to model DDD without OOP-heavy classes.
- `references/aggregate-design.md` - simple aggregate file layout, factories, transitions, child entities, `Readonly`, and large collections.
- `references/monorepo-structure.md` - Bun/pnpm layouts and package manager examples.
- `references/packages-and-migrations.md` - what belongs in `packages/` and where migrations go.
- `references/module-blueprints.md` - full module folder blueprints.
- `references/backend-boundaries-and-contracts.md` - cross-module/backend communication.
- `references/code-examples.md` - complete functional TypeScript and SQL examples.
- `references/anti-patterns.md` - common spaghetti-code traps.
- `references/review-checklist.md` - checklist for reviews.

## Scripts

Generate a starter structure:

```bash
node scripts/generate-structure.mjs --target ./my-platform --package-manager bun --backends commerce,payments --frontend frontend
```

With pnpm:

```bash
node scripts/generate-structure.mjs --target ./my-platform --package-manager pnpm --backends commerce,payments --frontend frontend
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
5. Migration ownership rules.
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
```
