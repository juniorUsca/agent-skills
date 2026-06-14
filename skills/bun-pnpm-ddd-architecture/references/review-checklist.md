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
- [ ] Each backend has its own migrations folder.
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
- [ ] Domain transitions are pure functions.
- [ ] Expected errors use `Result` or tagged unions.
- [ ] Use cases are factory functions.
- [ ] Dependencies are passed as parameters.
- [ ] No unnecessary classes.

## Database and migrations

- [ ] `packages/database` contains generic DB utilities only.
- [ ] App-specific migrations live in the owning backend.
- [ ] If one Postgres server is shared, schemas are separated by backend/context.
- [ ] A backend does not write tables owned by another backend.

## Spaghetti-code signals

- [ ] No `OrderService`/`PaymentService` god objects.
- [ ] No controllers with SQL and business rules mixed.
- [ ] No provider statuses inside domain models.
- [ ] No generic `utils` hiding business logic.
- [ ] No business entities in `packages/`.
- [ ] No domain imports from infrastructure.
