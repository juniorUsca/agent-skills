# Architecture Principles

## Goal

Create scalable TypeScript monorepos using DDD, architecture hexagonal, Bun or pnpm, functional programming, and database adapters.

Postgres is the default recommendation when the user does not specify persistence. SQL Server, DynamoDB, and other stores are valid infrastructure choices.

The goal is not to create a minimal demo. The goal is to prevent future coupling when the project becomes large.

## Bounded contexts and backends

A backend owns its own domain model. If there are two backends, each backend has its own DDD structure.

Example:

```txt
backend-commerce
  owns customers, catalog, orders, inventory, notifications

backend-payments
  owns payments, refunds, tokens, providers, webhooks
```

Do not share internal domain models between backends.

Incorrect:

```ts
import { PaymentAggregate } from "../../backend-payments/src/modules/payments/domain";
```

Correct:

```ts
import type { CreatePaymentRequest } from "@platform/contracts/payment";
```

## Layers per module

Every business module must contain:

```txt
module-name/
  domain/
  application/
  infrastructure/
  index.ts
```

### domain

Contains pure business rules.

Allowed:

- Aggregates as immutable types, factories, and pure transition functions.
- Entities as typed records.
- Value objects as branded/validated types.
- Domain events.
- Domain errors.
- Repository ports as interfaces or function/object types.
- Domain services as pure functions.

Forbidden:

- HTTP controllers.
- SQL clients.
- Database SDKs.
- `Bun.env` or `process.env`.
- SDKs.
- Queue clients.
- Logger implementations.
- Framework decorators.

### application

Coordinates use cases.

Allowed:

- Use case factories.
- Commands and responses.
- Ports for external dependencies.
- Application services as functional facades.
- Transaction boundaries through ports.
- Mapping to DTOs.

Forbidden:

- SQL queries directly.
- HTTP framework details.
- Provider SDKs directly.
- Importing another backend's internals.

### infrastructure

Implements the outside world.

Allowed:

- Controllers and routes.
- Persistence adapters for Postgres, SQL Server, DynamoDB, or another store.
- HTTP clients.
- Event publishers/subscribers.
- Queue consumers.
- Provider SDK wrappers.
- Persistence mappers.
- Env and config wiring.

## Direction of dependencies

Dependencies point inward:

```txt
infrastructure -> application -> domain
```

The domain must not depend on application or infrastructure.

The database must not shape the domain model. SQL schemas, DynamoDB keys, indexes, JSON columns, and provider-specific query expressions belong in infrastructure mappers/adapters.

## Aggregate boundaries

An aggregate is a consistency boundary, not a container for every related database row.

Use the aggregate root to protect invariants and coordinate child entities. Do not expose child entity changes directly from application code when the aggregate must decide whether the change is allowed.

Do not load huge child collections into an aggregate by default. Keep large collections behind repositories with pagination, cursors, streams, or batch operations.

## Ports and adapters

When a module needs another module or backend, define a port in the application layer of the caller.

Example:

```txt
orders/application/ports/payment-gateway.port.ts
orders/infrastructure/clients/http-payment-gateway.client.ts
```

The use case depends on the port. Infrastructure implements the port.

## Domain events vs integration events

Use domain events inside a bounded context:

```txt
OrderCreatedDomainEvent
OrderPaidDomainEvent
```

Use integration events between modules/backends:

```txt
PaymentApprovedIntegrationEvent
OrderPaidIntegrationEvent
```

Domain events are internal. Integration events are contracts.

## Names that should raise suspicion

Avoid files like:

```txt
OrderService.ts
PaymentService.ts
UserService.ts
CommonService.ts
Helper.ts
Utils.ts
```

They often become god objects. Prefer use cases and explicit ports.
