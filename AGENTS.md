# AGENTS.md

This repository contains an agent skill for building and reviewing Bun/pnpm TypeScript monorepos using Domain-Driven Design, functional programming, PostgreSQL migrations, and strict backend boundaries.

## Repository Overview

The skill lives in:

```txt
skills/bun-pnpm-ddd-architecture/
```

It follows the Agent Skills structure:

```txt
skills/{skill-name}/
  SKILL.md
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
- Do not introduce class-based DDD examples unless the example explicitly explains why a class is unavoidable.
- Do not add Yarn examples. Only Bun and pnpm are supported.
- Do not add simplified DDD structures that omit domain/application/infrastructure boundaries.
- Do not place business entities like `Order`, `Payment`, `Customer`, or `Product` in `packages/`.
- Do not recommend backend-to-backend imports of internal modules.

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
- Migrations owned by the backend that owns the data

## Before Editing

When changing examples, verify they still satisfy:

- No infrastructure imports from `domain/`
- No controller importing SQL directly
- No use case importing another backend internals
- No entity/value object in shared `packages/`
- No `OrderService` or `PaymentService` god object
- Bun and pnpm examples both present where package manager behavior matters
