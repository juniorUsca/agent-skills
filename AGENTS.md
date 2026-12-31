# AGENTS.md

This repository contains an agent skill for building and reviewing TypeScript backends, independently or in monorepos, using Domain-Driven Design, functional programming, database-independent ports, migrations/schema ownership, and strict backend boundaries.

## Repository Overview

The skill lives in:

```txt
skills/functional-ddd-architecture/
```

It follows the Agent Skills structure:

```txt
skills/{skill-name}/
  SKILL.md
  agents/
  references/
```

## Rules for Maintaining This Skill

- Keep `SKILL.md` focused and under 500 lines when possible.
- Write the skill's documentation in Spanish and its code examples and tests in English. For new projects, use kebab-case for folders and file stems, role suffixes for TypeScript files, camelCase for variables and functions, PascalCase for types, and UPPER_SNAKE_CASE for global constants. Respect existing conventions, published contracts and precise domain terms.
- Put detailed examples and long explanations in `references/`.
- Use progressive disclosure: link directly from `SKILL.md` to reference files.
- Run `npm test` at the repository root after changing TypeScript examples. Keep the example tests outside the installed skill. Name the intended file with a backticked path on its own line immediately before each TypeScript block. Use `src/` for paths relative to the backend and module-relative paths in the Orders and Payments walkthroughs.
- Keep this skill focused on the architecture standard, examples and code review. Exclude project generators and automated structure validators.
- Prefer TypeScript examples that use functions, immutable data, factories, ports, and pure domain operations.
- Check all TypeScript examples with `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` enabled. Recommend all three for new projects. Inspect inherited options per app and package before proposing gradual adoption in existing projects.
- Use project aliases for backend-local shared code and module entry points. Prefer relative paths for nearby files inside a module and public package names across workspaces. Check alias resolution during type checking, execution and tests. Never use aliases to reach another module's private files.
- Keep identity, access and correlation scoped to each execution. Explicitly project public outputs and capture stable identifiers before asynchronous work. Cover rollback, retries, late events and contract upgrades where applicable.
- Use `Result<T, E>` for expected errors that need a caller decision, including a known uncertain payment outcome. Reuse the project's equivalent or keep the implementation dependency-free in `src/shared/core/`. Propagate unexpected failures as exceptions and keep technical diagnostics out of public responses.
- Prefer readable functional code. Use `if`, early returns, and local workflow variables when they are clearer than nested ternaries or expression-heavy pipelines.
- Use `Readonly` for domain records, but do not add setter-like functions for every simple field update.
- Group each aggregate under `domain/aggregates/<aggregate>/` with its child entities, errors, domain events and tests. Create only files that have a purpose.
- Keep aggregate examples split into `*.aggregate.ts`, `*.factory.ts`, and `*.transitions.ts` when the aggregate has creation rules and state transitions.
- Model child entity changes through aggregate transitions when invariants are involved.
- Group operations under `application/commands/<action>/` for business changes and `application/queries/<action>/` for read-only projections. Keep tests beside each operation and ports in `application/ports/`.
- Give each application command and query one typed, immutable input object, even for a single field. Keep nested values and collections read-only. Inject dependencies separately at creation time. Pure domain functions can use direct parameters.
- Inject dependencies into module, use case and adapter factories through one typed, read-only object, even for one dependency. Declare explicit return types for public contracts, including exported factories and operations. Allow inference inside implementations and preserve existing public contracts.
- Group ports by responsibility under `application/ports/`: `repositories/*.repository.ts` for aggregate persistence, `readers/*.reader.ts` for read projections, `gateways/*.gateway.ts` for other modules and systems, and `publishers/*.publisher.ts` for integration events. Create only the groups in use. Keep contracts specific to their consumer and independent of providers.
- Place driving adapters in `infrastructure/inbound/` (HTTP, consumers, webhooks, jobs) and implementations of application ports in `infrastructure/outbound/` (persistence, gateways, publishers). Keep format validation and mapping with the relevant adapter. Inbound adapters invoke commands or queries without calling outbound adapters directly.
- Group HTTP controllers, tests and any needed schemas by operation under `infrastructure/inbound/http/<action>/`. Register the resource's routes in the sibling `<resource>.routes.ts` file. Keep use cases independent of HTTP.
- Group inbound consumers and tests by integration event under `infrastructure/inbound/consumers/<event>/`. Reuse available schemas and add local schemas or mappers only as needed. Delegate to idempotent commands, acknowledge after durable processing and distinguish retryable failures from permanent ones.
- Group outbound publishers by event family under `infrastructure/outbound/publishers/<family>/` with tests and per-event mappers as needed. Keep distinct delivery guarantees or destinations separate. For required delivery, use a transactional outbox or an equivalent guarantee and preserve event identity across retries.
- Group webhooks under `infrastructure/inbound/webhooks/<provider>/` and scheduled jobs under `infrastructure/inbound/jobs/<action>/`. Keep tests beside each adapter and delegate work to application operations.
- Group repository adapters, aggregate-specific readers, record mappers and their tests under `infrastructure/outbound/persistence/<aggregate>/`. Reserve `persistence/projections/` for read models that combine multiple aggregates. Keep application ports grouped by responsibility.
- Group gateway adapters and tests by integration in `infrastructure/outbound/gateways/<integration>/`. Add clients, response schemas and mappers there as needed. Keep the consumer's port in `application/ports/gateways/`. Local calls may use an injected public operation.
- A command may return a result. Queries must preserve business state and must not publish business events. This organization requires no message bus or separate data stores.
- Compose each module's internal adapters and operations in `<module>.module.ts`. Use `index.ts` as the only public entry point for the module factory and public types. Expose operations under `commands` and `queries` on the instance.
- Wire modules through the public operations required by the consumer. Keep repositories, domain types, individual handler factories and clients private. Importing the module must not create resources.
- Do not model huge child collections as always-loaded aggregate fields; recommend repositories, pagination, streaming, and batches.
- Leave the database choice to the user or project. Without an existing choice, keep examples independent of any database engine.
- Keep database clients, SDKs, SQL queries, table keys, and provider-specific persistence details in infrastructure adapters/mappers.
- Split reusable backend code between pure, business-neutral primitives in `src/shared/core/` and shared technical facilities in `src/shared/infrastructure/`. Keep business models and rules in their owning modules.
- Shared code must never depend on `modules/`. Domain and application code may use only the pure core from shared code. Check transitive dependencies and re-exports. Extract packages only for reuse across applications.
- Do not introduce class-based DDD examples unless the example explicitly explains why a class is unavoidable.
- Keep the skill independent of package managers and runtimes. Respect the tooling already chosen by the project.
- Do not add simplified DDD structures that omit domain/application/infrastructure boundaries.
- Do not place business entities like `Order`, `Payment`, `Customer`, or `Product` in `packages/`.
- Do not recommend backend-to-backend imports of internal modules.
- Do not add README files inside skill folders unless the skill format explicitly requires them; prefer `SKILL.md` plus direct `references/`.

## Skill Design Intent

This skill is intentionally opinionated. It should guide agents toward scalable structures for projects expected to grow, not toward minimal demos.

The architecture applies to standalone backends and monorepos:

- Follow the existing project layout. A standalone backend owns its root and local helpers. Use `apps/`, `packages/` and workspace dependencies only in a monorepo.
- One DDD boundary per backend
- Modules inside each backend
- Functional domain model
- Ports in application layer
- Inbound and outbound adapters in the infrastructure layer
- Contracts for integration between apps
- Persistence changes owned by the backend that owns the data
- Database-specific adapters in infrastructure

## Before Editing

When changing examples, verify they still satisfy:

- No infrastructure imports from `domain/`
- No controller importing SQL directly
- No use case importing another backend internals
- No entity/value object in shared `packages/`
- No dependency from shared core to infrastructure, runtime configuration or business modules
- No `OrderService` or `PaymentService` god object
- No setter-style domain function that only wraps `{ ...entity, field }`
- No expression-heavy functional example that is less readable than simple control flow
- No aggregate that always loads thousands of child records when metadata or streaming would work
- No database-specific code leaking into domain or application use cases
- Database-specific examples apply only to an explicitly selected engine
- A standalone backend works without a workspace, a frontend, or shared packages
- Architecture examples work with the project's package manager and runtime
