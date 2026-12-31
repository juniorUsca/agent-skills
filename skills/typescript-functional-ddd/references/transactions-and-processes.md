# Transacciones y procesos de larga duración

## Qué debe quedar confirmado en conjunto

| Situación | Elección | Prueba decisiva |
| --- | --- | --- |
| Una raíz y una condición de versión | Operación atómica del repositorio | Dos escritores parten de la misma versión y solo uno avanza |
| Una escritura y su mensaje pendiente en el mismo almacén | Una operación de puerto que garantice ambas, o una unidad de trabajo si intervienen varios puertos | Un fallo en la segunda escritura revierte la primera |
| Dos cambios locales que siempre deben coincidir | Revisar primero el límite del agregado. Si comparten una garantía transaccional, coordinarla en aplicación | Probar la invariante con operaciones concurrentes y el aislamiento real |
| Varios propietarios o un efecto remoto | Proceso con estado duradero, eventos, reintentos y compensación cuando el negocio admita esperas | Interrumpir y reanudar tras cada confirmación sin duplicar efectos |

Si se exige consistencia inmediata entre sistemas sin una garantía común, explicita la limitación. Revisa la propiedad del dato o solicita una decisión sobre la espera admisible antes de prometer el resultado.

## Unidad de trabajo local

Esta variante amplía la [confirmación de pedidos](code-examples.md#5-confirmar-el-pedido). El pedido y el hecho interno se guardan con el repositorio existente. Ahora se necesita además registrar un mensaje de integración pendiente. El ejemplo presupone que los dos puertos usan la misma transacción y que el estado se puede confirmar una sola vez. Si el repositorio ya ofrece las tres garantías, úsalo directamente.

`application/ports/repositories/confirmation.repository.ts`

```ts
import type { Result } from "@/shared/core";
import type { OrderRepository } from "./order.repository";

type PendingConfirmation = Readonly<{
  eventId: string;
  orderId: string;
  confirmedAt: string;
}>;
type Transaction = Readonly<{
  orders: OrderRepository;
  enqueue: (message: PendingConfirmation) => Promise<void>;
}>;

export type ConfirmationRepository = Readonly<{
  run: <T, E>(work: (transaction: Transaction) => Promise<Result<T, E>>) => Promise<Result<T, E>>;
}>;
```

Elige esta variante como única entrada de escritura cuando la publicación sea obligatoria. El módulo expone `confirmOrder` una sola vez. La operación interior es privada y recibe el repositorio de la transacción, nunca el repositorio general de la aplicación.

`application/commands/confirm-order/confirm-and-enqueue.command.ts`

```ts
import type { ConfirmationRepository } from "../../ports/repositories/confirmation.repository";
import { createConfirmOrderCommand, type ConfirmOrder } from "./confirm-order.command";

type Dependencies = Readonly<{
  confirmations: ConfirmationRepository;
  now: () => string;
  nextEventId: () => string;
}>;

export function createConfirmAndEnqueueCommand({ confirmations, now, nextEventId }: Dependencies): ConfirmOrder {
  return async ({ orderId }) => {
    const eventId = nextEventId();
    const timestamp = now();
    return confirmations.run(async ({ orders, enqueue }) => {
      const confirm = createConfirmOrderCommand({ orderRepository: orders, now: () => timestamp });
      const result = await confirm({ orderId });
      if (!result.ok) return result;
      await enqueue({ eventId, orderId: result.value.id, confirmedAt: result.value.confirmedAt });
      return result;
    });
  };
}
```

El adaptador de `run` abre la transacción y construye ambos puertos sobre la misma sesión. Al recibir `ok`, confirma y espera la confirmación antes de devolverlo. Con `err`, revierte y conserva el rechazo. Ante una excepción, revierte si procede y propaga el fallo. Libera la sesión incluso si falla la confirmación. Evita devolver puertos transaccionales o tareas pendientes desde la función.

El instante y la identidad del mensaje permanecen estables si el adaptador puede repetir la transacción completa tras una reversión confirmada. Si se pierde la respuesta al confirmar, comprueba el estado del intento antes de repetir. Cuando el cliente pueda reenviar la solicitud, conserva además la clave de idempotencia y el resultado según el contrato. Envía a la red desde el [proceso de entrega](event-publishers.md#bandeja-de-salida-transaccional) después de confirmar.

### Prueba del límite

El doble simula una transacción aislada por copia para probar la coordinación. El almacenamiento real necesita pruebas propias de reversión, durabilidad, vencimiento y concurrencia.

`infrastructure/outbound/persistence/order/confirmation.repository.test.ts`

```ts
import { deepEqual, equal, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createConfirmAndEnqueueCommand } from "../../../../application/commands/confirm-order/confirm-and-enqueue.command";
import type { ConfirmationRepository } from "../../../../application/ports/repositories/confirmation.repository";
import { createInMemoryOrderStore } from "./in-memory-order.repository.adapter";

test("commits the pending event and the order together, even after a failed attempt", async () => {
  const draft = { id: "p1", status: "DRAFT", items: [{ id: "a", quantity: 1 }] };
  let state = createInMemoryOrderStore({ initialRecords: [draft] });
  let outbox: unknown[] = [];
  let offline = true;
  const confirmations: ConfirmationRepository = {
    async run(work) {
      const original = await state.orderRepository.findById("p1");
      if (!original) throw new Error("Missing order");
      const staged = createInMemoryOrderStore({ initialRecords: [original.order] });
      const pending = [...outbox];
      const result = await work({
        orders: staged.orderRepository,
        enqueue: async event => {
          pending.push(event);
          if (offline) throw new Error("Outbox unavailable");
        },
      });
      if (result.ok) {
        state = staged;
        outbox = pending;
      }
      return result;
    },
  };
  const timestamp = "2026-01-10T12:00:00.000Z";
  const confirm = createConfirmAndEnqueueCommand({
    confirmations, now: () => timestamp, nextEventId: () => "e1",
  });
  await rejects(confirm({ orderId: "p1" }), /Outbox unavailable/);
  equal((await state.orderStatusReader.findStatus("p1"))?.status, "DRAFT");
  deepEqual(outbox, []);
  offline = false;
  equal((await confirm({ orderId: "p1" })).ok, true);
  equal((await state.orderStatusReader.findStatus("p1"))?.status, "CONFIRMED");
  deepEqual(await confirm({ orderId: "p1" }), { ok: false, error: "ALREADY_CONFIRMED" });
  deepEqual(outbox, [{ eventId: "e1", orderId: "p1", confirmedAt: timestamp }]);
});
```

## Proceso duradero y compensación

En esta tienda se reserva inventario antes del cobro. Un vencimiento abre una conciliación. Solo un rechazo definitivo permite liberar las unidades. Una autorización confirmada permite completar la compra. Si el proveedor no puede determinar el resultado tras los reintentos acordados, el caso pasa a revisión. Estas políticas pertenecen al ejemplo.

La función pura decide la transición. El coordinador de aplicación guarda el nuevo estado y el siguiente trabajo pendiente con una escritura condicional. Asigna un identificador de proceso y conserva la versión, el plazo, el intento de pago, la reserva y las identidades ya procesadas. El planificador entrega el vencimiento después de comprobar el plazo con un reloj inyectado.

`src/modules/checkout/domain/aggregates/checkout/checkout.transitions.ts`

```ts
import { err, ok, type Result } from "@/shared/core";

type Step = "WAITING" | "RECONCILING" | "RELEASING" | "RELEASED" | "PAID" | "REVIEW";
type Checkout = Readonly<{ step: Step; attemptId: string; reservationId: string }>;
type Signal =
  | Readonly<{ type: "EXPIRED" | "APPROVED" | "DECLINED" | "UNRESOLVED"; attemptId: string }>
  | Readonly<{ type: "RELEASE_CONFIRMED"; reservationId: string }>;
type Decision = Result<Checkout, "WRONG_PROCESS" | "UNEXPECTED_SIGNAL">;

export function advanceCheckout(state: Checkout, signal: Signal): Decision {
  if (signal.type === "RELEASE_CONFIRMED") {
    if (signal.reservationId !== state.reservationId) return err("WRONG_PROCESS");
    if (state.step === "RELEASED") return ok(state);
    if (state.step !== "RELEASING") return err("UNEXPECTED_SIGNAL");
    return ok({ ...state, step: "RELEASED" });
  }
  if (signal.attemptId !== state.attemptId) return err("WRONG_PROCESS");
  if (signal.type === "EXPIRED") {
    if (state.step !== "WAITING") return ok(state);
    return ok({ ...state, step: "RECONCILING" });
  }
  if (signal.type === "APPROVED" && state.step === "PAID") return ok(state);
  if (signal.type === "DECLINED" && (state.step === "RELEASING" || state.step === "RELEASED")) {
    return ok(state);
  }
  if (state.step !== "WAITING" && state.step !== "RECONCILING") return err("UNEXPECTED_SIGNAL");
  if (signal.type === "APPROVED") return ok({ ...state, step: "PAID" });
  if (signal.type === "DECLINED") return ok({ ...state, step: "RELEASING" });
  if (signal.type === "UNRESOLVED" && state.step === "RECONCILING") return ok({ ...state, step: "REVIEW" });
  return err("UNEXPECTED_SIGNAL");
}
```

Al entrar en `RECONCILING`, consulta el intento original. Al entrar en `RELEASING`, solicita la liberación con una clave estable por proceso y reserva. Esta compensación es una operación de negocio que puede fallar. Mantén el estado pendiente hasta recibir la confirmación. Reintenta con espera acotada, conserva la causa y deriva los casos agotados a una persona responsable.

Si el estado no cambia, evita programar otro efecto. Ante señales contradictorias, conserva ambas evidencias y deriva el caso a revisión. Un error de identidad exige apartar el mensaje. Al reanudar, lee el estado confirmado, recupera el trabajo pendiente y vuelve a verificar el plazo. Nunca mantengas una transacción abierta durante una espera remota.

`src/modules/checkout/domain/aggregates/checkout/checkout.test.ts`

```ts
import { deepEqual } from "node:assert/strict";
import { test } from "node:test";
import { advanceCheckout } from "./checkout.transitions";

const waiting = { step: "WAITING", attemptId: "a1", reservationId: "r1" } as const;

test("a timeout reconciles the same attempt and a late approval completes it", () => {
  const result = advanceCheckout(waiting, { type: "EXPIRED", attemptId: "a1" });
  if (!result.ok) throw new Error(result.error);
  deepEqual(result.value, { ...waiting, step: "RECONCILING" });
  deepEqual(advanceCheckout(result.value, { type: "APPROVED", attemptId: "a2" }),
    { ok: false, error: "WRONG_PROCESS" });
  deepEqual(advanceCheckout(result.value, { type: "APPROVED", attemptId: "a1" }),
    { ok: true, value: { ...waiting, step: "PAID" } });
  deepEqual(advanceCheckout(result.value, { type: "UNRESOLVED", attemptId: "a1" }),
    { ok: true, value: { ...waiting, step: "REVIEW" } });
});

test("compensation waits for the correct reservation and tolerates redelivery", () => {
  const result = advanceCheckout(waiting, { type: "DECLINED", attemptId: "a1" });
  if (!result.ok) throw new Error(result.error);
  deepEqual(result.value, { ...waiting, step: "RELEASING" });
  deepEqual(advanceCheckout(result.value, { type: "RELEASE_CONFIRMED", reservationId: "r2" }),
    { ok: false, error: "WRONG_PROCESS" });
  const released = advanceCheckout(result.value, { type: "RELEASE_CONFIRMED", reservationId: "r1" });
  if (!released.ok) throw new Error(released.error);
  deepEqual(released.value, { ...waiting, step: "RELEASED" });
  deepEqual(advanceCheckout(released.value, { type: "RELEASE_CONFIRMED", reservationId: "r1" }), released);
  deepEqual(advanceCheckout(released.value, { type: "APPROVED", attemptId: "a1" }),
    { ok: false, error: "UNEXPECTED_SIGNAL" });
});
```
