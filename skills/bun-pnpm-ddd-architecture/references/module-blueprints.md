# Module Blueprints

This skill does not use simplified module structures. Business modules must keep full boundaries even at project start.

Persistence examples use Postgres by default. Replace `postgres/` with `sqlserver/`, `dynamodb/`, or another adapter folder when the user specifies a different database.

## Commerce backend

```txt
apps/backend-commerce/
├── src/
│   ├── modules/
│   │   ├── customers/
│   │   ├── catalog/
│   │   ├── orders/
│   │   ├── inventory/
│   │   └── notifications/
│   ├── shared/
│   │   ├── application/
│   │   ├── infrastructure/
│   │   └── config/
│   └── main.ts
├── migrations/ # SQL databases only
├── scripts/
└── package.json
```

## Payments backend

```txt
apps/backend-payments/
├── src/
│   ├── modules/
│   │   ├── payments/
│   │   ├── refunds/
│   │   ├── tokens/
│   │   ├── providers/
│   │   └── webhooks/
│   ├── shared/
│   │   ├── application/
│   │   ├── infrastructure/
│   │   └── config/
│   └── main.ts
├── migrations/ # SQL databases only
├── scripts/
└── package.json
```

## Full `orders` module

```txt
orders/
├── domain/
│   ├── entities/
│   │   └── order-item.entity.ts
│   ├── value-objects/
│   │   ├── order-id.vo.ts
│   │   ├── customer-id.vo.ts
│   │   ├── product-id.vo.ts
│   │   ├── money.vo.ts
│   │   ├── quantity.vo.ts
│   │   └── order-status.vo.ts
│   ├── aggregates/
│   │   ├── order.aggregate.ts
│   │   ├── order.factory.ts
│   │   └── order.transitions.ts
│   ├── events/
│   │   ├── order-created.domain-event.ts
│   │   ├── order-paid.domain-event.ts
│   │   └── order-cancelled.domain-event.ts
│   ├── repositories/
│   │   └── order.repository.ts
│   ├── services/
│   │   └── order-pricing.service.ts
│   ├── errors/
│   │   └── order.errors.ts
│   └── index.ts
│
├── application/
│   ├── use-cases/
│   │   ├── create-order/
│   │   │   ├── create-order.command.ts
│   │   │   ├── create-order.response.ts
│   │   │   └── create-order.use-case.ts
│   │   ├── pay-order/
│   │   │   ├── pay-order.command.ts
│   │   │   ├── pay-order.response.ts
│   │   │   └── pay-order.use-case.ts
│   │   └── cancel-order/
│   │       ├── cancel-order.command.ts
│   │       ├── cancel-order.response.ts
│   │       └── cancel-order.use-case.ts
│   ├── ports/
│   │   ├── payment-gateway.port.ts
│   │   ├── inventory.port.ts
│   │   ├── notification.port.ts
│   │   ├── transaction-manager.port.ts
│   │   └── event-bus.port.ts
│   ├── services/
│   │   └── order-application.facade.ts
│   ├── mappers/
│   │   └── order-dto.mapper.ts
│   └── index.ts
│
├── infrastructure/
│   ├── persistence/
│   │   └── postgres/ # default; use sqlserver/ or dynamodb/ when requested
│   │       ├── postgres-order.repository.ts
│   │       └── order-row.mapper.ts
│   ├── http/
│   │   ├── order.controller.ts
│   │   ├── order.routes.ts
│   │   └── order.presenter.ts
│   ├── clients/
│   │   ├── http-payment-gateway.client.ts
│   │   └── http-inventory.client.ts
│   ├── events/
│   │   ├── order-event.publisher.ts
│   │   └── payment-approved.handler.ts
│   └── index.ts
│
└── index.ts
```

## Full `payments` module

```txt
payments/
├── domain/
│   ├── entities/
│   │   └── payment-attempt.entity.ts
│   ├── value-objects/
│   │   ├── payment-id.vo.ts
│   │   ├── order-id.vo.ts
│   │   ├── amount.vo.ts
│   │   ├── currency.vo.ts
│   │   ├── payment-status.vo.ts
│   │   └── provider-transaction-id.vo.ts
│   ├── aggregates/
│   │   ├── payment.aggregate.ts
│   │   ├── payment.factory.ts
│   │   └── payment.transitions.ts
│   ├── events/
│   │   ├── payment-created.domain-event.ts
│   │   ├── payment-approved.domain-event.ts
│   │   ├── payment-rejected.domain-event.ts
│   │   └── payment-cancelled.domain-event.ts
│   ├── repositories/
│   │   └── payment.repository.ts
│   ├── services/
│   │   └── payment-validation.service.ts
│   ├── errors/
│   │   └── payment.errors.ts
│   └── index.ts
│
├── application/
│   ├── use-cases/
│   │   ├── create-payment/
│   │   ├── confirm-payment/
│   │   ├── reject-payment/
│   │   ├── cancel-payment/
│   │   └── get-payment-status/
│   ├── ports/
│   │   ├── payment-provider.port.ts
│   │   ├── event-bus.port.ts
│   │   ├── order-status.port.ts
│   │   └── transaction-manager.port.ts
│   ├── services/
│   │   └── payment-application.facade.ts
│   ├── mappers/
│   │   └── payment-dto.mapper.ts
│   └── index.ts
│
├── infrastructure/
│   ├── persistence/
│   │   └── postgres/ # default; use sqlserver/ or dynamodb/ when requested
│   │       ├── postgres-payment.repository.ts
│   │       └── payment-row.mapper.ts
│   ├── providers/
│   │   ├── niubiz-payment.provider.ts
│   │   ├── izipay-payment.provider.ts
│   │   └── mock-payment.provider.ts
│   ├── http/
│   │   ├── payment.controller.ts
│   │   ├── payment.routes.ts
│   │   └── payment.presenter.ts
│   ├── events/
│   │   ├── payment-event.publisher.ts
│   │   └── payment-approved.publisher.ts
│   ├── clients/
│   │   └── http-order-status.client.ts
│   └── index.ts
│
└── index.ts
```

## Aggregate file responsibilities

Use this split for aggregates that own state transitions:

```txt
domain/aggregates/
├── payment.aggregate.ts
├── payment.factory.ts
└── payment.transitions.ts
```

- `*.aggregate.ts` defines the aggregate data, statuses, and domain event types.
- `*.factory.ts` creates new aggregates and reconstitutes snapshots from persistence.
- `*.transitions.ts` changes aggregate state through business rules.

See `aggregate-design.md` for full examples and rules for child entities, `Readonly`, and large collections.

## Additional common modules

### Inventory

```txt
inventory/
├── domain/
│   ├── aggregates/
│   │   ├── stock.aggregate.ts
│   │   ├── stock.factory.ts
│   │   └── stock.transitions.ts
│   ├── value-objects/stock-quantity.vo.ts
│   ├── events/stock-reserved.domain-event.ts
│   ├── repositories/stock.repository.ts
│   └── services/stock-reservation-policy.service.ts
├── application/
│   ├── use-cases/reserve-stock/
│   ├── use-cases/release-stock/
│   └── ports/event-bus.port.ts
├── infrastructure/
│   ├── persistence/postgres/ # default; replace per database
│   ├── http/
│   └── events/
└── index.ts
```

### Notifications

```txt
notifications/
├── domain/
│   ├── value-objects/channel.vo.ts
│   ├── value-objects/message-template.vo.ts
│   └── errors/notification.errors.ts
├── application/
│   ├── use-cases/send-order-paid-message/
│   └── ports/message-provider.port.ts
├── infrastructure/
│   ├── providers/whatsapp.provider.ts
│   ├── providers/email.provider.ts
│   ├── http/
│   └── events/
└── index.ts
```
