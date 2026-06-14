# Code Examples

All examples use functional TypeScript by default.

## Shared kernel: `Result`

`packages/shared-kernel/src/result.ts`:

```ts
export type Result<T, E> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; error: E }>;

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

export const err = <E>(error: E): Result<never, E> => ({
  ok: false,
  error,
});

export const map = <T, U, E>(
  result: Result<T, E>,
  fn: (value: T) => U,
): Result<U, E> => (result.ok ? ok(fn(result.value)) : result);
```

## Shared kernel: brand

`packages/shared-kernel/src/brand.ts`:

```ts
export type Brand<T, Name extends string> = T & { readonly __brand: Name };
```

## Domain error

`packages/shared-kernel/src/domain-error.ts`:

```ts
export type DomainError = Readonly<{
  code: string;
  message: string;
  details?: Record<string, unknown>;
}>;
```

## Money value object

`apps/backend-commerce/src/modules/orders/domain/value-objects/money.vo.ts`:

```ts
import type { Brand } from "@platform/shared-kernel/brand";
import type { DomainError } from "@platform/shared-kernel/domain-error";
import { err, ok, type Result } from "@platform/shared-kernel/result";

export type Currency = "PEN" | "USD";
export type AmountCents = Brand<number, "AmountCents">;

export type Money = Readonly<{
  amountCents: AmountCents;
  currency: Currency;
}>;

export const createMoney = (input: {
  amountCents: number;
  currency: Currency;
}): Result<Money, DomainError> => {
  if (!Number.isInteger(input.amountCents)) {
    return err({ code: "INVALID_AMOUNT", message: "Amount must be integer cents" });
  }

  if (input.amountCents < 0) {
    return err({ code: "NEGATIVE_AMOUNT", message: "Amount cannot be negative" });
  }

  return ok({
    amountCents: input.amountCents as AmountCents,
    currency: input.currency,
  });
};

export const addMoney = (left: Money, right: Money): Result<Money, DomainError> => {
  if (left.currency !== right.currency) {
    return err({ code: "CURRENCY_MISMATCH", message: "Cannot add different currencies" });
  }

  return createMoney({
    amountCents: left.amountCents + right.amountCents,
    currency: left.currency,
  });
};
```

## Order aggregate

`apps/backend-commerce/src/modules/orders/domain/aggregates/order.aggregate.ts`:

```ts
import type { Brand } from "@platform/shared-kernel/brand";
import type { Money } from "../value-objects/money.vo";

export type OrderId = Brand<string, "OrderId">;
export type CustomerId = Brand<string, "CustomerId">;
export type ProductId = Brand<string, "ProductId">;

export type OrderStatus = "DRAFT" | "PENDING_PAYMENT" | "PAID" | "CANCELLED";

export type OrderItem = Readonly<{
  productId: ProductId;
  quantity: number;
  unitPrice: Money;
  subtotal: Money;
}>;

export type OrderDomainEvent =
  | Readonly<{ type: "ORDER_CREATED"; orderId: OrderId; occurredAt: Date }>
  | Readonly<{ type: "ORDER_PAID"; orderId: OrderId; occurredAt: Date }>
  | Readonly<{ type: "ORDER_CANCELLED"; orderId: OrderId; occurredAt: Date }>;

export type Order = Readonly<{
  id: OrderId;
  customerId: CustomerId;
  items: readonly OrderItem[];
  status: OrderStatus;
  domainEvents: readonly OrderDomainEvent[];
}>;
```

`apps/backend-commerce/src/modules/orders/domain/aggregates/order.factory.ts`:

```ts
import type { DomainError } from "@platform/shared-kernel/domain-error";
import { err, ok, type Result } from "@platform/shared-kernel/result";
import type { CustomerId, Order, OrderId, OrderItem } from "./order.aggregate";

export type CreateOrderInput = Readonly<{
  id: OrderId;
  customerId: CustomerId;
  items: readonly OrderItem[];
}>;

export const createOrder = (
  input: CreateOrderInput,
): Result<Order, DomainError> => {
  if (input.items.length === 0) {
    return err({
      code: "ORDER_REQUIRES_ITEMS",
      message: "Order must have at least one item",
    });
  }

  const order: Order = {
    id: input.id,
    customerId: input.customerId,
    items: input.items,
    status: "DRAFT",
    domainEvents: [
      { type: "ORDER_CREATED", orderId: input.id, occurredAt: new Date() },
    ],
  };

  return ok(order);
};

export const reconstituteOrder = (snapshot: Order): Order => ({
  ...snapshot,
  domainEvents: [],
});
```

`apps/backend-commerce/src/modules/orders/domain/aggregates/order.transitions.ts`:

```ts
import type { DomainError } from "@platform/shared-kernel/domain-error";
import { err, ok, type Result } from "@platform/shared-kernel/result";
import type { Order, OrderItem } from "./order.aggregate";

export const addItemToOrder = (
  order: Order,
  item: OrderItem,
): Result<Order, DomainError> => {
  if (order.status !== "DRAFT") {
    return err({
      code: "ORDER_NOT_EDITABLE",
      message: "Only draft orders can be edited",
    });
  }

  return ok({ ...order, items: [...order.items, item] });
};

export const markOrderAsPendingPayment = (
  order: Order,
): Result<Order, DomainError> => {
  if (order.status !== "DRAFT") {
    return err({
      code: "ORDER_CANNOT_START_PAYMENT",
      message: "Only draft orders can start payment",
    });
  }

  return ok({ ...order, status: "PENDING_PAYMENT" });
};

export const markOrderAsPaid = (order: Order): Result<Order, DomainError> => {
  if (order.status !== "PENDING_PAYMENT") {
    return err({
      code: "ORDER_CANNOT_BE_PAID",
      message: "Only pending payment orders can be paid",
    });
  }

  const paidOrder: Order = {
    ...order,
    status: "PAID",
    domainEvents: [
      ...order.domainEvents,
      { type: "ORDER_PAID", orderId: order.id, occurredAt: new Date() },
    ],
  };

  return ok(paidOrder);
};
```

## Repository port

`apps/backend-commerce/src/modules/orders/domain/repositories/order.repository.ts`:

```ts
import type { Order, OrderId } from "../aggregates/order.aggregate";

export type OrderRepository = Readonly<{
  findById: (id: OrderId) => Promise<Order | null>;
  save: (order: Order) => Promise<void>;
}>;
```

## Application port to payments

`apps/backend-commerce/src/modules/orders/application/ports/payment-gateway.port.ts`:

```ts
import type { Result } from "@platform/shared-kernel/result";

export type PaymentGatewayError = Readonly<{
  code: "PAYMENT_GATEWAY_ERROR" | "PAYMENT_REJECTED";
  message: string;
}>;

export type PaymentGatewayPort = Readonly<{
  createPayment: (input: {
    orderId: string;
    customerId: string;
    amountCents: number;
    currency: "PEN" | "USD";
  }) => Promise<
    Result<
      Readonly<{
        paymentId: string;
        status: "PENDING" | "APPROVED" | "REJECTED";
        checkoutUrl?: string;
      }>,
      PaymentGatewayError
    >
  >;
}>;
```

## Use case as function factory

`apps/backend-commerce/src/modules/orders/application/use-cases/pay-order/pay-order.use-case.ts`:

```ts
import { err, ok, type Result } from "@platform/shared-kernel/result";
import type { OrderRepository } from "../../../domain/repositories/order.repository";
import { markOrderAsPaid, markOrderAsPendingPayment } from "../../../domain/aggregates/order.transitions";
import type { PaymentGatewayPort } from "../../ports/payment-gateway.port";
import type { EventBusPort } from "../../ports/event-bus.port";

export type PayOrderCommand = Readonly<{
  orderId: string;
}>;

export type PayOrderResponse = Readonly<{
  orderId: string;
  status: string;
}>;

export type PayOrderError = Readonly<{
  code: string;
  message: string;
}>;

export type PayOrderDeps = Readonly<{
  orderRepository: OrderRepository;
  paymentGateway: PaymentGatewayPort;
  eventBus: EventBusPort;
}>;

export const makePayOrderUseCase =
  (deps: PayOrderDeps) =>
  async (command: PayOrderCommand): Promise<Result<PayOrderResponse, PayOrderError>> => {
    const order = await deps.orderRepository.findById(command.orderId as never);

    if (!order) {
      return err({ code: "ORDER_NOT_FOUND", message: "Order not found" });
    }

    const pending = markOrderAsPendingPayment(order);
    if (!pending.ok) return pending;

    const payment = await deps.paymentGateway.createPayment({
      orderId: pending.value.id,
      customerId: pending.value.customerId,
      amountCents: 1000,
      currency: "PEN",
    });

    if (!payment.ok) return payment;

    let nextOrder = pending.value;

    if (payment.value.status === "APPROVED") {
      const paid = markOrderAsPaid(nextOrder);
      if (!paid.ok) return paid;

      nextOrder = paid.value;
    }

    await deps.orderRepository.save(nextOrder);
    await deps.eventBus.publish(nextOrder.domainEvents);

    return ok({ orderId: nextOrder.id, status: nextOrder.status });
  };
```

## HTTP adapter

`apps/backend-commerce/src/modules/orders/infrastructure/clients/http-payment-gateway.client.ts`:

```ts
import { err, ok } from "@platform/shared-kernel/result";
import type { CreatePaymentRequest, CreatePaymentResponse } from "@platform/contracts/payment";
import type { PaymentGatewayPort } from "../../application/ports/payment-gateway.port";

export const makeHttpPaymentGatewayClient = (deps: {
  baseUrl: string;
  fetcher?: typeof fetch;
}): PaymentGatewayPort => {
  const fetcher = deps.fetcher ?? fetch;

  return {
    createPayment: async (input) => {
      const body: CreatePaymentRequest = input;

      const response = await fetcher(`${deps.baseUrl}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        return err({
          code: "PAYMENT_GATEWAY_ERROR",
          message: `Payment backend responded with ${response.status}`,
        });
      }

      const data = (await response.json()) as CreatePaymentResponse;
      return ok(data);
    },
  };
};
```

## Persistence examples

Postgres is the default example when no database is specified. For SQL Server, DynamoDB, or another store, keep the same repository ports and replace only the infrastructure adapter. See `persistence-options.md` for SQL Server and DynamoDB examples.

## Postgres Bun SQL client factory

`packages/database/src/postgres/create-postgres-client.ts`:

```ts
import { SQL } from "bun";

export type PostgresClient = SQL;

export const createPostgresClient = (databaseUrl: string): SQL =>
  new SQL({ url: databaseUrl });
```

## Generic migration runner

`packages/database/src/migrations/run-migrations.ts`:

```ts
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { SQL } from "bun";

export const runMigrations = async (
  db: SQL,
  migrationsPath: string,
): Promise<readonly string[]> => {
  await db`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename TEXT NOT NULL UNIQUE,
      executed_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `;

  const files = (await readdir(migrationsPath))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const executed: string[] = [];

  for (const file of files) {
    const alreadyExecuted = await db`
      SELECT filename
      FROM schema_migrations
      WHERE filename = ${file}
    `;

    if (alreadyExecuted.length > 0) continue;

    const migrationSql = await Bun.file(join(migrationsPath, file)).text();

    await db.begin(async (tx) => {
      await tx.unsafe(migrationSql);
      await tx`
        INSERT INTO schema_migrations (filename)
        VALUES (${file})
      `;
    });

    executed.push(file);
  }

  return executed;
};
```

## Backend migration script

`apps/backend-commerce/scripts/migrate.ts`:

```ts
import { join } from "node:path";
import { createPostgresClient, runMigrations } from "@platform/database";

const databaseUrl = process.env.COMMERCE_DATABASE_URL;

if (!databaseUrl) {
  throw new Error("COMMERCE_DATABASE_URL is required");
}

const db = createPostgresClient(databaseUrl);
const executed = await runMigrations(db, join(import.meta.dir, "../migrations"));

console.log(JSON.stringify({ backend: "commerce", executed }, null, 2));
```

## PostgreSQL migration example

`apps/backend-commerce/migrations/001_create_commerce_schema.sql`:

```sql
CREATE SCHEMA IF NOT EXISTS commerce;
```

`apps/backend-commerce/migrations/004_create_orders.sql`:

```sql
CREATE TABLE IF NOT EXISTS commerce.orders (
  id UUID PRIMARY KEY,
  customer_id UUID NOT NULL,
  status TEXT NOT NULL,
  total_amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

## Event bus port

`apps/backend-commerce/src/modules/orders/application/ports/event-bus.port.ts`:

```ts
import type { OrderDomainEvent } from "../../domain/aggregates/order.aggregate";

export type EventBusPort = Readonly<{
  publish: (events: readonly OrderDomainEvent[]) => Promise<void>;
}>;
```
