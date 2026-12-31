# Diseño de agregados

## Empieza por una regla comprobable

En este ejemplo, un pedido solo admite cambios mientras está en borrador. Para confirmar el pedido debe existir al menos una línea. Esas reglas explican por qué el pedido controla los cambios de sus líneas.

Antes de incorporar otra entidad al agregado, decide qué tendría que comprobar la raíz y qué ocurriría si ambas se actualizaran por separado. Un pago puede tener su propio ciclo de vida aunque esté asociado a un pedido. En ese caso, el pedido mantiene la referencia necesaria y recibe el resultado por un contrato.

## Busca el límite de consistencia más pequeño

1. Escribe la invariante con un caso que la rompa. Enumera todas las operaciones capaces de infringirla, incluidas las administrativas y las importaciones.
2. Identifica la raíz que autoriza esas operaciones. Mantén dentro del agregado las entidades y los valores necesarios para decidir en una misma escritura. Expón intenciones explícitas a través de la raíz.
3. Prueba a separar los datos que tienen otro ciclo de vida. Referencia otras raíces por identidad. Si el negocio necesita conservar el precio aceptado, guarda ese valor histórico en el pedido aunque cambie el catálogo.
4. Simula dos escrituras que parten del mismo estado. Si ambas podrían romper la regla, identifica qué escritura condicional, restricción o transacción evita el resultado. Una lectura previa de disponibilidad por sí sola deja una carrera.

Empieza con una raíz por operación atómica. Si dos raíces tienen que cambiar siempre juntas, revisa el límite y la regla antes de coordinarlas. Cuando el negocio permita una demora, modela el estado pendiente, quién lo resuelve y qué sucede al expirar. Si exige consistencia inmediata, conserva esa garantía y documenta la coordinación necesaria.

## Escritura concurrente

Lee el estado junto con su versión. Al guardar, comprueba y avanza la versión en la misma operación. Todas las rutas que modifican el mismo agregado deben participar. Evita validar la versión con una consulta y guardar más tarde sin condición.

Si una edición compite con una confirmación, solo la primera escritura con la versión esperada puede tener éxito. Tras un conflicto, descarta el cambio y sus eventos. Vuelve a decidir con el estado actual solo si la intención sigue siendo válida y repetir la operación es seguro. Para una confirmación de precio, el usuario puede tener que aceptar el importe nuevo.

La versión de una raíz existente tampoco protege una regla global como la unicidad de un código entre altas concurrentes. Reserva esa clave o aplica una restricción atómica en el propietario y traduce la colisión al resultado que corresponda.

## Una carpeta por agregado

Usa `domain/aggregates/<aggregate>/` dentro del módulo propietario. Agrupa lo que cambia al modificar las reglas de esa raíz. Si un módulo tiene varias raíces, dales carpetas hermanas. Una entidad que solo cambia bajo el control de la raíz se queda junto a ella.

En `domain/aggregates/order/` el ejemplo de pedidos distribuye estas responsabilidades.

| Archivo | Responsabilidad |
| --- | --- |
| `order.aggregate.ts` | Identidad, estados válidos y condiciones que comparten las operaciones de la raíz |
| `order.factory.ts` | Validar la creación y reconstruir el estado previamente guardado |
| `order.transitions.ts` | Ejecutar acciones de negocio y devolver el resultado de cada cambio |
| `order-item.entity.ts` | Representar la línea cuya identidad y cambios controla el pedido |
| `order.errors.ts` | Nombrar los rechazos del agregado y distinguir los de cada operación |
| `order.events.ts` | Describir los hechos de negocio que produce el pedido |
| `order.test.ts` | Comprobar las reglas de la raíz sin depender de adaptadores |

Crea los archivos que tengan contenido. Si el agregado carece de entidades hijas o eventos, omite esos archivos. Mantén una regla exclusiva dentro del agregado. Si varias raíces del mismo módulo comparten un objeto de valor o una política con idéntico significado, pueden usar `domain/value-objects/` o `domain/policies/`.

Conserva los errores de coordinación en aplicación y la traducción de eventos externos en los adaptadores. Si otro agregado necesita información, evita que importe las entidades hijas de su vecino o las modifique. Usa la identidad de la raíz y pasa los datos necesarios a la decisión.

Al crear, aplica las reglas de alta y produce los eventos que correspondan. Al reconstruir, valida el estado persistido sin volver a anunciar el alta. La traducción desde filas o documentos pertenece al adaptador.

Comparte las invariantes de estado entre creación y reconstrucción. Las condiciones que solo afectaban al alta, como una promoción vigente aquel día, pueden haber cambiado. Si hay formatos históricos, tradúcelos antes de reconstruir. Si un dato sigue siendo incompatible, informa del fallo y evita reemplazarlo por un valor inventado. Cuando el proyecto guarda una secuencia de eventos, aplica los hechos históricos en orden sin repetir decisiones, efectos ni notificaciones.

## Entidades hijas

La raíz recibe la intención de cambiar una línea. Primero comprueba el estado del pedido y la existencia de la línea. Solo entonces crea la nueva versión. El siguiente fragmento amplía las transiciones de `domain/aggregates/order/` y usa los tipos del [ejemplo de pedidos](code-examples.md).

`domain/aggregates/order/remove-order-item.transition.ts`

```ts
import { err, ok, type Result } from "@/shared/core";
import type { DraftOrder, Order } from "./order.aggregate";

export function removeOrderItem(
  order: Order,
  itemId: string,
): Result<DraftOrder, "ORDER_CLOSED" | "ITEM_NOT_FOUND"> {
  if (order.status !== "DRAFT") return err("ORDER_CLOSED");

  const items = order.items.filter((item) => item.id !== itemId);
  if (items.length === order.items.length) return err("ITEM_NOT_FOUND");

  return ok({ ...order, items });
}
```

Aquí un borrador puede quedar vacío. La operación de confirmar vuelve a comprobar que tenga líneas. Si el negocio exigiera conservar al menos una en todo momento, la operación de quitar también tendría que proteger esa regla.

## Colecciones grandes

Si un archivo contiene millones de filas, permite consultar su estado sin recorrer su contenido. Mantén en el agregado los datos necesarios para decidir si puede iniciar o terminar el procesamiento.

`src/modules/imports/domain/aggregates/import-file/import-file.aggregate.ts`

```ts
type ImportFile = Readonly<{
  id: string;
  status: "RECEIVED" | "PROCESSING" | "COMPLETED";
  totalRows: number;
  validRows: number;
  invalidRows: number;
}>;
```

Separa la lectura por lotes en `application/ports/readers/file-rows.reader.ts` y la escritura de resultados en `application/ports/repositories/file-validation.repository.ts`. Inyecta ambos puertos y la regla de validación en la fábrica. Invoca el comando con `validateFile({ fileId })`. Un consumidor que solo necesita recorrer las filas puede recibir únicamente el lector.

`src/modules/imports/application/commands/validate-file/validate-file.command.ts`

```ts
type FileRow = Readonly<{ id: string; content: string }>;
type RowValidation = Readonly<{ id: string; valid: boolean }>;

type FileRowsReader = Readonly<{
  readBatches: (fileId: string) => AsyncIterable<readonly FileRow[]>;
}>;

type FileValidationRepository = Readonly<{
  saveBatch: (fileId: string, results: readonly RowValidation[]) => Promise<void>;
}>;

type ValidateFileInput = Readonly<{ fileId: string }>;
type ValidateFileDependencies = Readonly<{
  rows: FileRowsReader;
  validations: FileValidationRepository;
  validate: (row: FileRow) => RowValidation;
}>;

type ValidateFile = (input: ValidateFileInput) => Promise<void>;

export function createValidateFileCommand({ rows, validations, validate }: ValidateFileDependencies): ValidateFile {
  return async ({ fileId }) => {
    for await (const batch of rows.readBatches(fileId)) {
      await validations.saveBatch(fileId, batch.map(validate));
    }
  };
}
```

El adaptador resuelve el filtrado, la paginación y la escritura por lotes. El dominio valida cada fila. Si un lote puede repetirse, usa una identidad estable por archivo y fila. Confirma el avance y los resultados de forma que reanudar el trabajo no duplique los contadores ni vuelva a publicar la finalización. Evita decidir sobre toda la colección a partir de una sola página.

La prueba verifica que el comando conserva la identidad del archivo y escribe cada lote por separado.

`src/modules/imports/application/commands/validate-file/validate-file.test.ts`

```ts
import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { createValidateFileCommand } from "./validate-file.command";

test("the validation command writes a result per batch", async () => {
  const results: unknown[] = [];
  const validateFile = createValidateFileCommand({
    rows: {
      readBatches: async function* (id) {
        equal(id, "f1");
        yield [{ id: "1", content: "valid" }];
        yield [{ id: "2", content: "" }];
      },
    },
    validations: {
      saveBatch: async (id, batch) => {
        results.push([id, batch]);
      },
    },
    validate: (row) => ({ id: row.id, valid: Boolean(row.content) }),
  });
  await validateFile(Object.freeze({ fileId: "f1" }));
  deepEqual(results, [
    ["f1", [{ id: "1", valid: true }]],
    ["f1", [{ id: "2", valid: false }]],
  ]);
});
```

## Pruebas de las reglas

Prueba el estado de partida, la acción y el resultado observable. Incluye la transición permitida, cada rechazo relevante, la conservación del objeto original y la reconstrucción sin eventos nuevos. Si dos operaciones compiten, prueba también cómo el adaptador detecta un cambio de versión.
