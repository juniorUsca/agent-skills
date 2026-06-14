# Persistence Options

Persistence is an infrastructure concern. Domain and application code must stay database-agnostic.

## Default recommendation

Use Postgres by default when the user does not specify a database.

Postgres is a strong default because it can cover:

- Relational transactional data.
- JSON/JSONB querying for document-like data.
- Full-text search and indexed filters.
- Pub/sub style workflows with notifications or outbox tables.
- Many workloads that might otherwise start with Redis or MongoDB.

But Postgres is not mandatory. If the user names SQL Server, DynamoDB, MongoDB, Redis, SQLite, or another store, adapt the infrastructure layer while preserving the same DDD boundaries.

## Core rule

The repository port belongs to domain or application. The database implementation belongs to infrastructure.

```txt
orders/
├── domain/
│   └── repositories/
│       └── order.repository.ts
├── application/
│   └── use-cases/
└── infrastructure/
    └── persistence/
        └── sqlserver/
            ├── sqlserver-order.repository.ts
            └── order-row.mapper.ts
```

The use case depends on:

```ts
export type OrderRepository = Readonly<{
  findById: (id: OrderId) => Promise<Order | null>;
  save: (order: Order) => Promise<void>;
}>;
```

It must not depend on:

```ts
import sql from "mssql";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
```

## Folder names by database

Use the concrete adapter name under infrastructure:

```txt
infrastructure/persistence/postgres/
infrastructure/persistence/sqlserver/
infrastructure/persistence/dynamodb/
infrastructure/persistence/mongodb/
```

If a module supports more than one store, keep one adapter per store:

```txt
orders/infrastructure/persistence/
├── postgres/
│   └── postgres-order.repository.ts
└── sqlserver/
    └── sqlserver-order.repository.ts
```

## Shared packages

Use `packages/database` or `packages/persistence` only for generic helpers:

```txt
packages/database/
├── src/
│   ├── postgres/
│   ├── sqlserver/
│   ├── migrations/
│   └── index.ts
```

Allowed:

- Connection factories.
- Transaction helpers.
- Generic migration runners.
- Health checks.
- Generic retry helpers.

Forbidden:

- `OrderRepository`
- `PaymentRepository`
- Business queries.
- App-specific migrations.
- DynamoDB table definitions owned by a backend.

## SQL Server example

Recommended structure:

```txt
apps/backend-commerce/
├── migrations/
│   ├── 001_create_commerce_schema.sql
│   ├── 002_create_orders.sql
│   └── 003_create_order_items.sql
└── src/modules/orders/
    ├── domain/
    │   └── repositories/
    │       └── order.repository.ts
    └── infrastructure/
        └── persistence/
            └── sqlserver/
                ├── sqlserver-order.repository.ts
                └── order-row.mapper.ts
```

Repository adapter shape:

```ts
import type { Order, OrderId } from "../../../domain/aggregates/order.aggregate";
import type { OrderRepository } from "../../../domain/repositories/order.repository";
import { toOrder, toOrderRow } from "./order-row.mapper";

export type OrderRow = Readonly<{
  id: string;
  customerId: string;
  status: string;
}>;

export type SqlServerRequest = Readonly<{
  input: (name: string, value: unknown) => SqlServerRequest;
  query: <T>(sql: string) => Promise<{ recordset: T[] }>;
}>;

export type SqlServerPool = Readonly<{
  request: () => SqlServerRequest;
}>;

export const makeSqlServerOrderRepository = (deps: {
  pool: SqlServerPool;
}): OrderRepository => ({
  findById: async (id: OrderId) => {
    const result = await deps.pool
      .request()
      .input("id", id)
      .query<OrderRow>("SELECT * FROM commerce.orders WHERE id = @id");

    const row = result.recordset[0];
    return row ? toOrder(row) : null;
  },

  save: async (order: Order) => {
    const row = toOrderRow(order);

    await deps.pool
      .request()
      .input("id", row.id)
      .input("customerId", row.customerId)
      .input("status", row.status)
      .query(`
        MERGE commerce.orders AS target
        USING (SELECT @id AS id) AS source
        ON target.id = source.id
        WHEN MATCHED THEN
          UPDATE SET customer_id = @customerId, status = @status
        WHEN NOT MATCHED THEN
          INSERT (id, customer_id, status)
          VALUES (@id, @customerId, @status);
      `);
  },
});
```

The actual `mssql` dependency and pool creation belong in infrastructure/bootstrap or `packages/database/src/sqlserver`.

## SQL Server prompt examples

Use prompts like:

```txt
Usa la skill bun-pnpm-ddd-architecture para crear un monorepo pnpm con backend-commerce y backend-payments usando Microsoft SQL Server como base de datos. Mantén DDD funcional, repository ports en domain/application y adapters en infrastructure/persistence/sqlserver.
```

```txt
Usa la skill bun-pnpm-ddd-architecture para revisar mi proyecto con SQL Server. Verifica que ningún use case importe mssql directamente, que las migraciones estén en el backend dueño de los datos y que los repositorios SQL Server estén en infrastructure.
```

```txt
Usa la skill bun-pnpm-ddd-architecture para convertir este módulo orders a DDD funcional con SQL Server. Quiero aggregates con factory/transitions, repository port y adapter sqlserver separado.
```

## DynamoDB and NoSQL

For DynamoDB or document stores, keep the same boundaries:

```txt
orders/
├── domain/
│   └── repositories/order.repository.ts
└── infrastructure/
    └── persistence/dynamodb/
        ├── dynamodb-order.repository.ts
        └── order-item.mapper.ts
```

Use infrastructure-owned table definitions or IaC instead of SQL migrations:

```txt
apps/backend-commerce/infra/dynamodb/orders.table.ts
apps/backend-commerce/infra/dynamodb/order-items.table.ts
```

Rules:

- Design access patterns in infrastructure.
- Keep aggregate invariants in domain.
- Keep conditional writes and transactions inside repository adapters.
- Do not expose partition keys, sort keys, GSIs, or provider-specific expressions to use cases.

## Ownership rule

The backend that owns the data owns its schema changes, migrations, table definitions, indexes, and IaC.

```txt
backend-commerce owns commerce orders tables/indexes.
backend-payments owns payment tables/indexes.
```

Do not centralize app-specific persistence definitions unless the project is a deliberate modular monolith with one database owner.
