# Consumidores por evento de integración

Agrupa en `infrastructure/inbound/consumers/<event>/` los archivos que cambian cuando evoluciona un evento. Usa el nombre del hecho en pasado, por ejemplo `payment-approved/`. El nombre de una cola o un tema puede cambiar sin que cambie el significado del hecho.

```txt
infrastructure/inbound/consumers/
├── payment-approved/
│   ├── payment-approved.consumer.ts
│   ├── payment-approved.schema.ts
│   ├── payment-approved.mapper.ts
│   └── payment-approved.test.ts
├── payment-rejected/
│   ├── payment-rejected.consumer.ts
│   └── payment-rejected.test.ts
└── inventory-reserved/
    ├── inventory-reserved.consumer.ts
    └── inventory-reserved.test.ts
```

Crea solo los consumidores necesarios. Reutiliza el esquema de ejecución del contrato publicado si existe. Extrae un esquema local cuando falte esa validación y un mapeador cuando la entrada del comando use otra representación. Los eventos internos de un agregado siguen junto a su raíz en `domain/aggregates/`.

## Cuándo confirmar una entrega

El adaptador controla la recepción y traduce el resultado del comando a las operaciones del transporte del proyecto. La aplicación coordina la escritura. El dominio decide si la transición es válida.

| Situación | Qué hacer |
| --- | --- |
| El efecto quedó guardado o ya se había aplicado el mismo evento | Confirmar la recepción |
| Falta un dato que puede llegar más tarde o el fallo es transitorio | Reintentar con demora y un límite de intentos según las garantías del proyecto |
| El mensaje incumple el contrato o reutiliza una identidad con otro contenido | Apartarlo de forma duradera para diagnóstico y evitar reintentos indefinidos |
| La escritura, la confirmación o el envío a cuarentena fallan con resultado incierto | Propagar el fallo y permitir la recuperación sin dar por procesada la entrega |

Si el transporte confirma automáticamente al resolver la función, espera a que termine el procesamiento duradero antes de devolver el control. Si una cola exige publicar el mensaje en cuarentena y después confirmar el original, comprueba primero que la publicación tuvo éxito. Contempla también una entrega repetida a cuarentena.

## Ejemplo de pago aprobado

Pagos publica [`PaymentApproved`](backend-boundaries-and-contracts.md#contrato-de-ejemplo). Pedidos registra la aprobación mediante `recordPaymentApproval`. Volver a invocar el comando que solicita el cobro podría duplicarlo. Las rutas parten de `src/modules/orders/`. El alias `@/contracts` resuelve la entrada pública `src/contracts/index.ts` del ejemplo. Adapta esa importación a la entrada publicada del proyecto.

### Contrato del comando

Este fragmento muestra la firma que necesita el consumidor. Mantén los tipos y la implementación en la capa de aplicación. La composición inyecta el comando en el consumidor.

`application/commands/record-payment-approval/record-payment-approval.command.ts`

```ts
import type { Result } from "@/shared/core";

export type RecordPaymentApprovalInput = Readonly<{
  sourceEventId: string;
  orderId: string;
  paymentId: string;
  approvedAt: string;
}>;

export type RecordPaymentApproval = (
  input: RecordPaymentApprovalInput,
) => Promise<Result<
  "RECORDED" | "ALREADY_RECORDED",
  "ORDER_NOT_READY" | "EVENT_CONFLICT"
>>;
```

Tanto el registro nuevo como la repetición ya confirmada son éxitos. Un pedido aún no disponible o un conflicto de identidad son errores esperados. Un fallo inesperado de escritura se propaga como excepción.

Al implementar el comando, protege la identidad del evento dentro del ámbito del emisor y del consumidor. Registra la recepción y el efecto local de manera atómica, incluso con dos entregas simultáneas. Devuelve `ALREADY_RECORDED` solo si coinciden los datos relevantes y el efecto ya quedó confirmado. Una misma identidad con otros datos produce `EVENT_CONFLICT`. Conserva también las invariantes del negocio si dos eventos distintos anuncian el mismo pago.

Si el efecto requiere otra llamada remota, aplica las [garantías de entrega e idempotencia](backend-boundaries-and-contracts.md#qué-hacer-cuando-algo-falla). Una marca local de recepción por sí sola no garantiza el resultado remoto.

## Evolución de contratos

En este ejemplo `PAYMENT_APPROVED` v1 llama `occurredAt` al instante de aprobación y no incluía versión. La v2 exige `version: 2` y usa `approvedAt` con idéntica semántica. Es una migración del formato de transporte. Si el nuevo dato significara otra cosa, como la fecha de liquidación, modela otro hecho.

1. Conserva ejemplos reales anonimizados o datos sintéticos de cada versión. Identifica productores, consumidores, reintentos, mensajes apartados y periodos de conservación.
2. Despliega antes el lector compatible. En esta migración solo la ausencia de versión o el número `1` identifican v1. Comprueba el campo propio de cada variante, rechaza fechas ambiguas y aparta una versión desconocida. Vigila el número de rechazos por categoría.
3. Migra el productor al [nuevo mapeador](event-publishers.md#migrar-el-productor). Conserva la misma identidad al reenviar el mismo hecho. Si dos formatos conviven, deduplica después de normalizar. Dos envíos distintos de contenido idéntico conservan identidades distintas.
4. Durante una reversión, restaura primero el escritor compatible y conserva la lectura de ambas versiones mientras pueda llegar v2. Retira v1 solo tras migrar todos los productores y agotar la ventana de repetición. Para archivos históricos, conserva el traductor o migra los datos antes de retirarlo.

### Validación y traducción

El ejemplo recibe el cuerpo ya decodificado como `unknown`. Supone que el emisor está autorizado y usa instantes UTC en el formato canónico de `toISOString()`. Aplica el formato acordado con el productor y valida el origen mediante el mecanismo del proyecto.

`infrastructure/inbound/consumers/payment-approved/payment-approved.schema.ts`

```ts
import type { PaymentApproved } from "@/contracts";

function isNonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function parsePaymentApproved(body: unknown): PaymentApproved | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  if (!("type" in body) || body.type !== "PAYMENT_APPROVED") return null;
  if (!("eventId" in body) || !isNonBlank(body.eventId)) return null;
  if (!("orderId" in body) || !isNonBlank(body.orderId)) return null;
  if (!("paymentId" in body) || !isNonBlank(body.paymentId)) return null;
  const version = "version" in body ? body.version : 1;
  let occurredAt: unknown;
  if (version === 1 && "occurredAt" in body && !("approvedAt" in body)) {
    occurredAt = body.occurredAt;
  } else if (version === 2 && "approvedAt" in body && !("occurredAt" in body)) {
    occurredAt = body.approvedAt;
  } else {
    return null;
  }

  if (!isNonBlank(occurredAt)) return null;
  const date = new Date(occurredAt);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== occurredAt) return null;

  const { eventId, orderId, paymentId } = body;
  return { type: "PAYMENT_APPROVED", eventId, orderId, paymentId, occurredAt };
}
```

`infrastructure/inbound/consumers/payment-approved/payment-approved.mapper.ts`

```ts
import type { PaymentApproved } from "@/contracts";
import type { RecordPaymentApprovalInput } from "../../../../application/commands/record-payment-approval/record-payment-approval.command";

export function toRecordPaymentApproval(event: PaymentApproved): RecordPaymentApprovalInput {
  return {
    sourceEventId: event.eventId,
    orderId: event.orderId,
    paymentId: event.paymentId,
    approvedAt: event.occurredAt,
  };
}
```

### Consumidor

En este contrato, `retry` programa una nueva entrega y `quarantine` aparta el mensaje de forma duradera. Cada operación resuelve la entrega original según las reglas del transporte. El consumidor espera exactamente una de ellas o la confirmación de éxito. Nunca confirma en un bloque `finally`.

`infrastructure/inbound/consumers/payment-approved/payment-approved.consumer.ts`

```ts
import type { RecordPaymentApproval } from "../../../../application/commands/record-payment-approval/record-payment-approval.command";
import { toRecordPaymentApproval } from "./payment-approved.mapper";
import { parsePaymentApproved } from "./payment-approved.schema";

export type Delivery = Readonly<{
  body: unknown;
  ack: () => Promise<void>;
  retry: () => Promise<void>;
  quarantine: (reason: "INVALID_EVENT" | "EVENT_CONFLICT") => Promise<void>;
}>;

type ConsumerDependencies = Readonly<{ recordPaymentApproval: RecordPaymentApproval }>;
type PaymentApprovedConsumer = (delivery: Delivery) => Promise<void>;

export function createPaymentApprovedConsumer(
  { recordPaymentApproval }: ConsumerDependencies,
): PaymentApprovedConsumer {
  return async delivery => {
    const event = parsePaymentApproved(delivery.body);
    if (!event) return delivery.quarantine("INVALID_EVENT");

    const result = await recordPaymentApproval(toRecordPaymentApproval(event));
    if (result.ok) return delivery.ack();

    switch (result.error) {
      case "ORDER_NOT_READY":
        return delivery.retry();
      case "EVENT_CONFLICT":
        return delivery.quarantine(result.error);
      default: {
        const unexpected: never = result.error;
        throw new Error("Unexpected approval result: " + unexpected);
      }
    }
  };
}
```

## Pruebas de entrega

Estas pruebas simulan el comando y el transporte. La memoria del doble representa una escritura ya confirmada. Verifica por separado con el adaptador real la atomicidad, la concurrencia y la recuperación tras reiniciar el proceso.

`infrastructure/inbound/consumers/payment-approved/payment-approved.test.ts`

```ts
import { deepEqual, equal, rejects } from "node:assert/strict";
import { test } from "node:test";
import { err, ok } from "@/shared/core";
import type { RecordPaymentApprovalInput } from "../../../../application/commands/record-payment-approval/record-payment-approval.command";
import { createPaymentApprovedConsumer, type Delivery } from "./payment-approved.consumer";

const event = {
  type: "PAYMENT_APPROVED", eventId: "e1", orderId: "o1",
  paymentId: "p1", occurredAt: "2026-01-10T12:00:00.000Z",
};

function deliveryFor(body: unknown, actions: string[]): Delivery {
  return {
    body,
    ack: async () => { actions.push("ACK"); },
    retry: async () => { actions.push("RETRY"); },
    quarantine: async reason => { actions.push(reason); },
  };
}

test("invalid messages never reach the command", async () => {
  const consume = createPaymentApprovedConsumer({
    recordPaymentApproval: async () => { throw new Error("Unexpected command"); },
  });
  for (const body of [null, { ...event, eventId: " " }, { ...event, occurredAt: "bad" }]) {
    const actions: string[] = [];
    await consume(deliveryFor(body, actions));
    deepEqual(actions, ["INVALID_EVENT"]);
  }
});

test("unsupported, ambiguous and incomplete versions never trigger a command", async () => {
  const consume = createPaymentApprovedConsumer({
    recordPaymentApproval: async () => { throw new Error("Unexpected command"); },
  });
  for (const invalid of [
    { ...event, version: 3 }, { ...event, version: "1" }, { ...event, version: 2 },
    { ...event, version: 2, approvedAt: event.occurredAt },
    { ...event, version: 1, approvedAt: event.occurredAt },
  ]) {
    const actions: string[] = [];
    await consume(deliveryFor(invalid, actions));
    deepEqual(actions, ["INVALID_EVENT"]);
  }
});

test("redelivery across versions preserves one effect and quarantines a conflicting payload", async () => {
  const actions: string[] = [];
  const committed = new Map<string, RecordPaymentApprovalInput>();
  const consume = createPaymentApprovedConsumer({
    recordPaymentApproval: async input => {
      const previous = committed.get(input.sourceEventId);
      if (previous) {
        if (previous.orderId !== input.orderId || previous.paymentId !== input.paymentId ||
            previous.approvedAt !== input.approvedAt) return err("EVENT_CONFLICT");
        return ok("ALREADY_RECORDED");
      }
      committed.set(input.sourceEventId, input);
      actions.push("SAVED");
      return ok("RECORDED");
    },
  });

  await rejects(consume({
    ...deliveryFor(event, actions),
    ack: async () => { throw new Error("Ack lost"); },
  }), /Ack lost/);
  const { occurredAt, ...identity } = event;
  const v2 = { ...identity, version: 2, approvedAt: occurredAt };
  await consume(deliveryFor(v2, actions));
  await consume(deliveryFor({ ...event, version: 1 }, actions));
  await consume(deliveryFor({ ...v2, paymentId: "p2" }, actions));
  equal(committed.size, 1);
  deepEqual(committed.get("e1"), {
    sourceEventId: "e1", orderId: "o1", paymentId: "p1", approvedAt: event.occurredAt,
  });
  deepEqual(actions, ["SAVED", "ACK", "ACK", "EVENT_CONFLICT"]);
});

test("retries a temporary failure and isolates conflicting events", async () => {
  const actions: string[] = [];
  const retry = createPaymentApprovedConsumer({
    recordPaymentApproval: async () => err("ORDER_NOT_READY"),
  });
  const conflict = createPaymentApprovedConsumer({
    recordPaymentApproval: async () => err("EVENT_CONFLICT"),
  });
  await retry(deliveryFor(event, actions));
  await conflict(deliveryFor(event, actions));
  deepEqual(actions, ["RETRY", "EVENT_CONFLICT"]);
});

test("a failed write leaves the delivery unacknowledged", async () => {
  const actions: string[] = [];
  const consume = createPaymentApprovedConsumer({
    recordPaymentApproval: async () => { throw new Error("Write failed"); },
  });
  await rejects(consume(deliveryFor(event, actions)), /Write failed/);
  deepEqual(actions, []);
});
```
