# Backend Boundaries and Contracts

## Main rule

A backend must not import the internal code of another backend.

Incorrect:

```ts
import { approvePayment } from "../../../backend-payments/src/modules/payments/application/use-cases/approve-payment";
```

Correct:

```ts
import type { CreatePaymentRequest } from "@platform/contracts/payment";
```

Then implement communication through an adapter:

```txt
orders/application/ports/payment-gateway.port.ts
orders/infrastructure/clients/http-payment-gateway.client.ts
```

## Synchronous communication

Use HTTP when the caller needs an immediate answer.

Example:

```txt
backend-commerce/orders
  -> HTTP POST /payments
backend-payments/payments
  -> returns paymentId, status, checkoutUrl
```

Use for:

- Creating a payment attempt.
- Checking payment status.
- Requesting a refund when an immediate answer is needed.

## Asynchronous communication

Use integration events when the caller does not need an immediate answer.

Example:

```txt
backend-payments publishes PaymentApprovedIntegrationEvent
backend-commerce listens and marks order as paid
```

Use for:

- Payment approved.
- Payment rejected.
- Order paid.
- Inventory reserved.
- Notification requested.

## Contracts package

Keep external-facing DTOs and integration events here:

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

## Example: payment contract

```ts
export type CreatePaymentRequest = Readonly<{
  orderId: string;
  customerId: string;
  amountCents: number;
  currency: "PEN" | "USD";
}>;

export type CreatePaymentResponse = Readonly<{
  paymentId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  checkoutUrl?: string;
}>;
```

Commerce should not know the full internal payment state machine.

Commerce may see:

```ts
export type PublicPaymentStatus = "PENDING" | "APPROVED" | "REJECTED";
```

Payments may internally use:

```ts
export type InternalPaymentStatus =
  | "CREATED"
  | "AUTHORIZED"
  | "CAPTURED"
  | "SETTLED"
  | "VOIDED"
  | "REFUNDED"
  | "FAILED"
  | "EXPIRED";
```

Payments maps internal status to public status at the boundary.

## Anti-corruption layer

When integrating with another backend or external provider, translate external models into internal domain concepts.

Example:

```txt
Niubiz response -> provider adapter -> PaymentProviderPort result -> payment use case -> domain transition
```

Do not let provider status strings leak into the domain.
