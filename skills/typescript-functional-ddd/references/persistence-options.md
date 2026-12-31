# Adaptadores de persistencia

Determina si el encargo necesita persistencia concreta. Para revisar una regla de negocio, diseñar un caso de uso o escribir una prueba unitaria, suele bastar un puerto y una implementación de prueba. El motor es una decisión del proyecto.

## Persistencia por agregado

Ubica cada adaptador según la raíz cuyos datos guarda o consulta. Usa el mismo nombre que en `domain/aggregates/<aggregate>/`. El número de tablas, archivos o colecciones que necesite una raíz no cambia esta decisión. Las entidades hijas se reconstruyen con su raíz cuando forman parte de la misma unidad de consistencia.

Por ejemplo, si Pedidos controla dos agregados independientes, `Order` y `OrderReturn`, y necesita mostrar un resumen de devoluciones por pedido, organiza así la persistencia del módulo.

```txt
infrastructure/outbound/persistence/
├── order/
│   ├── order.repository.adapter.ts
│   ├── order-status.reader.adapter.ts
│   ├── order-record.mapper.ts
│   └── order.repository.test.ts
├── order-return/
│   ├── order-return.repository.adapter.ts
│   ├── order-return-record.mapper.ts
│   └── order-return.repository.test.ts
└── projections/
    ├── order-returns-summary.reader.adapter.ts
    └── order-returns-summary.reader.test.ts
```

Los puertos se mantienen en `application/ports/`. Elige la carpeta del adaptador según los datos que consume cada operación.

| Operación | Puerto relativo a `application/ports/` | Carpeta relativa a `persistence/` |
| --- | --- | --- |
| Guardar el pedido con sus líneas | `repositories/order.repository.ts` | `order/` |
| Consultar el estado de un pedido | `readers/order-status.reader.ts` | `order/` |
| Guardar una devolución con identidad propia | `repositories/order-return.repository.ts` | `order-return/` |
| Mostrar el estado del pedido y el número de devoluciones | `readers/order-returns-summary.reader.ts` | `projections/` |

Crea `projections/` solo para lecturas que combinen distintos tipos de agregado. Una consulta paginada de pedidos sigue en `order/`. El lector devuelve los campos de la vista y puede obtenerlos directamente, sin reconstruir los agregados ni introducir un repositorio de escritura para el resumen.

Si los datos pertenecen a otro módulo, usa su [contrato público](backend-boundaries-and-contracts.md) o una copia local alimentada por eventos de integración. Evita leer directamente sus tablas. Si mantienes una vista actualizada por eventos, define qué retraso admite y cómo se reconstruye.

## Del puerto al adaptador

Define el puerto a partir de las operaciones del consumidor. Si el módulo de Envíos gestiona el agregado `Shipment` y una consulta solo necesita mostrar su estado, define `application/ports/readers/shipment-status.reader.ts` con la proyección necesaria. Evita cargar todo el historial.

`src/modules/shipments/application/ports/readers/shipment-status.reader.ts`

```ts
export type ShipmentStatus = "PREPARING" | "IN_TRANSIT" | "DELIVERED";

export type ShipmentStatusReader = Readonly<{
  findStatus: (id: string) => Promise<ShipmentStatus | null>;
}>;
```

El adaptador convierte las filas, documentos o respuestas del cliente a ese contrato. Distingue un registro ausente de una consulta fallida. Traduce los errores esperados del proveedor y conserva el diagnóstico técnico en infraestructura.

```txt
shipments/
├── domain/
│   ├── aggregates/shipment/shipment.aggregate.ts
│   └── value-objects/shipment-status.vo.ts
├── application/
│   ├── ports/readers/shipment-status.reader.ts
│   └── queries/get-shipment-status/
│       ├── get-shipment-status.query.ts
│       └── get-shipment-status.test.ts
├── infrastructure/
│   └── outbound/
│       └── persistence/
│           └── shipment/
│               ├── shipment-status.reader.adapter.ts
│               ├── shipment-record.mapper.ts
│               └── shipment-status.reader.test.ts
├── shipments.module.ts
└── index.ts
```

Al guardar un agregado, traduce sus datos en el adaptador. Al leerlo, valida el formato externo y reconstruye el estado sin emitir otra vez los eventos de creación.

## Reconstruir un pedido desde datos externos

En el [ejemplo de confirmación](code-examples.md), la fábrica recibe datos con una forma conocida. El mapeador de pedidos comprueba la forma del registro antes de pasarlo a la fábrica. Si el proyecto tiene un esquema de validación, reutilízalo para esta tarea.

`infrastructure/outbound/persistence/order/order-record.mapper.ts`

```ts
import { restoreOrder, type OrderSnapshot } from "../../../../domain/aggregates/order/order.factory";
import type { Order } from "../../../../domain/aggregates/order/order.aggregate";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseOrderItem(value: unknown) {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.quantity !== "number") {
    throw new Error("Invalid order item format");
  }
  return { id: value.id, quantity: value.quantity };
}

function parseOrderSnapshot(value: unknown): OrderSnapshot {
  if (!isRecord(value) || typeof value.id !== "string" || !Array.isArray(value.items)) {
    throw new Error("Invalid order format");
  }
  const id = value.id;
  const items = Array.from(value.items, parseOrderItem);
  if (value.status === "DRAFT" && value.confirmedAt === undefined) {
    return { id, items, status: "DRAFT" };
  }
  if (value.status === "CONFIRMED" && typeof value.confirmedAt === "string") {
    return { id, items, status: "CONFIRMED", confirmedAt: value.confirmedAt };
  }
  throw new Error("Invalid order status format");
}

export function readOrder(value: unknown): Order {
  const order = restoreOrder(parseOrderSnapshot(value));
  if (!order.ok) throw new Error("Inconsistent order state: " + order.error);
  return order.value;
}
```

Un registro ausente puede representar una búsqueda sin resultado. Si el registro existe y falla esta lectura, conserva la causa como fallo técnico según el mecanismo del proyecto. Evita entregar al dominio datos corruptos o presentar un error de almacenamiento como una infracción del usuario.

## Ejemplo para un proyecto que ya usa SQL Server

El cliente y sus parámetros quedan en `infrastructure/outbound/persistence/shipment/shipment-status.reader.adapter.ts`. El siguiente ejemplo representa la parte del cliente que necesita la consulta. Usa los tipos `ShipmentStatusReader` y `ShipmentStatus` del primer fragmento.

`src/modules/shipments/infrastructure/outbound/persistence/shipment/shipment-status.reader.adapter.ts`

```ts
import type { ShipmentStatus, ShipmentStatusReader } from "../../../../application/ports/readers/shipment-status.reader";

type SqlRequest = {
  input: (name: string, value: string) => SqlRequest;
  query: (sql: string) => Promise<{ recordset: { status: unknown }[] }>;
};

type SqlConnection = { request: () => SqlRequest };

function parseShipmentStatus(value: unknown): ShipmentStatus {
  if (value === "PREPARING" || value === "IN_TRANSIT" || value === "DELIVERED") {
    return value;
  }
  throw new Error("Unknown shipment status in record");
}

type ShipmentReaderDependencies = Readonly<{ connection: SqlConnection }>;

export const createShipmentStatusReader = ({ connection }: ShipmentReaderDependencies): ShipmentStatusReader => ({
  findStatus: async (id) => {
    const result = await connection.request()
      .input("id", id)
      .query("SELECT status FROM shipments WHERE id = @id");

    const row = result.recordset[0];
    if (!row) return null;
    return parseShipmentStatus(row.status);
  },
});
```

Si existe un segundo adaptador, ejecuta las mismas pruebas de contrato para ambos. Mantén las consultas, el formato de los registros y los detalles de transacción dentro de cada implementación.

## Qué comprobar en el proyecto real

- Si el almacenamiento ofrece transacciones o escrituras condicionales, verifica cómo evita que dos operaciones sobrescriban la misma versión del agregado.
- Si ya usa DynamoDB, conserva las claves de partición y ordenación, índices secundarios y expresiones condicionales dentro del adaptador.
- Si ya usa SQL, parametriza los datos de entrada. Prueba tanto la lectura como la escritura y comprueba que las migraciones pertenecen al [backend propietario](packages-and-migrations.md).
- Si el encargo se limita a diseñar el dominio, deja estas decisiones pendientes sin bloquear el trabajo.
