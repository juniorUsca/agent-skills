# Packages, Persistence, and Migrations

## What belongs in `packages/`

`packages/` contains reusable libraries. These libraries must be generic or contractual. They must not own business behavior for a specific backend.

Recommended packages:

```txt
packages/
├── shared-kernel/
├── contracts/
├── database/      # optional; generic SQL helpers
├── persistence/   # optional; generic persistence helpers
├── logger/
├── env/
├── errors/
├── event-bus/
└── tsconfig/
```

## `packages/shared-kernel`

Use for generic DDD primitives only.

```txt
packages/shared-kernel/src/
├── brand.ts
├── result.ts
├── option.ts
├── domain-event.ts
├── entity-id.ts
└── index.ts
```

Allowed:

- `Result`
- `Option`
- `Brand`
- generic entity IDs
- generic domain event types
- generic date helpers

Forbidden:

- `Order`
- `Payment`
- `Customer`
- `Product`
- `OrderRepository`
- `PaymentProvider`

## `packages/contracts`

Use for DTOs and integration events exchanged between apps.

```txt
packages/contracts/src/
├── payment/
│   ├── create-payment.contract.ts
│   ├── payment-status.contract.ts
│   └── payment-approved.event.ts
├── order/
│   ├── order-paid.event.ts
│   └── order-cancelled.event.ts
└── index.ts
```

Contracts must be stable and explicit.

## `packages/database` or `packages/persistence`

Use only for generic helpers:

- Postgres client factory.
- SQL Server connection factory.
- Transaction helpers.
- Generic migration runner.
- Health checks.
- Generic retry helpers.

Do not put app-specific SQL migrations, DynamoDB table definitions, indexes, or business queries here unless there is a single backend or a deliberate shared database ownership model.

Recommended SQL-oriented package:

```txt
packages/database/src/
├── postgres/
│   ├── create-postgres-client.ts
│   ├── transaction.ts
│   └── health-check.ts
├── sqlserver/
│   ├── create-sqlserver-config.ts
│   ├── transaction.ts
│   └── health-check.ts
├── migrations/
│   ├── run-migrations.ts
│   └── get-migration-files.ts
└── index.ts
```

Recommended NoSQL-oriented package:

```txt
packages/persistence/src/
├── dynamodb/
│   ├── create-dynamodb-client.ts
│   └── retry-policy.ts
└── index.ts
```

## Where migrations or schema definitions go

Default rule:

```txt
The backend that owns the data owns migrations, schema changes, indexes, table definitions, and persistence IaC.
```

Recommended for SQL databases:

```txt
apps/backend-commerce/migrations/
apps/backend-payments/migrations/
```

Example:

```txt
apps/backend-commerce/migrations/
├── 001_create_commerce_schema.sql
├── 002_create_customers.sql
├── 003_create_products.sql
├── 004_create_orders.sql
├── 005_create_order_items.sql
└── 006_create_inventory.sql

apps/backend-payments/migrations/
├── 001_create_payments_schema.sql
├── 002_create_payments.sql
├── 003_create_payment_attempts.sql
├── 004_create_refunds.sql
├── 005_create_tokens.sql
└── 006_create_webhook_events.sql
```

Recommended for DynamoDB or other NoSQL stores:

```txt
apps/backend-commerce/infra/dynamodb/
├── orders.table.ts
├── order-items.table.ts
└── indexes.ts

apps/backend-payments/infra/dynamodb/
├── payments.table.ts
└── payment-attempts.table.ts
```

## If each backend has its own database

Use separate URLs:

```txt
COMMERCE_DATABASE_URL=postgres://...
PAYMENTS_DATABASE_URL=postgres://...
COMMERCE_SQLSERVER_URL="Server=...;Database=commerce;User Id=...;Password=...;Encrypt=true"
PAYMENTS_SQLSERVER_URL="Server=...;Database=payments;User Id=...;Password=...;Encrypt=true"
```

Each backend runs only its own migrations or deploys only its own table definitions.

## If both backends share one database server

Prefer separate schemas/namespaces:

```txt
commerce.customers
commerce.orders
payments.payments
payments.refunds
```

Rule:

```txt
backend-commerce only writes commerce.*
backend-payments only writes payments.*
```

Do not let one backend modify another backend's tables.

For DynamoDB, use ownership by table or partition namespace and do not let one backend write another backend's owned items.

## When migrations may be central

Use central migrations only if:

- The project is a modular monolith, not separate backends.
- There is one app owning the database.
- There is a dedicated database ownership package and no backend independence is desired.

For multiple backends, central migrations or central table definitions usually hide coupling.

## Database-specific guidance

Default to Postgres when unspecified. Use `persistence-options.md` when the user specifies SQL Server, DynamoDB, MongoDB, Redis, SQLite, or another store.
