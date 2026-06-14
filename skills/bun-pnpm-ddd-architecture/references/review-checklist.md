# Review Checklist

Use this checklist when reviewing or generating a project.

## Monorepo

- [ ] Uses `apps/` for runnable applications.
- [ ] Uses `packages/` for reusable libraries only.
- [ ] Supports Bun or pnpm, not Yarn.
- [ ] Bun setup includes root `package.json` workspaces.
- [ ] pnpm setup includes `pnpm-workspace.yaml`.
- [ ] Packages use `workspace:*` for internal dependencies.

## Backends

- [ ] Each backend owns its modules.
- [ ] Each backend owns its migrations, schema definitions, table definitions, indexes, or persistence IaC.
- [ ] No backend imports another backend's internal domain/application/infrastructure files.
- [ ] Cross-backend communication uses contracts, ports, HTTP clients, or events.

## Modules

- [ ] Every business module has `domain/`, `application/`, `infrastructure/`, and `index.ts`.
- [ ] `domain/` contains value objects, aggregates, events, repository ports, domain services, and errors.
- [ ] `application/` contains use cases, commands, responses, ports, facades, and mappers.
- [ ] `infrastructure/` contains controllers, routes, persistence adapters, HTTP clients, provider adapters, and event handlers.

## Functional DDD

- [ ] Domain uses types and functions by default.
- [ ] Aggregates are immutable records.
- [ ] Aggregate creation lives in factories when creation has rules/events.
- [ ] Aggregate state changes live in transition functions.
- [ ] Domain transitions are pure functions.
- [ ] Expected errors use `Result` or tagged unions.
- [ ] Use cases are factory functions.
- [ ] Dependencies are passed as parameters.
- [ ] Use case control flow is readable, with `if` and local variables when clearer than ternaries.
- [ ] `Readonly` prevents accidental mutation without forcing setter-like functions for every field.
- [ ] Child entities are changed through the aggregate root when invariants are involved.
- [ ] No unnecessary classes.

## Database and migrations

- [ ] `packages/database` or `packages/persistence` contains generic utilities only.
- [ ] App-specific migrations, schema changes, table definitions, or IaC live in the owning backend.
- [ ] If one database server is shared, schemas/namespaces are separated by backend/context.
- [ ] A backend does not write tables owned by another backend.
- [ ] Database-specific details stay in infrastructure adapters and mappers.

## Spaghetti-code signals

- [ ] No `OrderService`/`PaymentService` god objects.
- [ ] No controllers with SQL and business rules mixed.
- [ ] No provider statuses inside domain models.
- [ ] No generic `utils` hiding business logic.
- [ ] No business entities in `packages/`.
- [ ] No domain imports from infrastructure.
- [ ] No expression-heavy functional code that hides workflow intent.
- [ ] No always-loaded aggregate fields for very large child collections.
