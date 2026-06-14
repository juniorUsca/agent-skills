# Functional DDD Guidelines

## Core preference

Use functional programming as the default style.

Prefer:

- `type` and `Readonly` records.
- Factory functions for validation.
- Pure functions for domain transitions.
- Immutable updates.
- Explicit dependencies passed into use case factories.
- `Result` instead of throwing for expected domain failures.
- Tagged unions for states and errors.

Avoid:

- Class-based entities by default.
- Class-based use cases by default.
- Mutable aggregate methods.
- Inheritance.
- Decorator-heavy domain models.
- Service classes that collect unrelated behavior.

## When classes are acceptable

Classes are acceptable only when there is a strong reason:

- A framework requires a class.
- Extending native `Error` is required for interoperability.
- A third-party SDK requires class instances.

Even then, keep classes at the infrastructure edge, not in the domain by default.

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

Use records with identity.

```ts
export type CustomerId = Brand<string, "CustomerId">;

export type Customer = Readonly<{
  id: CustomerId;
  name: string;
  email: Email;
}>;

export const changeCustomerEmail = (
  customer: Customer,
  email: Email,
): Customer => ({
  ...customer,
  email,
});
```

## Aggregates

Use immutable aggregate records and pure transition functions.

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

export const markOrderAsPaid = (order: Order): Result<Order, DomainError> => {
  if (order.status !== "PENDING_PAYMENT") {
    return err({
      code: "ORDER_CANNOT_BE_PAID",
      message: "Only pending payment orders can be paid",
    });
  }

  return ok({
    ...order,
    status: "PAID",
    domainEvents: [
      ...order.domainEvents,
      { type: "ORDER_PAID", orderId: order.id, occurredAt: new Date() },
    ],
  });
};
```

## Domain services

Use pure functions for domain services.

```ts
export const calculateOrderTotal = (items: readonly OrderItem[]): Money =>
  items.reduce(
    (total, item) => addMoney(total, item.subtotal),
    createUnsafeMoney({ amountCents: 0, currency: "PEN" }),
  );
```

## Application use cases

Use factory functions instead of classes.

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

    const payment = await deps.paymentGateway.createPayment({
      orderId: order.id,
      amountCents: command.amountCents,
      currency: command.currency,
      customerId: order.customerId,
    });

    if (!payment.ok) return payment;

    const updatedOrder =
      payment.value.status === "APPROVED"
        ? markOrderAsPaid(order)
        : markOrderAsPendingPayment(order);

    if (!updatedOrder.ok) return updatedOrder;

    await deps.orderRepository.save(updatedOrder.value);
    await deps.eventBus.publish(updatedOrder.value.domainEvents);

    return ok({
      orderId: updatedOrder.value.id,
      status: updatedOrder.value.status,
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

Wire dependencies in infrastructure or app bootstrap.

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
