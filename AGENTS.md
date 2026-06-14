# AGENTS.md

This repository contains an agent skill for building and reviewing Bun/pnpm TypeScript monorepos using Domain-Driven Design, functional programming, Postgres by default, configurable persistence, migrations/schema ownership, and strict backend boundaries.

## Repository Overview

The skill lives in:

```txt
skills/bun-pnpm-ddd-architecture/
```

It follows the Agent Skills structure:

```txt
skills/{skill-name}/
  SKILL.md
  agents/
  scripts/
  references/
  lib/
```

## Rules for Maintaining This Skill

- Keep `SKILL.md` focused and under 500 lines when possible.
- Put detailed examples and long explanations in `references/`.
- Use progressive disclosure: link directly from `SKILL.md` to reference files.
- Scripts must write status messages to stderr and machine-readable JSON to stdout.
- Prefer TypeScript/JavaScript examples that use functions, immutable data, factories, ports, and pure domain operations.
- Prefer readable functional code. Use `if`, early returns, and local workflow variables when they are clearer than nested ternaries or expression-heavy pipelines.
- Use `Readonly` for domain records, but do not add setter-like functions for every simple field update.
- Keep aggregate examples split into `*.aggregate.ts`, `*.factory.ts`, and `*.transitions.ts` when the aggregate has creation rules and state transitions.
- Model child entity changes through aggregate transitions when invariants are involved.
- Do not model huge child collections as always-loaded aggregate fields; recommend repositories, pagination, streaming, and batches.
- Keep Postgres as the default persistence recommendation, but do not make examples Postgres-only when the user specifies SQL Server, DynamoDB, or another store.
- Keep database clients, SDKs, SQL queries, table keys, and provider-specific persistence details in infrastructure adapters/mappers.
- Do not introduce class-based DDD examples unless the example explicitly explains why a class is unavoidable.
- Do not add Yarn examples. Only Bun and pnpm are supported.
- Do not add simplified DDD structures that omit domain/application/infrastructure boundaries.
- Do not place business entities like `Order`, `Payment`, `Customer`, or `Product` in `packages/`.
- Do not recommend backend-to-backend imports of internal modules.
- Do not add README files inside skill folders unless the skill format explicitly requires them; prefer `SKILL.md` plus direct `references/`.

## Skill Design Intent

This skill is intentionally opinionated. It should guide agents toward scalable structures for projects expected to grow, not toward minimal demos.

The default architecture is:

- Monorepo with `apps/` and `packages/`
- One DDD boundary per backend
- Modules inside each backend
- Functional domain model
- Ports in application layer
- Adapters in infrastructure layer
- Contracts for integration between apps
- Persistence changes owned by the backend that owns the data
- Database-specific adapters in infrastructure

## Before Editing

When changing examples, verify they still satisfy:

- No infrastructure imports from `domain/`
- No controller importing SQL directly
- No use case importing another backend internals
- No entity/value object in shared `packages/`
- No `OrderService` or `PaymentService` god object
- No setter-style domain function that only wraps `{ ...entity, field }`
- No expression-heavy functional example that is less readable than simple control flow
- No aggregate that always loads thousands of child records when metadata or streaming would work
- No database-specific code leaking into domain or application use cases
- Postgres examples marked as default, not mandatory
- Bun and pnpm examples both present where package manager behavior matters
