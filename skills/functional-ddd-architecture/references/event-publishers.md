# Publicadores por familia de eventos

Agrupa en `infrastructure/outbound/publishers/<family>/` los eventos de un mismo ámbito que comparten destino y garantías de entrega. En Pagos, `PaymentApproved` y `PaymentRejected` se envían al mismo canal. Si uno debe llegar a otro destino o requiere una política de entrega diferente, separa su publicador. Mantén el puerto de cada familia en `application/ports/publishers/`.

```txt
infrastructure/outbound/publishers/
└── payment-events/
    ├── payment-events.publisher.adapter.ts
    ├── payment-events.publisher.test.ts
    ├── payment-approved.mapper.ts
    └── payment-rejected.mapper.ts
```

Cada evento conserva su propio contrato. Extrae un mapeador cuando haga falta transformar el mensaje o delimitar los campos publicados. Si el transporte acepta directamente una representación pública ya validada y completa, omite la conversión redundante.

## Contrato y adaptador

Usa los [contratos de aprobación y rechazo](backend-boundaries-and-contracts.md#contrato-de-ejemplo) y el [puerto PaymentEventsPublisher](backend-boundaries-and-contracts.md#pasarela-y-publicador) del módulo de Pagos. Las rutas parten de `src/modules/payments/`. En el ejemplo, `@/contracts` apunta a `src/contracts/index.ts`. Conserva el mecanismo del proyecto.

Los mapeadores construyen el cuerpo público mediante una lista explícita de campos. Esto evita publicar datos adicionales de un objeto que TypeScript acepta por compatibilidad estructural. La aplicación ya decidió qué hecho comunicar y asignó su identidad y su instante.

`infrastructure/outbound/publishers/payment-events/payment-approved.mapper.ts`

```ts
import type { PaymentApproved } from "@/contracts";

export function toPaymentApprovedMessage(event: PaymentApproved): PaymentApproved {
  const { type, eventId, paymentId, orderId, occurredAt } = event;
  return { type, eventId, paymentId, orderId, occurredAt };
}
```

`infrastructure/outbound/publishers/payment-events/payment-rejected.mapper.ts`

```ts
import type { PaymentRejected } from "@/contracts";

export function toPaymentRejectedMessage(event: PaymentRejected): PaymentRejected {
  const { type, eventId, paymentId, orderId, occurredAt, reasonCode } = event;
  return { type, eventId, paymentId, orderId, occurredAt, reasonCode };
}
```

En la composición de Pagos, inyecta una función de envío configurada para el destino de la familia. En este ejemplo resuelve su promesa cuando el transporte acepta el mensaje según la garantía acordada. El procesamiento por los consumidores ocurre por separado.

`infrastructure/outbound/publishers/payment-events/payment-events.publisher.adapter.ts`

```ts
import type { PaymentApproved, PaymentRejected } from "@/contracts";
import type { PaymentEventsPublisher } from "../../../../application/ports/publishers/payment-events.publisher";
import { toPaymentApprovedMessage } from "./payment-approved.mapper";
import { toPaymentRejectedMessage } from "./payment-rejected.mapper";

type Send = (message: PaymentApproved | PaymentRejected) => Promise<void>;

type PublisherDependencies = Readonly<{ send: Send }>;

export function createPaymentEventsPublisher({ send }: PublisherDependencies): PaymentEventsPublisher {
  return {
    publishPaymentApproved: event => send(toPaymentApprovedMessage(event)),
    publishPaymentRejected: event => send(toPaymentRejectedMessage(event)),
  };
}
```

`infrastructure/outbound/publishers/payment-events/payment-events.publisher.test.ts`

```ts
import { deepEqual, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createPaymentEventsPublisher } from "./payment-events.publisher.adapter";

const approved = {
  type: "PAYMENT_APPROVED", eventId: "e1", paymentId: "p1", orderId: "o1",
  occurredAt: "2026-01-10T12:00:00.000Z",
} as const;

test("publishes both contracts without exposing internal fields", async () => {
  const sent: unknown[] = [];
  const publisher = createPaymentEventsPublisher({
    send: async body => { sent.push(body); },
  });
  const rejected = {
    type: "PAYMENT_REJECTED", eventId: "e2", paymentId: "p2", orderId: "o2",
    occurredAt: "2026-01-11T12:00:00.000Z", reasonCode: "DECLINED",
  } as const;

  const first = { ...approved, internalTrace: "private" };
  const second = { ...rejected, providerResponse: "private" };
  await publisher.publishPaymentApproved(first);
  await publisher.publishPaymentRejected(second);
  deepEqual(sent, [approved, rejected]);
});

test("propagates a transport failure to the caller", async () => {
  const publisher = createPaymentEventsPublisher({
    send: async () => { throw new Error("Offline"); },
  });
  await rejects(publisher.publishPaymentApproved(approved), /Offline/);
});
```

## Migrar el productor

Cuando el [consumidor compatible](event-consumers.md#evolución-de-contratos) esté desplegado, cambia la representación en el adaptador de salida. El puerto sigue recibiendo el mismo hecho de aplicación. Configura el transporte para aceptar `PaymentApprovedV2 | PaymentRejected` y usa `toPaymentApprovedV2` en la rama de aprobación. Publica una sola representación por destino salvo que exista un periodo de transición acordado.

`infrastructure/outbound/publishers/payment-events/payment-approved-v2.mapper.ts`

```ts
import type { PaymentApproved, PaymentApprovedV2 } from "@/contracts";

export function toPaymentApprovedV2(event: PaymentApproved): PaymentApprovedV2 {
  const { type, eventId, orderId, paymentId, occurredAt } = event;
  return { type, version: 2, eventId, orderId, paymentId, approvedAt: occurredAt };
}
```

Si la bandeja conserva el cuerpo de transporte ya serializado, respeta su versión al reintentar. Si conserva el hecho canónico, registra el contrato y el destino elegidos al prepararlo para envío. Prueba las dos direcciones de la migración con el consumidor real.

`infrastructure/outbound/publishers/payment-events/payment-approved-v2.test.ts`

```ts
import { deepEqual } from "node:assert/strict";
import { test } from "node:test";
import { toPaymentApprovedV2 } from "./payment-approved-v2.mapper";

test("v2 preserves identity and approval time without the old field or internal data", () => {
  const original = {
    type: "PAYMENT_APPROVED", eventId: "e1", paymentId: "p1", orderId: "o1",
    occurredAt: "2026-01-10T12:00:00.000Z", trace: "internal",
  } as const;
  deepEqual(toPaymentApprovedV2(original), {
    type: "PAYMENT_APPROVED", version: 2, eventId: "e1", paymentId: "p1", orderId: "o1",
    approvedAt: original.occurredAt,
  });
});
```

## Bandeja de salida transaccional

Cuando perder un evento tras guardar el cambio rompería el contrato, usa una bandeja de salida transaccional (Transactional Outbox) o una garantía equivalente del proyecto. Un hecho que solo se usa dentro del agregado no exige mensajería.

1. El comando decide el cambio con el dominio. Prepara el evento de integración con una identidad estable, el instante original y los datos públicos acordados.
2. El puerto de escritura exige que el estado y el mensaje pendiente se guarden en una sola operación atómica. Si falla, ambos quedan sin confirmar. Evita enviar a la red durante la transacción.
3. Un proceso de entrega obtiene un mensaje confirmado mediante una reserva temporal. Valida el registro al leerlo. Conserva su identidad y contenido en cada intento, incluso si el agregado cambia después.
4. El proceso espera a que el transporte acepte el mensaje. Solo entonces registra la entrega con la identidad de la reserva vigente. Si no recibe confirmación, recupera el pendiente con reintentos acotados y conserva los fallos agotados para diagnóstico y recuperación.
5. Una caída entre el envío y el registro de entrega puede provocar otra publicación. El [consumidor idempotente](event-consumers.md) protege el efecto de negocio. Si importa el orden, mantén la secuencia por clave y define cómo tratar los huecos.

### Entregar un mensaje pendiente

El adaptador de persistencia controla la adquisición exclusiva, el vencimiento de reservas y el registro condicional de la entrega. El siguiente puerto solo cubre el envío. La escritura inicial del pendiente forma parte de la operación que guarda el pago.

`application/ports/repositories/payment-outbox.repository.ts`

```ts
import type { PaymentApproved, PaymentRejected } from "@/contracts";

type ClaimedEvent = Readonly<{
  claimId: string;
  event: PaymentApproved | PaymentRejected;
}>;

export type PaymentOutboxRepository = Readonly<{
  claimNext: (workerId: string) => Promise<ClaimedEvent | null>;
  markAccepted: (eventId: string, claimId: string) => Promise<void>;
}>;
```

`application/commands/dispatch-payment-events/dispatch-payment-events.command.ts`

```ts
import type { PaymentOutboxRepository } from "../../ports/repositories/payment-outbox.repository";
import type { PaymentEventsPublisher } from "../../ports/publishers/payment-events.publisher";

type DispatchPaymentEventsInput = Readonly<{ workerId: string }>;

type DispatchDependencies = Readonly<{
  outbox: PaymentOutboxRepository;
  publisher: PaymentEventsPublisher;
}>;
type DispatchPaymentEvents = (input: DispatchPaymentEventsInput) => Promise<"IDLE" | "ACCEPTED">;

export function createDispatchPaymentEvents({ outbox, publisher }: DispatchDependencies): DispatchPaymentEvents {
  return async ({ workerId }) => {
    const pending = await outbox.claimNext(workerId);
    if (!pending) return "IDLE";

    const { event, claimId } = pending;
    switch (event.type) {
      case "PAYMENT_APPROVED":
        await publisher.publishPaymentApproved(event);
        break;
      case "PAYMENT_REJECTED":
        await publisher.publishPaymentRejected(event);
        break;
      default: {
        const unexpected: never = event;
        throw new Error("Unexpected payment event: " + unexpected);
      }
    }

    await outbox.markAccepted(event.eventId, claimId);
    return "ACCEPTED";
  };
}
```

Cada invocación procesa como máximo un mensaje. En este ejemplo, la tarea llama a `dispatch({ workerId })` para identificar al trabajador que solicita la reserva. El repositorio genera un `claimId` distinto en cada intento y comprueba su vigencia al registrar la entrega. Así, una reserva vencida puede recuperarse sin que el trabajador anterior marque el mensaje con su clave obsoleta. Procesa lotes acotados y detente al recibir `IDLE`.

`application/commands/dispatch-payment-events/dispatch-payment-events.test.ts`

```ts
import { deepEqual, equal, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createDispatchPaymentEvents } from "./dispatch-payment-events.command";

test("a retry after a lost receipt reuses the event with a fresh claim", async () => {
  const event = {
    type: "PAYMENT_REJECTED", eventId: "e2", paymentId: "p2", orderId: "o2",
    occurredAt: "2026-01-11T12:00:00.000Z", reasonCode: "DECLINED",
  } as const;
  const claims = ["first", "second"];
  const workers: string[] = [];
  const actions: string[] = [];
  const dispatch = createDispatchPaymentEvents({
    outbox: {
      claimNext: async workerId => {
        workers.push(workerId);
        const claimId = claims.shift();
        return claimId ? { claimId, event } : null;
      },
      markAccepted: async (eventId, claimId) => {
        actions.push("mark " + eventId + " " + claimId);
      },
    },
    publisher: {
      publishPaymentApproved: async () => { throw new Error("Unexpected approval"); },
      publishPaymentRejected: async message => {
        actions.push("send " + message.eventId);
        if (actions.length === 1) throw new Error("Receipt lost");
      },
    },
  });

  await rejects(dispatch({ workerId: "w1" }), /Receipt lost/);
  deepEqual(actions, ["send e2"]);
  equal(await dispatch({ workerId: "w2" }), "ACCEPTED");
  equal(await dispatch({ workerId: "w2" }), "IDLE");
  deepEqual(workers, ["w1", "w2", "w2"]);
  deepEqual(actions, ["send e2", "send e2", "mark e2 second"]);
});
```

La prueba simula la recuperación de la reserva. Comprueba con los adaptadores reales el retroceso de la escritura completa, dos trabajadores concurrentes, la expiración de una reserva y la caída después de aceptar el envío pero antes de registrar el avance.
