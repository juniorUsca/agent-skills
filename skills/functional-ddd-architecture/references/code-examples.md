# Confirmar un pedido y consultar su estado

En esta tienda una línea debe tener una cantidad entera positiva y un identificador único dentro del pedido. Un borrador admite cero líneas. Un pedido confirmado exige al menos una, conserva el instante de confirmación y solo se confirma una vez. Dos escritores que leyeron la misma versión deben competir por una única escritura.

La instancia `orders` ofrece `orders.commands.confirmOrder` y `orders.queries.getOrderStatus`. Cada operación tiene su propio puerto sobre el mismo almacenamiento en memoria. El comando necesita el agregado y su versión. La consulta solo devuelve los datos visibles del estado. La confirmación produce un hecho interno. El cobro y la publicación a otras aplicaciones quedan fuera de esta operación.

## Recorrido

- [Tipos comunes y rutas](#preparar-los-tipos-comunes)
- [Estados](#1-representar-los-estados-válidos), [creación y reconstrucción](#2-crear-y-reconstruir-sin-duplicar-las-reglas) y [transición](#3-decidir-y-devolver-el-hecho)
- [Puerto de escritura](#4-definir-la-garantía-de-escritura), [comando](#5-confirmar-el-pedido), [consulta](#6-consultar-el-estado) y [adaptador en memoria](#7-compartir-el-almacenamiento-en-memoria)
- [Composición y entrada pública](#8-componer-el-módulo-y-publicar-su-api) y [pruebas](#9-verificar-el-comportamiento)

## Preparar los tipos comunes

Usa las definiciones de `Result`, `ok`, `err`, `Brand` y `createQuantity` de [DDD funcional en TypeScript](functional-ddd-guidelines.md). El archivo `domain/value-objects/quantity.vo.ts` es local al módulo de pedidos. Usa también el adaptador `infrastructure/outbound/persistence/order/order-record.mapper.ts` de [reconstrucción de pedidos](persistence-options.md) para validar los registros de prueba. Las rutas de los archivos parten del módulo de pedidos.

| Proyecto de ejemplo | Módulo | Primitivas genéricas |
| --- | --- | --- |
| Backend independiente | `src/modules/orders/` | `src/shared/core/index.ts` |
| Monorepo con utilidades locales | `apps/backend-commerce/src/modules/orders/` | `apps/backend-commerce/src/shared/core/index.ts` |
| Monorepo con biblioteca pura entre aplicaciones | `apps/backend-commerce/src/modules/orders/` | `@platform/shared-core` |

Los [alias del ejemplo](module-blueprints.md#alias-y-rutas-relativas) parten de `src/` en cada backend. Tanto en una aplicación independiente como en un monorepo, `@/shared/core` resuelve la entrada local y `@/modules/orders` la API pública de Pedidos. Si las primitivas viven en el paquete compartido, usa `@platform/shared-core` en lugar de `@/shared/core`, también en los objetos de valor. Mantén las rutas relativas para las dependencias internas del mismo módulo.

## 1. Representar los estados válidos

El agregado y sus tipos propios comparten una carpeta. La entidad hija usa el objeto de valor `Quantity` del módulo. La raíz decide cuándo puede cambiar una línea.

`domain/aggregates/order/order-item.entity.ts`

```ts
import type { Quantity } from "../../value-objects/quantity.vo";

export type OrderItem = Readonly<{ id: string; quantity: Quantity }>;
```

`domain/aggregates/order/order.aggregate.ts`

```ts
import type { Brand } from "@/shared/core";
import type { OrderItem } from "./order-item.entity";

export type UtcTimestamp = Brand<string, "UtcTimestamp">;

export type DraftOrder = Readonly<{
  id: string;
  status: "DRAFT";
  items: readonly OrderItem[];
}>;

export type ConfirmedOrder = Readonly<{
  id: string;
  status: "CONFIRMED";
  items: readonly [OrderItem, ...OrderItem[]];
  confirmedAt: UtcTimestamp;
}>;

export type Order = DraftOrder | ConfirmedOrder;

export function isUtcTimestamp(value: string): value is UtcTimestamp {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}

export function hasItems(items: readonly OrderItem[]): items is ConfirmedOrder["items"] {
  return items.length > 0;
}
```

Este ejemplo usa instantes UTC en el formato canónico de `toISOString()`. El adaptador normaliza otros formatos válidos del proyecto. La marca `Quantity` impide asignar directamente un número a una línea de dominio. La tupla exige una línea al confirmar. La unicidad de los identificadores requiere comprobar la colección. Mantén la construcción de estados dentro del módulo. El tipado estructural de TypeScript por sí solo permite combinar líneas válidas con identificadores repetidos.

## 2. Crear y reconstruir sin duplicar las reglas

`domain/aggregates/order/order.errors.ts`

```ts
export type OrderContentError = "INVALID_ID" | "INVALID_QUANTITY" | "DUPLICATE_ITEM";
export type OrderStateError = OrderContentError | "EMPTY_ORDER" | "INVALID_TIMESTAMP";
export type OrderConfirmationError = "ALREADY_CONFIRMED" | "EMPTY_ORDER";
```

`domain/aggregates/order/order.factory.ts`

```ts
import { err, ok, type Result } from "@/shared/core";
import { createQuantity } from "../../value-objects/quantity.vo";
import { isUtcTimestamp, hasItems, type DraftOrder, type Order } from "./order.aggregate";
import type { OrderItem } from "./order-item.entity";
import type { OrderContentError, OrderStateError } from "./order.errors";

type OrderItemInput = Readonly<{ id: string; quantity: number }>;
type OrderContent = Readonly<{ id: string; items: readonly OrderItemInput[] }>;
export type OrderSnapshot = OrderContent & (
  | Readonly<{ status: "DRAFT"; confirmedAt?: never }>
  | Readonly<{ status: "CONFIRMED"; confirmedAt: string }>
);

function validateOrderContent(content: OrderContent): Result<readonly OrderItem[], OrderContentError> {
  if (!content.id.trim()) return err("INVALID_ID");

  const ids = new Set<string>();
  const items: OrderItem[] = [];
  for (const input of content.items) {
    if (!input.id.trim()) return err("INVALID_ID");
    if (ids.has(input.id)) return err("DUPLICATE_ITEM");
    const quantity = createQuantity(input.quantity);
    if (!quantity.ok) return quantity;
    ids.add(input.id);
    items.push({ id: input.id, quantity: quantity.value });
  }
  return ok(items);
}

export function createOrder(content: OrderContent): Result<DraftOrder, OrderContentError> {
  const items = validateOrderContent(content);
  if (!items.ok) return items;
  return ok({ id: content.id, status: "DRAFT", items: items.value });
}

export function restoreOrder(snapshot: OrderSnapshot): Result<Order, OrderStateError> {
  const items = validateOrderContent(snapshot);
  if (!items.ok) return items;

  if (snapshot.status === "DRAFT") {
    return ok({ id: snapshot.id, status: "DRAFT", items: items.value });
  }
  if (!hasItems(items.value)) return err("EMPTY_ORDER");
  if (!isUtcTimestamp(snapshot.confirmedAt)) return err("INVALID_TIMESTAMP");
  return ok({
    id: snapshot.id,
    status: "CONFIRMED",
    items: items.value,
    confirmedAt: snapshot.confirmedAt,
  });
}
```

El conjunto y la lista son locales y se descartan o se devuelven como datos de solo lectura. La copia separa el estado del pedido de las entradas mutables. El [adaptador de lectura](persistence-options.md) comprueba la forma de los registros antes de llamar a `restoreOrder`. Reconstruir respeta el instante original y evita ejecutar la acción de confirmar.

## 3. Decidir y devolver el hecho

`domain/aggregates/order/order.events.ts`

```ts
import type { UtcTimestamp } from "./order.aggregate";

export type OrderConfirmed = Readonly<{
  type: "ORDER_CONFIRMED";
  orderId: string;
  occurredAt: UtcTimestamp;
}>;
```

`domain/aggregates/order/order.transitions.ts`

```ts
import { err, ok, type Result } from "@/shared/core";
import { hasItems, type ConfirmedOrder, type UtcTimestamp, type Order } from "./order.aggregate";
import type { OrderConfirmationError } from "./order.errors";
import type { OrderConfirmed } from "./order.events";

export type OrderConfirmation = Readonly<{ order: ConfirmedOrder; event: OrderConfirmed }>;

export function confirmOrder(
  order: Order,
  timestamp: UtcTimestamp,
): Result<OrderConfirmation, OrderConfirmationError> {
  if (order.status === "CONFIRMED") return err("ALREADY_CONFIRMED");
  if (!hasItems(order.items)) return err("EMPTY_ORDER");

  return ok({
    order: {
      id: order.id,
      status: "CONFIRMED",
      items: order.items,
      confirmedAt: timestamp,
    },
    event: { type: "ORDER_CONFIRMED", orderId: order.id, occurredAt: timestamp },
  });
}
```

La transición es pura. El hecho solo queda registrado si se guarda la confirmación. El dominio desconoce el reloj, el repositorio y los mecanismos de publicación.

## 4. Definir la garantía de escritura

El repositorio obtiene el agregado completo para que el comando evalúe la transición y guarda el resultado con la versión esperada. La consulta de estado recibe otro contrato, limitado a lectura.

`application/ports/repositories/order.repository.ts`

```ts
import type { Result } from "@/shared/core";
import type { Order } from "../../../domain/aggregates/order/order.aggregate";
import type { OrderConfirmation } from "../../../domain/aggregates/order/order.transitions";

export type VersionedOrder = Readonly<{ order: Order; version: number }>;
export type OrderRepository = Readonly<{
  findById: (id: string) => Promise<VersionedOrder | null>;
  saveConfirmation: (
    change: OrderConfirmation,
    expectedVersion: number,
  ) => Promise<Result<"SAVED", "CONFLICT">>;
}>;
```

La versión es un dato de coordinación de la aplicación. El puerto exige comprobarla, avanzar la versión y registrar el estado y el hecho en una única operación atómica. Una edición del borrador también debe avanzar esa versión.

## 5. Confirmar el pedido

`application/commands/confirm-order/confirm-order.command.ts`

```ts
import { err, ok, type Result } from "@/shared/core";
import { isUtcTimestamp } from "../../../domain/aggregates/order/order.aggregate";
import { confirmOrder } from "../../../domain/aggregates/order/order.transitions";
import type { OrderConfirmationError } from "../../../domain/aggregates/order/order.errors";
import type { OrderRepository } from "../../ports/repositories/order.repository";

type ConfirmOrderInput = Readonly<{ orderId: string }>;
type ConfirmOrderDependencies = Readonly<{
  orderRepository: OrderRepository;
  now: () => string;
}>;

type ConfirmOrderError = OrderConfirmationError | "ORDER_NOT_FOUND" | "CONFLICT";
type ConfirmOrderResult = Readonly<{ id: string; confirmedAt: string }>;

export type ConfirmOrder = (
  input: ConfirmOrderInput,
) => Promise<Result<ConfirmOrderResult, ConfirmOrderError>>;

export function createConfirmOrderCommand({ orderRepository, now }: ConfirmOrderDependencies): ConfirmOrder {
  return async ({ orderId }) => {
    const snapshot = await orderRepository.findById(orderId);
    if (!snapshot) return err("ORDER_NOT_FOUND");

    const timestamp = now();
    if (!isUtcTimestamp(timestamp)) throw new Error("The clock returned an invalid timestamp");
    const change = confirmOrder(snapshot.order, timestamp);
    if (!change.ok) return change;

    const result = await orderRepository.saveConfirmation(change.value, snapshot.version);
    if (!result.ok) return result;

    const { order } = change.value;
    return ok({ id: order.id, confirmedAt: order.confirmedAt });
  };
}
```

La fábrica recibe las dependencias una sola vez y devuelve una función con el contrato `ConfirmOrder`. El tipo explícito fija la entrada, el resultado y los rechazos. La implementación interna puede inferir el tipo de `orderId`.

La confirmación devuelve un comprobante con el identificador y el instante. Sigue siendo un comando porque intenta modificar el pedido. Una versión obsoleta devuelve `err("CONFLICT")`. Si falla la escritura o el reloj incumple su contrato, la excepción se propaga hasta el límite de la aplicación.

## 6. Consultar el estado

El puerto de lectura entrega una proyección con los campos que la consulta puede mostrar. La versión, las líneas y el método de escritura quedan fuera del contrato. En este ejemplo el acceso al pedido está autorizado de antemano. Si el acceso depende del solicitante, aplica ese alcance al consultar.

`application/ports/readers/order-status.reader.ts`

```ts
export type OrderStatus =
  | Readonly<{ id: string; status: "DRAFT" }>
  | Readonly<{ id: string; status: "CONFIRMED"; confirmedAt: string }>;

export type OrderStatusReader = Readonly<{
  findStatus: (id: string) => Promise<OrderStatus | null>;
}>;
```

`application/queries/get-order-status/get-order-status.query.ts`

```ts
import { err, ok, type Result } from "@/shared/core";
import type { OrderStatus, OrderStatusReader } from "../../ports/readers/order-status.reader";

type GetOrderStatusInput = Readonly<{ orderId: string }>;

type GetOrderStatusDependencies = Readonly<{ orderStatusReader: OrderStatusReader }>;
export type GetOrderStatus = (
  input: GetOrderStatusInput,
) => Promise<Result<OrderStatus, "ORDER_NOT_FOUND">>;

export function createGetOrderStatusQuery({ orderStatusReader }: GetOrderStatusDependencies): GetOrderStatus {
  return async ({ orderId }) => {
    const status = await orderStatusReader.findStatus(orderId);
    if (!status) return err("ORDER_NOT_FOUND");
    const { id } = status;
    switch (status.status) {
      case "DRAFT": return ok({ id, status: "DRAFT" });
      case "CONFIRMED": return ok({ id, status: "CONFIRMED", confirmedAt: status.confirmedAt });
      default: {
        const unexpected: never = status;
        throw new Error("Unexpected order status", { cause: unexpected });
      }
    }
  };
}
```

La consulta reconstruye cada variante del [contrato de salida](backend-boundaries-and-contracts.md#contratos-de-salida-explícitos). Un lector compatible podría devolver también columnas internas. Solo los campos seleccionados cruzan la API pública, incluso al sustituir ese lector.

## 7. Compartir el almacenamiento en memoria

Este adaptador en memoria implementa el repositorio y el lector de estado de pedidos. Ambos trabajan con el mismo tipo de agregado, por lo que comparten la carpeta `persistence/order/`. Sus puertos siguen separados en `application/ports/repositories/` y `application/ports/readers/`. El [controlador de entrada HTTP](infrastructure-adapters.md) usa la operación de aplicación y desconoce este adaptador.

`infrastructure/outbound/persistence/order/in-memory-order.repository.adapter.ts`

```ts
import { err, ok } from "@/shared/core";
import { readOrder } from "./order-record.mapper";
import type { OrderStatusReader } from "../../../../application/ports/readers/order-status.reader";
import type { VersionedOrder, OrderRepository } from "../../../../application/ports/repositories/order.repository";
import type { OrderConfirmed } from "../../../../domain/aggregates/order/order.events";

type StoreDependencies = Readonly<{ initialRecords: readonly unknown[] }>;
type InMemoryOrderStore = Readonly<{
  orderRepository: OrderRepository;
  orderStatusReader: OrderStatusReader;
  events: () => readonly OrderConfirmed[];
}>;

export function createInMemoryOrderStore({ initialRecords }: StoreDependencies): InMemoryOrderStore {
  const records = new Map<string, VersionedOrder>();
  const recordedEvents: OrderConfirmed[] = [];
  for (const record of initialRecords) {
    const order = readOrder(record);
    if (records.has(order.id)) throw new Error("Found a duplicate order in the initial records");
    records.set(order.id, { order, version: 1 });
  }

  const orderRepository: OrderRepository = {
    findById: async (id) => records.get(id) ?? null,
    saveConfirmation: async ({ order, event }, expectedVersion) => {
      const current = records.get(order.id);
      if (!current || current.version !== expectedVersion) return err("CONFLICT");
      records.set(order.id, { order, version: current.version + 1 });
      recordedEvents.push(event);
      return ok("SAVED");
    },
  };

  const orderStatusReader: OrderStatusReader = {
    findStatus: async (id) => {
      const order = records.get(id)?.order;
      if (!order) return null;
      if (order.status === "DRAFT") return { id, status: order.status };
      return { id, status: order.status, confirmedAt: order.confirmedAt };
    },
  };
  return { orderRepository, orderStatusReader, events: () => [...recordedEvents] };
}
```

La comparación y la escritura se ejecutan sin suspender la función en un único proceso. El acceso a `events` solo sirve para observar la prueba. Para publicar a otro contexto, define un [contrato de integración y su garantía de entrega](backend-boundaries-and-contracts.md).

## 8. Componer el módulo y publicar su API

La fábrica conecta una vez los dos puertos al mismo adaptador. En este ejemplo de prueba recibe un reloj y los registros iniciales en memoria. Los registros se validan dentro del adaptador. En un backend con persistencia real, recibe el recurso compartido que necesiten los adaptadores del proyecto y deja que estos lean los datos bajo demanda.

`orders.module.ts`

```ts
import type { Result } from "@/shared/core";
import { createConfirmOrderCommand } from "./application/commands/confirm-order/confirm-order.command";
import { createGetOrderStatusQuery } from "./application/queries/get-order-status/get-order-status.query";
import { createInMemoryOrderStore } from "./infrastructure/outbound/persistence/order/in-memory-order.repository.adapter";

type OrdersDependencies = Readonly<{
  initialRecords: readonly unknown[];
  now: () => string;
}>;

type ConfirmationReceipt = Readonly<{ id: string; confirmedAt: string }>;
type ConfirmationError = "ORDER_NOT_FOUND" | "EMPTY_ORDER" | "ALREADY_CONFIRMED" | "CONFLICT";
type OrderStatus =
  | Readonly<{ id: string; status: "DRAFT" }>
  | Readonly<{ id: string; status: "CONFIRMED"; confirmedAt: string }>;

export type OrdersModule = Readonly<{
  commands: Readonly<{
    confirmOrder: (
      input: Readonly<{ orderId: string }>,
    ) => Promise<Result<ConfirmationReceipt, ConfirmationError>>;
  }>;
  queries: Readonly<{
    getOrderStatus: (
      input: Readonly<{ orderId: string }>,
    ) => Promise<Result<OrderStatus, "ORDER_NOT_FOUND">>;
  }>;
}>;

export function createOrdersModule({ initialRecords, now }: OrdersDependencies): OrdersModule {
  const { orderRepository, orderStatusReader } = createInMemoryOrderStore({ initialRecords });
  const confirmOrder = createConfirmOrderCommand({ orderRepository, now });
  const getOrderStatus = createGetOrderStatusQuery({ orderStatusReader });

  return {
    commands: { confirmOrder },
    queries: { getOrderStatus },
  };
}
```

El contrato explícito de `OrdersModule` mantiene las rutas de los puertos y errores internos fuera de las declaraciones públicas de TypeScript. Las entradas y respuestas ya coinciden con el contrato, así que el módulo expone las operaciones directamente. Si los modelos divergen, traduce los campos y los rechazos al cruzar el límite. Una anotación de tipos por sí sola no elimina campos privados durante la ejecución.

`index.ts`

```ts
export { createOrdersModule } from "./orders.module";
export type { OrdersModule } from "./orders.module";
```

En `src/main.ts` importa la fábrica desde `@/modules/orders`. Este fragmento crea una instancia para demostrar el consumo. En una aplicación real cada operación se invoca cuando llega la solicitud correspondiente.

`src/main.ts`

```ts
import { createOrdersModule } from "@/modules/orders";

async function runExample() {
  const orders = createOrdersModule({
    now: () => new Date().toISOString(),
    initialRecords: [
      { id: "p1", status: "DRAFT", items: [{ id: "a", quantity: 2 }] },
    ],
  });

  const orderId = "p1";
  const result = await orders.commands.confirmOrder({ orderId });
  if (!result.ok) return result;
  return orders.queries.getOrderStatus({ orderId });
}
```

Si otro módulo necesita solo la lectura, entrégale `orders.queries.getOrderStatus` a través de su puerto. Así puede invocarla sin depender del tipo completo de Pedidos. Reserva la fábrica para el arranque y las pruebas de composición.

## 9. Verificar el comportamiento

Estas pruebas usan las bibliotecas de aserciones y pruebas de Node.js como ejemplo. En otro entorno usa el ejecutor del proyecto con los mismos escenarios y resultados esperados.

Las pruebas de la raíz ejercitan las fábricas y transiciones directamente.

`domain/aggregates/order/order.test.ts`

```ts
import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { isUtcTimestamp } from "./order.aggregate";
import { createOrder, restoreOrder } from "./order.factory";
import { confirmOrder } from "./order.transitions";

const TEST_TIMESTAMP = "2026-01-10T12:00:00.000Z";

test("validates quantities when creating and restoring an order", () => {
  for (const quantity of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    const data = { id: "p1", items: [{ id: "a", quantity }] };
    const error = { ok: false, error: "INVALID_QUANTITY" };
    deepEqual(createOrder(data), error);
    deepEqual(restoreOrder({ ...data, status: "DRAFT" }), error);
  }
});

test("rejects duplicate item IDs and isolates order state from input mutations", () => {
  const item = { id: "a", quantity: 1 };
  const data = { id: "p1", items: [item] };
  const result = createOrder(data);
  if (!result.ok) throw new Error(result.error);
  item.quantity = 0;
  equal(result.value.items[0]?.quantity, 1);
  const duplicate = { id: "a", quantity: 1 };
  deepEqual(createOrder({ id: "p1", items: [duplicate, duplicate] }),
    { ok: false, error: "DUPLICATE_ITEM" });
});

test("restores a confirmed order without confirming it again", () => {
  const data = { id: "p1", items: [{ id: "a", quantity: 1 }], confirmedAt: TEST_TIMESTAMP };
  const result = restoreOrder({ ...data, status: "CONFIRMED" });
  deepEqual(result, { ok: true, value: { ...data, status: "CONFIRMED" } });
  deepEqual(restoreOrder({ ...data, status: "CONFIRMED", items: [] }),
    { ok: false, error: "EMPTY_ORDER" });
  deepEqual(restoreOrder({ ...data, status: "CONFIRMED", confirmedAt: "yesterday" }),
    { ok: false, error: "INVALID_TIMESTAMP" });
});

test("confirmation returns the updated order and event without changing the draft", () => {
  const draft = createOrder({ id: "p1", items: [{ id: "a", quantity: 1 }] });
  if (!draft.ok) throw new Error(draft.error);
  if (!isUtcTimestamp(TEST_TIMESTAMP)) throw new Error("Invalid test timestamp");

  const change = confirmOrder(draft.value, TEST_TIMESTAMP);
  if (!change.ok) throw new Error(change.error);
  equal(draft.value.status, "DRAFT");
  equal(change.value.order.status, "CONFIRMED");
  equal(change.value.order.confirmedAt, TEST_TIMESTAMP);
  deepEqual(change.value.event, { type: "ORDER_CONFIRMED", orderId: "p1", occurredAt: TEST_TIMESTAMP });
  deepEqual(confirmOrder(change.value.order, TEST_TIMESTAMP), { ok: false, error: "ALREADY_CONFIRMED" });
});
```

Prueba el comando con el contrato de escritura. Un rechazo debe impedir que se intente guardar. Una interrupción del almacenamiento debe seguir siendo un fallo técnico.

`application/commands/confirm-order/confirm-order.test.ts`

```ts
import { deepEqual, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createOrder } from "../../../domain/aggregates/order/order.factory";
import { createConfirmOrderCommand } from "./confirm-order.command";

const now = () => "2026-01-10T12:00:00.000Z";

test("skips writes for empty or missing orders", async () => {
  const draft = createOrder({ id: "p2", items: [] });
  if (!draft.ok) throw new Error(draft.error);
  const confirmOrder = createConfirmOrderCommand({
    orderRepository: {
      findById: async (id) => id === "p2" ? { order: draft.value, version: 1 } : null,
      saveConfirmation: async () => { throw new Error("Unexpected write"); },
    },
    now,
  });
  deepEqual(await confirmOrder({ orderId: "p2" }), { ok: false, error: "EMPTY_ORDER" });
  deepEqual(await confirmOrder({ orderId: "other" }), { ok: false, error: "ORDER_NOT_FOUND" });
});

test("propagates write failures separately from business errors", async () => {
  const draft = createOrder({ id: "p1", items: [{ id: "a", quantity: 1 }] });
  if (!draft.ok) throw new Error(draft.error);
  const confirmOrder = createConfirmOrderCommand({
    orderRepository: {
      findById: async () => ({ order: draft.value, version: 1 }),
      saveConfirmation: async () => { throw new Error("Write interrupted"); },
    },
    now,
  });
  await rejects(confirmOrder({ orderId: "p1" }), /Write interrupted/);
});
```

La consulta se prueba con el puerto de lectura. Así se comprueba que basta con la proyección para responder.

`application/queries/get-order-status/get-order-status.test.ts`

```ts
import { deepEqual, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createGetOrderStatusQuery } from "./get-order-status.query";

test("returns the visible status or reports a missing order", async () => {
  const getOrderStatus = createGetOrderStatusQuery({
    orderStatusReader: {
      findStatus: async id => id === "p1" ? { id, status: "DRAFT" } : null,
    },
  });
  deepEqual(await getOrderStatus({ orderId: "p1" }), { ok: true, value: { id: "p1", status: "DRAFT" } });
  deepEqual(await getOrderStatus({ orderId: "other" }), { ok: false, error: "ORDER_NOT_FOUND" });
});

test("returns only public fields even if the reader returns a wider record", async () => {
  const draft = { id: "p1", status: "DRAFT", note: "internal" } as const;
  const confirmed = {
    id: "p2", status: "CONFIRMED", confirmedAt: "2026-01-10T12:00:00.000Z", version: 7,
  } as const;
  const getOrderStatus = createGetOrderStatusQuery({
    orderStatusReader: { findStatus: async id => id === "p1" ? draft : confirmed },
  });
  deepEqual(await getOrderStatus({ orderId: "p1" }), {
    ok: true, value: { id: "p1", status: "DRAFT" },
  });
  deepEqual(await getOrderStatus({ orderId: "p2" }), {
    ok: true, value: { id: "p2", status: "CONFIRMED", confirmedAt: confirmed.confirmedAt },
  });
});

test("distinguishes a failed read from a missing order", async () => {
  const getOrderStatus = createGetOrderStatusQuery({
    orderStatusReader: {
      findStatus: async () => { throw new Error("Read interrupted"); },
    },
  });
  await rejects(getOrderStatus({ orderId: "p1" }), /Read interrupted/);
});
```

Desde la raíz del módulo, prueba la misma entrada pública que consumen otras partes del backend. Comprueba la separación de operaciones, el estado compartido dentro de una instancia y el aislamiento entre dos adaptadores en memoria.

`orders.test.ts`

```ts
import { deepEqual, equal, throws } from "node:assert/strict";
import { test } from "node:test";
import { createOrdersModule, type OrdersModule } from "./index";

const TEST_TIMESTAMP = "2026-01-10T12:00:00.000Z";
const initialOrder = { id: "p1", status: "DRAFT", items: [{ id: "a", quantity: 2 }] };
const dependencies = { initialRecords: [initialOrder], now: () => TEST_TIMESTAMP };

test("the command and query share order state within a module instance", async () => {
  const orders: OrdersModule = createOrdersModule(dependencies);
  const orderId = "p1";
  const getOrderStatus = orders.queries.getOrderStatus;
  deepEqual(await getOrderStatus({ orderId }), { ok: true, value: { id: orderId, status: "DRAFT" } });

  const result = await orders.commands.confirmOrder({ orderId });
  deepEqual(result, { ok: true, value: { id: orderId, confirmedAt: TEST_TIMESTAMP } });
  deepEqual(await getOrderStatus({ orderId }), {
    ok: true, value: { id: orderId, status: "CONFIRMED", confirmedAt: TEST_TIMESTAMP },
  });
  deepEqual(await orders.commands.confirmOrder({ orderId }), { ok: false, error: "ALREADY_CONFIRMED" });
});

test("each test instance has its own store", async () => {
  const first = createOrdersModule(dependencies);
  const second = createOrdersModule(dependencies);
  const request = { orderId: "p1" };
  equal((await first.commands.confirmOrder(request)).ok, true);
  equal((await second.commands.confirmOrder(request)).ok, true);
});

test("the adapter rejects invalid or duplicate initial records", () => {
  const invalidOrder = { ...initialOrder, items: [{ id: "a", quantity: 0 }] };
  throws(() => createOrdersModule({ ...dependencies, initialRecords: [invalidOrder] }), /INVALID_QUANTITY/);
  throws(() => createOrdersModule({ ...dependencies, initialRecords: [initialOrder, initialOrder] }), /duplicate/);
});
```

Las comprobaciones internas del adaptador necesitan observar la versión y los hechos. Mantén ese acceso en sus pruebas para que la API pública del módulo pueda seguir ocultándolos.

`infrastructure/outbound/persistence/order/in-memory-order.repository.test.ts`

```ts
import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { createConfirmOrderCommand } from "../../../../application/commands/confirm-order/confirm-order.command";
import { createGetOrderStatusQuery } from "../../../../application/queries/get-order-status/get-order-status.query";
import { createOrder } from "../../../../domain/aggregates/order/order.factory";
import { createInMemoryOrderStore } from "./in-memory-order.repository.adapter";

const TEST_TIMESTAMP = "2026-01-10T12:00:00.000Z";
const now = () => TEST_TIMESTAMP;

function makeDraft() {
  const draft = createOrder({ id: "p1", items: [{ id: "a", quantity: 2 }] });
  if (!draft.ok) throw new Error(draft.error);
  return draft.value;
}

test("queries preserve the version and events before and after confirmation", async () => {
  const initialOrder = makeDraft();
  const { orderRepository, orderStatusReader, events } = createInMemoryOrderStore({ initialRecords: [initialOrder] });
  const confirmOrder = createConfirmOrderCommand({ orderRepository, now });
  const getOrderStatus = createGetOrderStatusQuery({ orderStatusReader });

  deepEqual(await getOrderStatus({ orderId: "p1" }), { ok: true, value: { id: "p1", status: "DRAFT" } });
  equal((await orderRepository.findById("p1"))?.version, 1);
  deepEqual(events(), []);

  deepEqual(await confirmOrder({ orderId: "p1" }), { ok: true, value: { id: "p1", confirmedAt: TEST_TIMESTAMP } });
  equal(initialOrder.status, "DRAFT");
  const expected = { ok: true, value: { id: "p1", status: "CONFIRMED", confirmedAt: TEST_TIMESTAMP } };
  deepEqual(await getOrderStatus({ orderId: "p1" }), expected);
  deepEqual(await getOrderStatus({ orderId: "p1" }), expected);
  deepEqual(await confirmOrder({ orderId: "p1" }), { ok: false, error: "ALREADY_CONFIRMED" });
  equal((await orderRepository.findById("p1"))?.version, 2);
  deepEqual(events(), [{ type: "ORDER_CONFIRMED", orderId: "p1", occurredAt: TEST_TIMESTAMP }]);
});

test("two reads of the same version allow only one confirmation", async () => {
  const { orderRepository, events } = createInMemoryOrderStore({ initialRecords: [makeDraft()] });
  const confirmOrder = createConfirmOrderCommand({ orderRepository, now });
  const input = Object.freeze({ orderId: "p1" });
  const results = await Promise.all([confirmOrder(input), confirmOrder(input)]);
  equal(results.filter(r => r.ok).length, 1);
  deepEqual(results.filter(r => !r.ok), [{ ok: false, error: "CONFLICT" }]);
  equal(events().length, 1);
  equal((await orderRepository.findById("p1"))?.version, 2);
});
```

En este caso se rechaza un segundo intento de confirmar un pedido ya confirmado. Si el contrato externo promete reproducir la respuesta al repetir una misma solicitud, implementa esa idempotencia con una clave de operación. Prueba aparte el aislamiento y la durabilidad con el adaptador real del proyecto.
