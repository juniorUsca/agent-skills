# Adaptadores de entrada y salida

Clasifica cada adaptador desde el punto de vista del módulo. Si recibe un estímulo e inicia una operación de aplicación, pertenece a `infrastructure/inbound/`. Si la aplicación lo invoca mediante un puerto para leer, guardar o comunicarse, pertenece a `infrastructure/outbound/`. La respuesta de una petición forma parte del mismo adaptador que la inició.

| Situación | Carpeta relativa a `infrastructure/` | Responsabilidad |
| --- | --- | --- |
| Un cliente pide confirmar un pedido | `inbound/http/confirm-order/` | Interpretar la petición y convertir el resultado del comando a HTTP |
| Una cola entrega un pago aprobado | `inbound/consumers/payment-approved/` | Validar el evento, registrar la aprobación mediante un comando y confirmar la entrega cuando corresponda |
| Un proveedor notifica un cambio | `inbound/webhooks/payment-provider/` | Comprobar el origen con el mecanismo del proyecto y traducir el aviso |
| Un temporizador activa la entrega de pagos pendientes de publicación | `inbound/jobs/dispatch-payment-events/` | Iniciar el comando que procesa los mensajes pendientes |
| Una operación recupera o guarda un pedido | `outbound/persistence/order/` | Implementar el repositorio y los lectores de pedidos. Traducir registros y garantizar la escritura acordada |
| Una consulta combina pedidos y devoluciones del mismo módulo | `outbound/persistence/projections/` | Implementar un lector que devuelva los datos de la vista |
| Pedidos solicita una reserva a Inventario | `outbound/gateways/inventory/` | Adaptar la operación pública del módulo local al puerto de Pedidos |
| Pedidos solicita un cobro a Pagos | `outbound/gateways/payment/` | Enviar la solicitud al otro backend y traducir la respuesta |
| Pagos publica una aprobación o un rechazo | `outbound/publishers/payment-events/` | Entregar cada contrato a través del [publicador de la familia](event-publishers.md) |

## Sigue una operación completa

Para confirmar un pedido, el controlador valida los parámetros de la ruta y llama al comando. El comando carga el pedido mediante el repositorio, pide al agregado que decida y, si acepta, guarda la confirmación por el mismo puerto. El controlador traduce el resultado. El agregado se puede probar sin conocer HTTP ni el almacenamiento.

- En `inbound/` comprueba el formato y usa la identidad verificada por el proyecto. Conserva en aplicación los permisos de la operación y en dominio las reglas de negocio. Todas las entradas que confirman pedidos deben invocar el mismo comando.
- En `outbound/` interpreta filas, documentos, códigos de proveedor y fallos técnicos. Un lector sigue siendo una salida aunque los datos vuelvan a la aplicación. El [adaptador de persistencia](persistence-options.md) muestra cómo validar registros.
- Mantén esquemas, mapeadores y pruebas cerca del adaptador que los utiliza. Agrupa las entradas HTTP por operación, los [consumidores por evento](event-consumers.md), los publicadores por familia, las pasarelas por integración y la [persistencia por agregado](persistence-options.md#persistencia-por-agregado).
- Conecta las dependencias desde `<module>.module.ts`. Pasa al controlador la operación que necesita. Evita que importe el repositorio, construya el cliente o use el adaptador de salida directamente.

## Webhooks y tareas programadas

- **Webhooks.** Crea `inbound/webhooks/<provider>/` para el punto de entrada del proveedor, su validación y sus pruebas. Si varias notificaciones requieren traducciones distintas, reúne cada manejador, mapeador y prueba en una subcarpeta por evento. Verifica el origen con el mecanismo del proveedor antes de procesar el contenido. Traduce la notificación a un comando y contempla entregas repetidas.
- **Tareas programadas.** Crea `inbound/jobs/<action>/` con `<action>.job.ts` y `<action>.test.ts`. El adaptador interpreta la ejecución y llama al comando. Mantén la programación y el cliente del planificador fuera de la aplicación. Comprueba qué sucede si una ejecución se repite o coincide con otra.
- **Composición.** Registra cada entrada al arrancar el módulo. Si una tarea activa la [entrega de eventos pendientes](event-publishers.md#bandeja-de-salida-transaccional), el comando usa los puertos de aplicación. El adaptador de entrada carece de acceso directo al almacenamiento y al publicador concreto.

## Pasarelas por integración

El consumidor define en `application/ports/gateways/` qué necesita del otro módulo o sistema. Agrupa la implementación en `infrastructure/outbound/gateways/<integration>/`. Si varias operaciones usan la misma integración, conserva juntos sus formatos, cliente y pruebas. Cuando dos proveedores implementen el mismo puerto, aísla cada integración y elige la implementación al componer el módulo.

En Pedidos, `application/ports/gateways/payment.gateway.ts` describe la [solicitud de cobro](backend-boundaries-and-contracts.md#pasarela-y-publicador). La carpeta `infrastructure/outbound/gateways/payment/` puede contener los siguientes archivos.

| Archivo | Responsabilidad |
| --- | --- |
| `payment.gateway.adapter.ts` | Implementar `PaymentGateway` y coordinar la llamada y la traducción del resultado |
| `payment.client.ts` | Encapsular el transporte, la autenticación y los tiempos de espera con las herramientas del proyecto |
| `payment.schema.ts` | Validar la forma de la respuesta externa antes de usar sus campos |
| `payment.mapper.ts` | Convertir entre el contrato de transporte y los datos que necesita el consumidor |
| `payment.gateway.test.ts` | Ejercitar la pasarela desde su puerto y sustituir el transporte en la prueba |

Crea solo las piezas necesarias. Si el cliente ya valida la respuesta, reutiliza su validación. Si los formatos coinciden, omite el mapeador. Una respuesta de rechazo válida, una respuesta con formato desconocido y una interrupción de red requieren tratamientos distintos. El [ejemplo de cobro remoto](backend-boundaries-and-contracts.md#pasarela-remota-de-cobro) muestra estas diferencias con un cliente simulado. Si se pierde la respuesta, respeta el [contrato de reintentos](backend-boundaries-and-contracts.md#qué-hacer-cuando-algo-falla) antes de repetir el cobro.

### Integración local con Inventario

Inyecta solo la operación pública que necesita Pedidos. Si la firma y el significado coinciden, puedes conectarla directamente. En este ejemplo, la API ya publicada de Inventario usa otros nombres y responde con un estado. El adaptador los traduce al contrato de Pedidos sin crear un cliente de red. Las rutas parten del módulo de Pedidos.

`application/ports/gateways/inventory.gateway.ts`

```ts
import type { Result } from "@/shared/core";

export type InventoryGateway = Readonly<{
  reserveStock: (request: Readonly<{
    reservationId: string;
    productId: string;
    quantity: number;
  }>) => Promise<Result<"RESERVED", "INSUFFICIENT_STOCK">>;
}>;
```

`infrastructure/outbound/gateways/inventory/inventory.gateway.adapter.ts`

```ts
import { err, ok } from "@/shared/core";
import type { InventoryGateway } from "../../../../application/ports/gateways/inventory.gateway";

type Reserve = (input: Readonly<{
  requestId: string;
  productId: string;
  units: number;
}>) => Promise<"ACCEPTED" | "OUT_OF_STOCK">;

type InventoryGatewayDependencies = Readonly<{ reserve: Reserve }>;

export function createInventoryGateway({ reserve }: InventoryGatewayDependencies): InventoryGateway {
  return {
    async reserveStock({ reservationId, productId, quantity }) {
      const status = await reserve({ requestId: reservationId, productId, units: quantity });
      switch (status) {
        case "ACCEPTED": return ok("RESERVED");
        case "OUT_OF_STOCK": return err("INSUFFICIENT_STOCK");
        default: throw new Error("Unknown inventory response");
      }
    },
  };
}
```

Al componer Pedidos, usa `createInventoryGateway({ reserve: inventory.commands.reserve })`. La correspondencia entre `reservationId` y `requestId` presupone que ambos identifican el mismo intento de reserva. Inventario sigue decidiendo si hay existencias suficientes.

`infrastructure/outbound/gateways/inventory/inventory.gateway.test.ts`

```ts
import { deepEqual, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createInventoryGateway } from "./inventory.gateway.adapter";

const request = { reservationId: "r1", productId: "sku-7", quantity: 2 };

test("preserves the reservation identity and translates units", async () => {
  const gateway = createInventoryGateway({
    reserve: async input => {
      deepEqual(input, { requestId: "r1", productId: "sku-7", units: 2 });
      return "ACCEPTED";
    },
  });
  deepEqual(await gateway.reserveStock(request), { ok: true, value: "RESERVED" });
});

test("distinguishes insufficient stock from a failed call", async () => {
  const unavailable = createInventoryGateway({ reserve: async () => "OUT_OF_STOCK" });
  deepEqual(await unavailable.reserveStock(request), { ok: false, error: "INSUFFICIENT_STOCK" });

  const failed = createInventoryGateway({
    reserve: async () => { throw new Error("Inventory offline"); },
  });
  await rejects(failed.reserveStock(request), /Inventory offline/);
});
```

## Operaciones HTTP

Crea una carpeta por operación expuesta en `infrastructure/inbound/http/`. Si una entrada corresponde a un comando o una consulta, usa el mismo nombre en ambas capas. La prueba del controlador comprueba el contrato HTTP y la del caso de uso comprueba la coordinación de la operación.

| Archivo relativo a `http/` | Responsabilidad |
| --- | --- |
| `order.routes.ts` | Registrar cada combinación de método y ruta del recurso con su controlador y los mecanismos de acceso del proyecto |
| `confirm-order/confirm-order.controller.ts` | Adaptar la petición al comando y traducir el resultado a una respuesta HTTP |
| `confirm-order/confirm-order.schema.ts` | Comprobar el formato de los datos externos cuando la operación necesite un esquema propio |
| `confirm-order/confirm-order.test.ts` | Comprobar la ruta, las entradas inválidas y las respuestas de esta operación |

Si el enrutador ya valida la entrada con un esquema reutilizable, evita repetir la validación o crear un archivo vacío. Mantén las reglas de negocio fuera de los esquemas. Por ejemplo, el esquema comprueba que se reciba un identificador y el agregado decide si se puede confirmar el pedido.

## Ejemplo HTTP independiente del marco de trabajo

Este ejemplo amplía el [módulo de pedidos](code-examples.md). La ruta `POST /orders/:orderId/confirm` entrega sus parámetros al controlador. Se presupone acceso autorizado para este ejemplo. Adapta los códigos y el formato al contrato HTTP vigente.

`infrastructure/inbound/http/confirm-order/confirm-order.schema.ts`

```ts
export function parseOrderId(params: unknown): string | null {
  if (typeof params !== "object" || params === null || !("orderId" in params)) {
    return null;
  }
  const id = params.orderId;
  if (typeof id !== "string" || !id.trim()) return null;
  return id;
}
```

`infrastructure/inbound/http/confirm-order/confirm-order.controller.ts`

```ts
import type { ConfirmOrder } from "../../../../application/commands/confirm-order/confirm-order.command";
import { parseOrderId } from "./confirm-order.schema";

type ControllerDependencies = Readonly<{ confirmOrder: ConfirmOrder }>;
type ConfirmationResponse =
  | Readonly<{ status: 200; body: Readonly<{ id: string; confirmedAt: string }> }>
  | Readonly<{ status: 400; body: Readonly<{ error: "INVALID_ID" }> }>
  | Readonly<{ status: 404; body: Readonly<{ error: "ORDER_NOT_FOUND" }> }>
  | Readonly<{ status: 409; body: Readonly<{ error: "ALREADY_CONFIRMED" | "CONFLICT" }> }>
  | Readonly<{ status: 422; body: Readonly<{ error: "EMPTY_ORDER" }> }>;

type ConfirmOrderController = (params: unknown) => Promise<ConfirmationResponse>;

export function createConfirmOrderController({ confirmOrder }: ControllerDependencies): ConfirmOrderController {
  return async params => {
    const orderId = parseOrderId(params);
    if (orderId === null) return { status: 400, body: { error: "INVALID_ID" } };

    const result = await confirmOrder({ orderId });
    if (result.ok) {
      const { id, confirmedAt } = result.value;
      return { status: 200, body: { id, confirmedAt } };
    }

    const { error } = result;
    switch (error) {
      case "ORDER_NOT_FOUND": return { status: 404, body: { error } };
      case "EMPTY_ORDER": return { status: 422, body: { error } };
      case "ALREADY_CONFIRMED":
      case "CONFLICT": return { status: 409, body: { error } };
      default: {
        const unexpected: never = error;
        throw new Error("Unexpected confirmation error: " + unexpected);
      }
    }
  };
}
```

El controlador selecciona los campos públicos del comprobante. La unión de respuestas vincula cada error con su estado HTTP. El enrutador solo necesita la firma común de los controladores.

El registro centraliza las rutas del recurso. Este fragmento muestra solo la confirmación. El tipo `Router` describe la parte del enrutador necesaria para el ejemplo. Usa la interfaz del proyecto al integrarlo.

`infrastructure/inbound/http/order.routes.ts`

```ts
export type HttpHandler = (params: unknown) => Promise<Readonly<{
  status: number;
  body: unknown;
}>>;

type Router = Readonly<{
  post: (path: string, handler: HttpHandler) => void;
}>;

type RoutesDependencies = Readonly<{ router: Router; confirmOrder: HttpHandler }>;

export function registerOrderRoutes({ router, confirmOrder }: RoutesDependencies): void {
  router.post("/orders/:orderId/confirm", confirmOrder);
}
```

En la composición de Pedidos, crea el controlador con `const handler = createConfirmOrderController({ confirmOrder })` y llama a `registerOrderRoutes({ router, confirmOrder: handler })` una vez por enrutador durante el arranque. Evita registrar rutas al importar archivos. El servidor entrega los parámetros y escribe la respuesta. Su manejador de errores recibe las excepciones inesperadas, registra el diagnóstico interno y responde con el error genérico acordado, sin exponer la causa al cliente. Mantén los tipos HTTP y el registro dentro del módulo, fuera de su entrada pública `index.ts`.

## Comprobar el recorrido

La prueba vive en la carpeta de la operación. Importa el controlador local y el registro del recurso. Usa la entrada pública del módulo para comprobar el efecto del comando mediante una consulta.

`infrastructure/inbound/http/confirm-order/confirm-order.test.ts`

```ts
import { deepEqual, equal, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createOrdersModule } from "@/modules/orders";
import { registerOrderRoutes, type HttpHandler } from "../order.routes";
import { createConfirmOrderController } from "./confirm-order.controller";

test("the controller propagates unexpected failures unchanged", async () => {
  const failure = new Error("Storage unavailable");
  const handleRequest = createConfirmOrderController({
    confirmOrder: async () => { throw failure; },
  });
  await rejects(handleRequest({ orderId: "p1" }), cause => cause === failure);
});

test("registers the confirmation handler once on POST /orders/:orderId/confirm", () => {
  const handlers: HttpHandler[] = [];
  const confirmOrder = createConfirmOrderController({
    confirmOrder: async () => { throw new Error("Route registration must not execute the command"); },
  });

  registerOrderRoutes({
    router: {
      post(path, handler) {
        if (path === "/orders/:orderId/confirm") handlers.push(handler);
      },
    },
    confirmOrder,
  });

  deepEqual(handlers, [confirmOrder]);
});

test("invalid input never invokes the command", async () => {
  const handleRequest = createConfirmOrderController({
    confirmOrder: async () => { throw new Error("Unexpected command invocation"); },
  });
  for (const params of [null, {}, { orderId: 3 }, { orderId: " " }]) {
    equal((await handleRequest(params)).status, 400);
  }
});

test("the HTTP response excludes internal fields and preserves version conflicts", async () => {
  const receipt = { id: "p1", confirmedAt: "2026-01-10T12:00:00.000Z", trace: "private" };
  const handleRequest = createConfirmOrderController({
    confirmOrder: async ({ orderId }) => {
      if (orderId === "p1") return { ok: true, value: receipt };
      return { ok: false, error: "CONFLICT" };
    },
  });
  deepEqual(await handleRequest({ orderId: "p1" }), {
    status: 200, body: { id: "p1", confirmedAt: receipt.confirmedAt },
  });
  deepEqual(await handleRequest({ orderId: "p2" }), { status: 409, body: { error: "CONFLICT" } });
});

test("the HTTP handler runs the command and the query reflects the confirmation", async () => {
  const timestamp = "2026-01-10T12:00:00.000Z";
  const orders = createOrdersModule({
    now: () => timestamp,
    initialRecords: [
      { id: "p1", status: "DRAFT", items: [{ id: "a", quantity: 1 }] },
      { id: "p2", status: "DRAFT", items: [] },
    ],
  });
  const handleRequest = createConfirmOrderController({ confirmOrder: orders.commands.confirmOrder });
  deepEqual(await handleRequest({ orderId: "p1" }), {
    status: 200, body: { id: "p1", confirmedAt: timestamp },
  });
  deepEqual(await orders.queries.getOrderStatus({ orderId: "p1" }), {
    ok: true, value: { id: "p1", status: "CONFIRMED", confirmedAt: timestamp },
  });
  equal((await handleRequest({ orderId: "p1" })).status, 409);
  equal((await handleRequest({ orderId: "p2" })).status, 422);
  equal((await handleRequest({ orderId: "other" })).status, 404);
  deepEqual(await orders.queries.getOrderStatus({ orderId: "p2" }), {
    ok: true, value: { id: "p2", status: "DRAFT" },
  });
});
```

Estas pruebas comprueban el registro con un enrutador de prueba y el recorrido desde el controlador hasta el adaptador en memoria. Para verificar cómo el servidor real resuelve la URL, extrae los parámetros, autentica al solicitante y serializa la respuesta, ejecuta las pruebas de integración del proyecto cuando estén disponibles.
