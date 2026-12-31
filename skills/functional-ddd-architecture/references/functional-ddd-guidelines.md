# DDD funcional en TypeScript

## Cómo representar el dominio

- Un **objeto de valor** se reconoce por su contenido. Valídalo al crearlo. Una cantidad y un importe pueden ser números y tener reglas distintas.
- Una **entidad** conserva su identidad aunque cambien sus atributos. Usa un identificador propio y define las relaciones por identidad cuando no deban cambiar juntas.
- Un **agregado** protege las reglas que deben cumplirse al terminar cada operación. Consulta [cómo delimitarlo](aggregate-design.md) antes de añadirle colecciones.
- Un **servicio de dominio** expresa una regla que abarca varios valores y carece de un dueño natural. Por ejemplo, calcular una tarifa a partir de las dimensiones de un paquete y su zona de destino.

En una reserva, la identidad de la reserva perdura al cambiar la fecha. Dos intervalos con los mismos extremos y la misma convención de límites son equivalentes aunque se hayan construido por separado. Una política de solapamiento puede ser una función pura sobre intervalos. Si la regla depende del estado de una reserva concreta, empieza por su operación de dominio.

Compara los objetos de valor por sus componentes significativos. Normaliza solo cuando el negocio considere equivalentes ambas formas. En importes especifica moneda, precisión y redondeo. En plazos acuerda zona horaria y si el límite es inclusivo. Comprueba los casos justo antes, en el límite y justo después.

## Valores válidos y errores esperados

Declara el conjunto de errores esperados de cada operación. Usa `Result<T, E>` para distinguir éxito y rechazo con tipos que TypeScript pueda acotar. Reutiliza el equivalente del proyecto. Si no existe, basta esta implementación sin dependencias en `src/shared/core/`. Los códigos y reglas de cada negocio permanecen en su módulo.

`src/shared/core/brand.ts`

```ts
export type Brand<T, Name extends string> = T & { readonly __brand: Name };
```

`src/shared/core/result.ts`

```ts
export type Result<T, E> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; error: E }>;

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
```

`src/shared/core/index.ts`

```ts
export type { Brand } from "./brand";
export { err, ok, type Result } from "./result";
```

Comprueba `result.ok` antes de leer `value` o `error`. Usa códigos literales cuando baste con identificar el caso. Si el consumidor necesita datos para reaccionar, usa una unión discriminada con los campos propios de cada variante, como el identificador de un intento de cobro incierto. Evita catálogos globales de errores y mensajes de interfaz en el dominio.

El objeto de valor usa el alias `@/shared/core` para acceder a la entrada pura `src/shared/core/index.ts`. Si varias aplicaciones usan estas primitivas a través de un paquete, importa la entrada pública de ese paquete, por ejemplo `@platform/shared-core`.

`src/modules/orders/domain/value-objects/quantity.vo.ts`

```ts
import { err, ok, type Brand, type Result } from "@/shared/core";

export type Quantity = Brand<number, "Quantity">;

function isQuantity(value: number): value is Quantity {
  return Number.isSafeInteger(value) && value > 0;
}

export function createQuantity(value: number): Result<Quantity, "INVALID_QUANTITY"> {
  if (!isQuantity(value)) return err("INVALID_QUANTITY");
  return ok(value);
}
```

En este negocio solo se compran unidades enteras positivas. La marca distingue una cantidad ya validada de un número cualquiera. Si una operación calcula otra cantidad, su resultado debe satisfacer de nuevo la regla. Usa marcas cuando eviten confusiones reales, por ejemplo entre un identificador de pedido y otro de cliente.

Consulta el ejemplo de [identificadores de mensaje, agente y organización](execution-context.md#identificadores-con-significado) para aplicar marcas en un módulo y comprobar el ámbito de acceso.

Trata mensajes, peticiones y registros externos como `unknown` hasta comprobar su forma en el adaptador. Si existe un esquema de ejecución, deriva de él los tipos de entrada. Una vez comprobado que la cantidad es numérica, la fábrica decide si el valor es admisible. Evita `as Order` y los predicados que prometen más de lo que verifican. Una marca se pierde al serializar.

## Entidades e inmutabilidad

`Readonly` protege las propiedades directas durante la comprobación de tipos. Marca también los elementos y las colecciones anidadas que deban ser inmutables. Si conservas una lista que otra parte puede modificar, copia los datos al cruzar el límite.

`src/modules/customers/domain/aggregates/customer/customer.aggregate.ts`

```ts
type Email = Readonly<{
  address: string;
  verifiedAt?: string;
}>;

type Customer = Readonly<{
  id: string;
  emails: readonly Email[];
}>;
```

Para una actualización local sencilla, basta una copia con los campos que cambian. Da nombre a una operación cuando valida una regla, coordina varios cambios o produce un evento. Evita crear una función por propiedad.

## Estados y transiciones

Expresa en los tipos qué datos existen en cada estado. Si todo pago aprobado necesita un identificador de autorización, exige ese dato únicamente en la variante que lo usa.

`src/modules/payments/domain/aggregates/payment/payment-status.ts`

```ts
export type PaymentStatus =
  | Readonly<{ status: "PENDING" }>
  | Readonly<{ status: "APPROVED"; authorization: string }>
  | Readonly<{ status: "REJECTED"; reason: string }>;
```

Una transición pura recibe la información que necesita. Si depende del tiempo, recibe el instante como argumento. Si genera un evento, devuélvelo junto con el nuevo estado. La publicación es un efecto que coordina la aplicación.

Usa un `switch` exhaustivo cuando cada variante exija una decisión distinta. En la rama residual, asigna la variante a `never` para que añadir un estado obligue a revisar la operación. Por ejemplo, esta función solo acepta estados ya validados.

`src/modules/payments/domain/aggregates/payment/describe-payment.ts`

```ts
import type { PaymentStatus } from "./payment-status";

function describePayment(payment: PaymentStatus): string {
  switch (payment.status) {
    case "PENDING": return "Awaiting authorization";
    case "APPROVED": return "Authorization " + payment.authorization;
    case "REJECTED": return payment.reason;
    default: {
      const unreachable: never = payment;
      return unreachable;
    }
  }
}
```

En el adaptador trata explícitamente cualquier código externo desconocido antes de construir la unión.

## Decisiones que se pueden componer

Da nombre a las políticas que el negocio usa por separado. Si «cumple el cupo» y «puede renovar» tienen motivos de rechazo distintos, conserva esos motivos al combinarlas. Usa un predicado cuando baste un sí o un no. Introduce una especificación reutilizable solo si la misma condición tiene varios consumidores con idéntico significado.

Una función de dominio puede combinar valores de distintas fuentes que la aplicación ya haya obtenido. Recibe únicamente los datos relevantes. Si el valor de una cotización puede cambiar antes de guardar, incluye su versión o vigencia en la decisión y define cómo detectar que dejó de ser válida.

## Modo estricto reforzado

En ejemplos y proyectos nuevos, combina estas tres opciones dentro de `compilerOptions`. Conserva el resto de la configuración del proyecto.

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true
  }
}
```

| Opción | Efecto al programar |
| --- | --- |
| `strict` | Activa las comprobaciones estrictas de base. Conserva `strictNullChecks` activo para distinguir la ausencia de un valor. |
| `noUncheckedIndexedAccess` | Al leer un índice de un arreglo o una clave que podría faltar en un diccionario, el tipo incluye `undefined`. Un índice conocido de una tupla conserva su garantía. |
| `exactOptionalPropertyTypes` | Con `limit?: number`, se puede omitir la propiedad. Si se envía, debe ser un número. Escribir `limit: undefined` exige que el contrato admita ese valor explícitamente. |

Las dos últimas opciones se activan por separado. El compilador comprueba el código antes de ejecutarlo. Los datos externos siguen necesitando validación al entrar.

`application/queries/list-orders/order-filters.ts`

```ts
type OrderFilters = Readonly<{ limit?: number }>;

export function buildOrderFilters(limit: number | undefined): OrderFilters {
  if (limit === undefined) return {};
  return { limit };
}

export function firstOrderId(orderIds: readonly string[]): string | undefined {
  return orderIds[0];
}
```

Al leer `filters.limit`, el resultado puede seguir siendo `undefined` porque la propiedad puede faltar. En una actualización parcial, acuerda qué significa omitir un campo y cómo se pide borrarlo. Si se necesita un valor explícito para borrarlo, represéntalo en el contrato. Evita añadir `| undefined` a todas las propiedades para silenciar errores.

Si la operación necesita al menos un elemento, valida la colección y expresa la garantía con una tupla como `readonly [OrderItem, ...OrderItem[]]`. Si puede estar vacía, maneja la ausencia según la regla del caso de uso. Evita forzar `orderIds[0]!` o inventar un valor predeterminado.

## Casos de uso legibles

Construye el caso de uso con una [fábrica que recibe un objeto de dependencias de solo lectura y declara el contrato de la operación](architecture-principles.md#dependencias-y-contratos-de-retorno). Para trabajo asíncrono con rechazos previstos, devuelve `Promise<Result<T, E>>`. Si una operación no tiene errores esperados, puede devolver su valor directamente. Una búsqueda puede devolver `null` cuando la ausencia sea normal. El caso de uso decide si esa ausencia representa `err("ORDER_NOT_FOUND")`.

Propaga las excepciones inesperadas hasta el límite que pueda gestionarlas. Captura una causa de tipo `unknown` solo cuando puedas reconocer un fallo concreto, recuperar la operación o añadir contexto preservando la causa. Evita deducir el tipo de fallo por el texto del mensaje.

Usa `if` y retornos tempranos cuando haya varias salidas. Puedes reasignar una variable local del flujo si ayuda a leerlo. Evita modificar el objeto de dominio recibido. El [ejemplo de confirmación de pedidos](code-examples.md) muestra dónde termina la regla y dónde empieza la coordinación.

Si un marco de trabajo, un SDK o una integración exige una clase, explica el requisito y limita esa clase al adaptador o a la composición de dependencias.
