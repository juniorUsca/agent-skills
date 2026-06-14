# Aggregate Design

Use aggregates as consistency boundaries, not as containers for every related row.

## Recommended files

```txt
payments/domain/
├── aggregates/
│   ├── payment.aggregate.ts
│   ├── payment.factory.ts
│   └── payment.transitions.ts
├── events/
├── value-objects/
├── errors/
└── repositories/
```

### `payment.aggregate.ts`

Define the aggregate shape:

- Data owned by `Payment`.
- Valid states.
- Domain events it can produce.

Do not put persistence, HTTP, provider SDKs, or mutation functions here.

```ts
import type { Brand } from "@platform/shared-kernel/brand";
import type { Money } from "../value-objects/money.vo";

export type PaymentId = Brand<string, "PaymentId">;
export type OrderId = Brand<string, "OrderId">;
export type ProviderTransactionId = Brand<string, "ProviderTransactionId">;

export type PaymentStatus =
  | "CREATED"
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export type PaymentDomainEvent =
  | Readonly<{ type: "PAYMENT_CREATED"; paymentId: PaymentId; orderId: OrderId; occurredAt: Date }>
  | Readonly<{ type: "PAYMENT_APPROVED"; paymentId: PaymentId; orderId: OrderId; occurredAt: Date }>
  | Readonly<{ type: "PAYMENT_REJECTED"; paymentId: PaymentId; orderId: OrderId; occurredAt: Date }>
  | Readonly<{ type: "PAYMENT_CANCELLED"; paymentId: PaymentId; orderId: OrderId; occurredAt: Date }>;

export type PaymentError = Readonly<{
  code: string;
  message: string;
}>;

export type Payment = Readonly<{
  id: PaymentId;
  orderId: OrderId;
  amount: Money;
  status: PaymentStatus;
  providerTransactionId?: ProviderTransactionId;
  rejectionReason?: string;
  domainEvents: readonly PaymentDomainEvent[];
}>;
```

### `payment.factory.ts`

Create new aggregates and reconstitute persisted aggregates.

- `createPayment` validates creation rules and emits creation events.
- `reconstitutePayment` rebuilds from storage and clears domain events.
- Keep persistence row mapping in infrastructure, not in the factory.

```ts
import { err, ok, type Result } from "@platform/shared-kernel/result";
import type { Payment, PaymentError } from "./payment.aggregate";
import { paymentCreatedEvent } from "../events/payment-created.domain-event";

export type CreatePaymentInput = Readonly<{
  id: Payment["id"];
  orderId: Payment["orderId"];
  amount: Payment["amount"];
}>;

export const createPayment = (
  input: CreatePaymentInput,
): Result<Payment, PaymentError> => {
  if (input.amount.amountCents <= 0) {
    return err({
      code: "INVALID_PAYMENT_AMOUNT",
      message: "Payment amount must be greater than zero",
    });
  }

  const payment: Payment = {
    id: input.id,
    orderId: input.orderId,
    amount: input.amount,
    status: "CREATED",
    domainEvents: [
      paymentCreatedEvent({
        paymentId: input.id,
        orderId: input.orderId,
      }),
    ],
  };

  return ok(payment);
};

export const reconstitutePayment = (snapshot: Payment): Payment => ({
  ...snapshot,
  domainEvents: [],
});
```

### `payment.transitions.ts`

Change aggregate state with explicit business rules.

- Use simple `if` checks and early returns.
- Return a new aggregate instead of mutating the received one.
- Only create a transition function when it represents a business action, not a trivial field setter.

```ts
import { err, ok, type Result } from "@platform/shared-kernel/result";
import type {
  Payment,
  PaymentError,
  ProviderTransactionId,
} from "./payment.aggregate";
import { paymentApprovedEvent } from "../events/payment-approved.domain-event";

export const startPayment = (
  payment: Payment,
): Result<Payment, PaymentError> => {
  if (payment.status !== "CREATED") {
    return err({
      code: "PAYMENT_CANNOT_START",
      message: "Only created payments can be started",
    });
  }

  return ok({
    ...payment,
    status: "PENDING",
  });
};

export const approvePayment = (
  payment: Payment,
  providerTransactionId: ProviderTransactionId,
): Result<Payment, PaymentError> => {
  if (payment.status !== "PENDING") {
    return err({
      code: "PAYMENT_CANNOT_BE_APPROVED",
      message: "Only pending payments can be approved",
    });
  }

  const approvedPayment: Payment = {
    ...payment,
    status: "APPROVED",
    providerTransactionId,
    domainEvents: [
      ...payment.domainEvents,
      paymentApprovedEvent({
        paymentId: payment.id,
        orderId: payment.orderId,
      }),
    ],
  };

  return ok(approvedPayment);
};
```

## `Readonly` and updates

Use `Readonly` for domain records so callers cannot silently mutate business state.

This is rejected:

```ts
payment.status = "APPROVED";
```

This is preferred:

```ts
const approvedPayment: Payment = {
  ...payment,
  status: "APPROVED",
};
```

Do not create setter-like functions for every property.

Avoid:

```ts
changePaymentRejectionReason(payment, reason);
```

Prefer direct copy updates for simple data changes inside an aggregate transition:

```ts
const rejectedPayment: Payment = {
  ...payment,
  status: "REJECTED",
  rejectionReason: reason,
};
```

Use named transition functions when there is business meaning:

```ts
rejectPayment(payment, reason);
approvePayment(payment, providerTransactionId);
cancelPayment(payment);
```

## Child entities

Child entities should be changed through the aggregate root.

Avoid calling child mutations from application code:

```ts
changePaymentAttemptStatus(attempt, "FAILED");
```

Prefer an aggregate transition:

```ts
recordFailedPaymentAttempt(payment, attemptId, providerError);
```

The aggregate decides whether the child change is allowed.

## Large collections

Do not load huge child collections into an aggregate by default.

Avoid:

```ts
export type FileMetadata = Readonly<{
  id: FileId;
  filename: string;
  rows: readonly FileRow[];
}>;
```

Prefer:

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

Keep large rows behind repositories:

```ts
for await (const row of deps.fileRowRepository.streamByFileId(fileId)) {
  const validation = validateFileRow(row, rules);
  await deps.fileRowRepository.saveValidation(row.id, validation);
}
```

Use the database for filtering, counting, pagination, uniqueness, and bulk updates. Use pure domain functions for row-level rules.
