# Anti-Patterns and Spaghetti-Code Traps

## 1. Shared business entities in `packages/`

Incorrect:

```txt
packages/orders/src/Order.ts
packages/payments/src/Payment.ts
packages/customers/src/Customer.ts
```

Why it is bad:

- Backends become coupled to the same internal model.
- Changing one context breaks another.
- The shared package becomes a distributed monolith.

Correct:

```txt
apps/backend-commerce/src/modules/orders/domain/aggregates/order.aggregate.ts
apps/backend-payments/src/modules/payments/domain/aggregates/payment.aggregate.ts
packages/contracts/src/payment/create-payment.contract.ts
```

## 2. Backend importing another backend internals

Incorrect:

```ts
import { makeCreatePaymentUseCase } from "../../../backend-payments/src/modules/payments/application";
```

Correct:

```ts
import type { CreatePaymentRequest } from "@platform/contracts/payment";
```

Then call through an application port implemented by infrastructure.

## 3. God service

Incorrect:

```txt
orders/
  order.service.ts
```

With behavior like:

```ts
export const createOrder = async () => {
  // validates input
  // queries products
  // calculates price
  // reserves stock
  // calls payment provider
  // writes SQL
  // sends WhatsApp
  // publishes events
};
```

Why it is bad:

- No clear domain rules.
- No isolated use cases.
- Hard to test.
- Infra and business logic are mixed.

Correct:

```txt
orders/domain/aggregates/order.transitions.ts
orders/application/use-cases/create-order/create-order.use-case.ts
orders/application/ports/inventory.port.ts
orders/infrastructure/persistence/postgres/postgres-order.repository.ts
orders/infrastructure/persistence/sqlserver/sqlserver-order.repository.ts
orders/infrastructure/clients/http-inventory.client.ts
```

## 4. Domain importing infrastructure

Incorrect:

```ts
import { SQL } from "bun";
import { env } from "../../config/env";
```

inside:

```txt
orders/domain/
```

Correct:

- Domain defines repository port.
- Infrastructure implements repository using the selected database client.

## 5. Controllers with business logic

Incorrect:

```ts
export const payOrderController = async (request) => {
  const order = await sql`SELECT * FROM orders WHERE id = ${request.params.id}`;
  if (order.status !== "PENDING") throw new Error("Invalid status");
  await fetch("http://payments/pay", ...);
  await sql`UPDATE orders SET status = 'PAID'`;
};
```

Correct:

```txt
controller -> use case -> domain transition -> repository port -> infrastructure adapter
```

## 6. Migrations in the wrong owner

Suspicious:

```txt
packages/database/migrations/001_create_orders.sql
packages/database/migrations/002_create_payments.sql
```

This may be acceptable only for a modular monolith with one database owner. For multiple backends, prefer:

```txt
apps/backend-commerce/migrations/...
apps/backend-payments/migrations/...
```

## 7. One table modified by multiple backends

Incorrect:

```txt
backend-commerce writes payments.payments
backend-payments writes commerce.orders
```

Correct:

```txt
backend-payments publishes PaymentApprovedIntegrationEvent
backend-commerce handles event and updates commerce.orders
```

## 8. Provider concepts leaking into domain

Incorrect:

```ts
export type PaymentStatus = "NIUBIZ_AUTHORIZED" | "IZIPAY_OK";
```

Correct:

```ts
export type PaymentStatus = "CREATED" | "AUTHORIZED" | "CAPTURED" | "FAILED";
```

Provider adapters translate external statuses.

## 9. Generic helpers hiding business rules

Incorrect:

```txt
utils/validate.ts
helpers/calculate.ts
common/service.ts
```

Correct:

```txt
orders/domain/services/order-pricing.service.ts
payments/domain/services/payment-validation.service.ts
inventory/domain/services/stock-reservation-policy.service.ts
```

## 10. Too much in `shared/`

App-level `shared/` is okay for internal utilities of a backend, but it must not become a second `packages/` folder.

Suspicious:

```txt
apps/backend-commerce/src/shared/domain/order.ts
apps/backend-commerce/src/shared/services/payment.ts
```

Correct:

```txt
apps/backend-commerce/src/modules/orders/...
apps/backend-commerce/src/shared/infrastructure/database.ts
```

## 11. Expression-heavy functional code

Incorrect:

```ts
const nextOrder = payment.value.status === "APPROVED"
  ? markOrderAsPaid(pending.value)
  : ok(pending.value);
```

Why it is bad:

- The workflow is harder to scan.
- Error handling is hidden inside a conditional expression.
- Developers may think functional DDD means avoiding normal control flow.

Correct:

```ts
let nextOrder = pending.value;

if (payment.value.status === "APPROVED") {
  const paid = markOrderAsPaid(nextOrder);
  if (!paid.ok) return paid;

  nextOrder = paid.value;
}
```

## 12. Setter functions for every field

Incorrect:

```ts
export const changeCustomerEmail = (
  customer: Customer,
  email: Email,
): Customer => ({
  ...customer,
  email,
});
```

Why it is bad:

- It recreates OOP setters with functions.
- It adds ceremony without protecting a business rule.
- It makes functional DDD feel heavier than necessary.

Correct:

```ts
const updatedCustomer: Customer = {
  ...customer,
  email,
};
```

Use named transitions when there is business meaning:

```ts
verifyCustomerEmail(customer, email);
rejectPayment(payment, reason);
approvePayment(payment, providerTransactionId);
```

## 13. Aggregates that always load huge collections

Incorrect:

```ts
export type FileMetadata = Readonly<{
  id: FileId;
  filename: string;
  rows: readonly FileRow[];
}>;
```

Why it is bad:

- Loading thousands of rows for metadata operations wastes memory.
- Immutable updates over large arrays can become expensive.
- The aggregate becomes a data dump instead of a consistency boundary.

Correct:

```ts
export type FileMetadata = Readonly<{
  id: FileId;
  filename: string;
  status: FileStatus;
  rowCount: number;
  validRowCount: number;
  invalidRowCount: number;
}>;
```

Keep large rows behind repositories with pagination, cursors, streams, or batch operations.
