# Functional DDD Guidelines

Use functional programming as the default style, but keep the code obvious to a TypeScript backend developer.

## Core preference

Prefer:

- `type` records for domain models.
- `Readonly` on domain records to prevent accidental mutation.
- Factory functions for validated creation.
- Pure transition functions for meaningful domain changes.
- Immutable updates with object/array copies.
- Explicit `if` checks and early returns when they are easier to read.
- Dependencies passed into use case factories.
- `Result` for expected domain/application failures.
- Tagged unions for states and errors.

Avoid:

- Class-based entities by default.
- Class-based use cases by default.
- Mutable aggregate methods.
- Inheritance.
- Decorator-heavy domain models.
- Service classes that collect unrelated behavior.
- Setter-like functions for every field.
- Clever ternaries or pipelines that hide workflow intent.
- Always-loaded aggregates with huge child collections.

## Readability rule

Functional DDD does not require every operation to be written as one expression.

Prefer this when the workflow branches:

```ts
let nextOrder = pending.value;

if (payment.value.status === "APPROVED") {
  const paid = markOrderAsPaid(nextOrder);
  if (!paid.ok) return paid;

  nextOrder = paid.value;
}
```

Avoid this when it makes the use case harder to scan:

```ts
const nextOrder =
  payment.value.status === "APPROVED"
    ? markOrderAsPaid(pending.value)
    : ok(pending.value);
```

Reassigning a local workflow variable is acceptable. Do not mutate the domain object itself.

## When classes are acceptable

Classes are acceptable only when there is a strong reason:

- A framework requires a class.
- Extending native `Error` is required for interoperability.
- A third-party SDK requires class instances.

Keep classes at the infrastructure edge, not in the domain by default.

## Value objects

Use branded types and factory functions.

```ts
export type Brand<T, Name extends string> = T & { readonly __brand: Name };

export type Email = Brand<string, "Email">;

export type DomainError = Readonly<{
  code: string;
  message: string;
}>;

export type Result<T, E> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; error: E }>;

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export const createEmail = (value: string): Result<Email, DomainError> => {
  const normalized = value.trim().toLowerCase();

  if (!normalized.includes("@")) {
    return err({ code: "INVALID_EMAIL", message: "Email is invalid" });
  }

  return ok(normalized as Email);
};
```

## Entities

Use records with identity. Keep them `Readonly` by default in the domain.

```ts
export type CustomerId = Brand<string, "CustomerId">;

export type Customer = Readonly<{
  id: CustomerId;
  name: string;
  email: Email;
  verifiedAt?: Date;
}>;
```

`Readonly` prevents this:

```ts
customer.email = newEmail;
```

Create the next version instead:

```ts
const updatedCustomer: Customer = {
  ...customer,
  email: newEmail,
};
```

Do not create a function only because a field changed.

Avoid:

```ts
export const changeCustomerEmail = (
  customer: Customer,
  email: Email,
): Customer => ({
  ...customer,
  email,
});
```

Use a named domain function when the change has business meaning, validation, events, or multiple state changes:

```ts
export const verifyCustomerEmail = (
  customer: Customer,
  email: Email,
): Customer => ({
  ...customer,
  email,
  verifiedAt: new Date(),
});
```

## Aggregates

Use immutable aggregate records and pure transition functions.

Recommended files:

```txt
orders/domain/aggregates/
├── order.aggregate.ts
├── order.factory.ts
└── order.transitions.ts
```

`order.aggregate.ts` defines data, states, and event types:

```ts
export type OrderStatus =
  | "DRAFT"
  | "PENDING_PAYMENT"
  | "PAID"
  | "CANCELLED";

export type Order = Readonly<{
  id: OrderId;
  customerId: CustomerId;
  items: readonly OrderItem[];
  status: OrderStatus;
  domainEvents: readonly OrderDomainEvent[];
}>;
```

`order.factory.ts` creates new aggregates and reconstitutes persisted ones:

```ts
export const reconstituteOrder = (snapshot: Order): Order => ({
  ...snapshot,
  domainEvents: [],
});
```

`order.transitions.ts` changes state through business rules:

```ts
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

Child entities should be changed through aggregate transitions, not directly from application code.

Prefer:

```ts
changeOrderItemQuantity(order, itemId, quantity);
```

Avoid:

```ts
changeOrderItemQuantity(item, quantity);
```

The aggregate root decides whether the child change is valid.

## Large collections

Do not model large child collections as always-loaded aggregate fields.

Avoid this when `rows` can contain thousands of records:

```ts
export type FileMetadata = Readonly<{
  id: FileId;
  filename: string;
  rows: readonly FileRow[];
}>;
```

Prefer metadata and counters in the aggregate:

```ts
export type FileMetadata = Readonly<{
  id: FileId;
  filename: string;
  status: "UPLOADED" | "PROCESSING" | "PROCESSED" | "FAILED";
  rowCount: number;
  validRowCount: number;
  invalidRowCount: number;
}>;
```

Process rows through repositories with pagination, cursors, or streams:

```ts
for await (const row of deps.fileRowRepository.streamByFileId(fileId)) {
  const validation = validateFileRow(row, rules);
  await deps.fileRowRepository.saveValidation(row.id, validation);
}
```

Use the database for filtering, counting, uniqueness, pagination, and bulk updates. Keep pure domain functions for row-level rules.

## Domain services

Use pure functions for domain services. Return `Result` when calculation can fail.

```ts
export const calculateOrderTotal = (
  items: readonly OrderItem[],
): Result<Money, DomainError> => {
  const zero = createMoney({ amountCents: 0, currency: "PEN" });
  if (!zero.ok) return zero;

  let total = zero.value;

  for (const item of items) {
    const nextTotal = addMoney(total, item.subtotal);
    if (!nextTotal.ok) return nextTotal;

    total = nextTotal.value;
  }

  return ok(total);
};
```

## Application use cases

Use factory functions instead of classes. Keep orchestration readable.

```ts
export type PayOrderDeps = Readonly<{
  orderRepository: OrderRepository;
  paymentGateway: PaymentGatewayPort;
  eventBus: EventBusPort;
}>;

export const makePayOrderUseCase =
  (deps: PayOrderDeps) =>
  async (command: PayOrderCommand): Promise<Result<PayOrderResponse, AppError>> => {
    const order = await deps.orderRepository.findById(command.orderId);

    if (!order) {
      return err({ code: "ORDER_NOT_FOUND", message: "Order not found" });
    }

    const pending = markOrderAsPendingPayment(order);
    if (!pending.ok) return pending;

    const payment = await deps.paymentGateway.createPayment({
      orderId: pending.value.id,
      amountCents: command.amountCents,
      currency: command.currency,
      customerId: pending.value.customerId,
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

    return ok({
      orderId: nextOrder.id,
      status: nextOrder.status,
    });
  };
```

## Ports

Use object/function types.

```ts
export type OrderRepository = Readonly<{
  findById: (id: OrderId) => Promise<Order | null>;
  save: (order: Order) => Promise<void>;
}>;
```

## Composition root

Wire dependencies in infrastructure or app bootstrap. Pick the repository adapter for the chosen database.

```ts
const orderRepository = makePostgresOrderRepository({ sql });
const paymentGateway = makeHttpPaymentGatewayClient({ baseUrl: env.PAYMENTS_URL });
const eventBus = makeInMemoryEventBus();

export const payOrder = makePayOrderUseCase({
  orderRepository,
  paymentGateway,
  eventBus,
});
```

With SQL Server, only the infrastructure adapter changes:

```ts
const orderRepository = makeSqlServerOrderRepository({ pool });
```
