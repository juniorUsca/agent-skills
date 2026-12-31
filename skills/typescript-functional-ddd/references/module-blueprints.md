# Estructura del backend y sus módulos

Usa los siguientes árboles como ejemplos de distribución. Conserva las tres capas, el archivo de composición y la entrada pública de cada módulo. Añade repositorios, eventos y servicios de dominio cuando exista una operación que los necesite. Nombra los módulos por responsabilidades de negocio. Un proveedor o un canal de entrada por sí solo suele corresponder a un adaptador.

## Idioma y nomenclatura

Documenta la regla en español y usa el mismo término en inglés a lo largo del código. Por ejemplo, «confirmar un pedido» se reconoce en la carpeta `confirm-order/`, la fábrica `createConfirmOrderCommand`, la operación `orders.commands.confirmOrder` y el hecho `OrderConfirmed`.

| Elemento | Convención | Ejemplos |
| --- | --- | --- |
| Carpetas | `kebab-case` | `orders/`, `confirm-order/` |
| Archivos TypeScript | Nombre en `kebab-case` y sufijo según su responsabilidad | `order-item.entity.ts`, `confirm-order.command.ts`, `confirm-order.test.ts` |
| Funciones y variables | `camelCase` | `createOrdersModule`, `getOrderStatus`, `orderId` |
| Tipos | `PascalCase` | `OrderId`, `ConfirmedOrder`, `OrderRepository` |
| Constantes globales | `UPPER_SNAKE_CASE` | `MAX_ORDER_ITEMS` |

Mantén los nombres convencionales de los puntos de entrada, como `index.ts` y `main.ts`. Una variable local declarada con `const` sigue en `camelCase`. Escribe en inglés los nombres de las pruebas y los mensajes de diagnóstico del código. Los textos que ve el usuario siguen el idioma del producto.

Al integrar un sistema existente, conserva sus campos, valores y códigos publicados. Traduce en el adaptador cuando el vocabulario externo difiera del modelo local. Evita renombrar una API o una migración ya aplicada por una preferencia de estilo.

## Alias y rutas relativas

Usa alias para las entradas estables del backend y rutas relativas directas dentro de cada módulo. Elige la ruta según quién sea el propietario de la dependencia.

| Desde dónde | Qué importar | Ruta del ejemplo |
| --- | --- | --- |
| Cualquier capa que necesite una primitiva pura | `Result`, `ok` o `err` | `@/shared/core` |
| Arranque del backend | Fábrica pública de Pedidos | `@/modules/orders` |
| Adaptador que recibe un evento | Contrato local de integración | `@/contracts` |
| Prueba de la raíz de pedidos | Transición del mismo agregado | `./order.transitions` |
| Operación que usa una biblioteca del monorepo | Entrada pública del paquete | `@platform/shared-core` |

Cada backend resuelve sus propios alias. Si el proyecto ya usa otro prefijo, conserva el suyo. Para un backend nuevo con `tsconfig.json` junto a `src/`, se pueden añadir estas entradas a `compilerOptions.paths` junto con el [modo estricto reforzado](functional-ddd-guidelines.md#modo-estricto-reforzado). Omite las que no necesites.

```json
{
  "compilerOptions": {
    "paths": {
      "@/shared/core": ["./src/shared/core/index.ts"],
      "@/modules/*": ["./src/modules/*/index.ts"],
      "@/contracts": ["./src/contracts/index.ts"]
    }
  }
}
```

- Desde otro módulo, utiliza solo la API pública. Un alias hacia un archivo privado rompe el límite igual que una ruta relativa. La composición puede inyectar una operación pública sin que el consumidor importe la fábrica del otro módulo.
- Dentro del módulo, importa el archivo que define el símbolo. Evita pasar por el propio `index.ts` para acceder a implementaciones internas. Una prueba que ejercita la API pública sí puede entrar por `index.ts`.
- `paths` orienta a TypeScript al resolver nombres. Por sí solo conserva los alias en el JavaScript emitido. Configura la resolución con las herramientas que ya usa el proyecto y ejecuta una prueba desde la entrada real del backend. Si el entorno carece de soporte, usa una ruta relativa válida o una entrada de paquete que el entorno resuelva.
- En un monorepo, evita que un alias local apunte al código fuente de otra aplicación. Si el contrato pertenece a un paquete, importa su nombre público como `@platform/contracts`. Verifica la [configuración efectiva por aplicación](monorepo-structure.md#configuración-efectiva-de-typescript).

## Backend independiente

Un backend puede tener varios módulos dentro de una sola aplicación. En `src/main.ts` conecta los recursos compartidos y las instancias de los módulos. Cada módulo compone sus dependencias internas en su propio archivo `*.module.ts`. Separa las utilidades técnicas puras de las que acceden al entorno y conserva cada regla en el módulo que la aplica.

```txt
commerce-api/
├── package.json
├── tsconfig.json
└── src/
    ├── main.ts
    ├── contracts/
    │   └── index.ts
    ├── shared/
    │   ├── core/
    │   │   ├── brand.ts
    │   │   ├── result.ts
    │   │   ├── pagination.ts
    │   │   └── index.ts
    │   └── infrastructure/
    │       ├── config/
    │       ├── database/
    │       ├── logger/
    │       └── messaging/
    └── modules/
        ├── orders/
        │   ├── domain/
        │   ├── application/
        │   ├── infrastructure/
        │   │   ├── inbound/
        │   │   └── outbound/
        │   ├── orders.module.ts
        │   └── index.ts
        └── inventory/
            ├── domain/
            ├── application/
            ├── infrastructure/
            │   ├── inbound/
            │   └── outbound/
            ├── inventory.module.ts
            └── index.ts
```

El árbol muestra ubicaciones posibles. Crea únicamente los componentes que el proyecto reutilice. Por ejemplo, `shared/infrastructure/database/` puede gestionar conexiones si ya existe un almacenamiento compartido. El adaptador del repositorio de pedidos y su mapeador siguen en `orders/infrastructure/outbound/persistence/order/`.

Pedidos e Inventario son los módulos de esta tienda. Usa el vocabulario del proyecto para nombrar los tuyos. El backend resuelve sus dependencias internas desde su propio árbol de código.

Si Pedidos necesita reservar unidades de Inventario dentro del mismo proceso, define `orders/application/ports/gateways/inventory.gateway.ts` y conecta `orders/infrastructure/outbound/gateways/inventory/inventory.gateway.adapter.ts` a la operación pública de Inventario. Este adaptador local puede funcionar sin un cliente de red.

## Backend dentro de un monorepo

En esta tienda se despliegan comercio y pagos por separado. Cada aplicación tiene su propio `src/main.ts`. Los módulos mantienen la misma estructura interna que en el backend independiente.

```txt
apps/
├── backend-commerce/
│   ├── package.json
│   └── src/
│       ├── main.ts
│       ├── shared/
│       │   ├── core/
│       │   └── infrastructure/
│       │       └── config/
│       └── modules/
│           ├── customers/
│           ├── catalog/
│           ├── orders/
│           ├── inventory/
│           └── notifications/
└── backend-payments/
    ├── package.json
    └── src/
        ├── main.ts
        └── modules/
            ├── payments/
            ├── refunds/
            └── settlements/
```

La separación de `shared/core/` y `shared/infrastructure/` también se aplica dentro de cada backend de un monorepo. Si una utilidad solo se usa en un módulo, mantenla allí. Si se reutiliza entre aplicaciones, evalúa una [biblioteca técnica compartida](packages-and-migrations.md) y evita duplicar su implementación localmente.

## Organización de la aplicación

Crea una carpeta por operación dentro de `application/commands/` o `application/queries/`. Usa `<action>.command.ts` o `<action>.query.ts` junto con `<action>.test.ts`. Crea solo los directorios que tengan operaciones. El [criterio de clasificación](architecture-principles.md) depende de los efectos de negocio.

Mantén los tipos de entrada y salida pequeños en la implementación. Si su tamaño o reutilización lo justifican, extrae `<action>.input.ts` o `<action>.output.ts` en la misma carpeta. Conserva el formato HTTP, los registros persistidos y los mensajes de proveedores en los adaptadores. Agrupa los [puertos por responsabilidad](architecture-principles.md) en `application/ports/` del módulo consumidor. Usa los sufijos `.repository.ts`, `.reader.ts`, `.gateway.ts` y `.publisher.ts`. La existencia de un contrato no obliga a crear una implementación por archivo. Un mismo adaptador puede satisfacer varios puertos.

## Organización de infraestructura

Usa `inbound/` para los adaptadores que inician un caso de uso y `outbound/` para los que implementan sus puertos. Crea las carpetas a medida que haya adaptadores. Una tarea programada que inicia una operación vive en `inbound/jobs/<action>/`. Si la operación publica un mensaje, su publicador vive en `outbound/publishers/<family>/`. Consulta los [criterios y el ejemplo HTTP](infrastructure-adapters.md).

Dentro de `infrastructure/inbound/http/`, agrupa por operación. Usa `<action>/<action>.controller.ts` y `<action>/<action>.test.ts`. Añade `<action>/<action>.schema.ts` cuando la entrada requiera un esquema propio. Mantén `<resource>.routes.ts` junto a las carpetas de las operaciones para registrar los métodos y las rutas del recurso.

Dentro de `infrastructure/inbound/consumers/`, agrupa por evento de integración en `kebab-case`. Coloca `<event>.consumer.ts` y `<event>.test.ts` juntos. Añade `<event>.schema.ts` y `<event>.mapper.ts` cuando requieras validación o traducción propias. Consulta el [ejemplo de recepción de un pago aprobado](event-consumers.md).

Agrupa los [webhooks por proveedor](infrastructure-adapters.md#webhooks-y-tareas-programadas) en `inbound/webhooks/<provider>/`. Si llegan varios tipos de evento, separa sus manejadores por evento dentro del proveedor. Cada tarea programada reúne su adaptador y sus pruebas en `inbound/jobs/<action>/`.

Dentro de `infrastructure/outbound/persistence/`, usa el mismo nombre de carpeta que en `domain/aggregates/`. Reúne por raíz los adaptadores del repositorio y de lectura, los mapeadores y sus pruebas. Para las lecturas de distintos tipos de agregado, consulta el [ejemplo de pedidos y devoluciones](persistence-options.md#persistencia-por-agregado).

Dentro de `infrastructure/outbound/gateways/`, crea una carpeta por integración. Usa un nombre que identifique la capacidad o el sistema con el que se comunica el consumidor. Consulta [qué archivos necesita cada pasarela](infrastructure-adapters.md#pasarelas-por-integración).

Dentro de `infrastructure/outbound/publishers/`, crea una carpeta por [familia de eventos](event-publishers.md) con destino y garantías de entrega comunes. El puerto sigue en `application/ports/publishers/`. Conserva un contrato por evento y añade un mapeador solo cuando debas traducir el mensaje.

## Pedidos

El módulo de pedidos controla los artículos y el ciclo de vida del pedido. Para cobrar una compra usa un puerto. En este ejemplo, Pedidos llama a Pagos por HTTP y a Inventario dentro del mismo proceso. El árbol parte de `src/modules/` del backend propietario en cualquiera de las dos estructuras.

```txt
orders/
├── domain/
│   ├── aggregates/
│   │   └── order/
│   │       ├── order.aggregate.ts
│   │       ├── order.factory.ts
│   │       ├── order.transitions.ts
│   │       ├── order-item.entity.ts
│   │       ├── order.errors.ts
│   │       ├── order.events.ts
│   │       └── order.test.ts
│   ├── value-objects/
│   │   ├── order-id.vo.ts
│   │   ├── money.vo.ts
│   │   └── quantity.vo.ts
│   └── policies/order-pricing.policy.ts
├── application/
│   ├── commands/
│   │   ├── create-order/
│   │   │   ├── create-order.command.ts
│   │   │   └── create-order.test.ts
│   │   ├── pay-order/
│   │   │   ├── pay-order.command.ts
│   │   │   └── pay-order.test.ts
│   │   ├── confirm-order/
│   │   │   ├── confirm-order.command.ts
│   │   │   └── confirm-order.test.ts
│   │   └── record-payment-approval/
│   │       ├── record-payment-approval.command.ts
│   │       └── record-payment-approval.test.ts
│   ├── queries/
│   │   └── get-order-status/
│   │       ├── get-order-status.query.ts
│   │       └── get-order-status.test.ts
│   └── ports/
│       ├── repositories/
│       │   └── order.repository.ts
│       ├── readers/
│       │   └── order-status.reader.ts
│       ├── gateways/
│       │   ├── payment.gateway.ts
│       │   └── inventory.gateway.ts
│       └── publishers/
│           └── order-events.publisher.ts
├── infrastructure/
│   ├── inbound/
│   │   ├── http/
│   │   │   ├── order.routes.ts
│   │   │   ├── create-order/
│   │   │   │   ├── create-order.controller.ts
│   │   │   │   ├── create-order.schema.ts
│   │   │   │   └── create-order.test.ts
│   │   │   ├── confirm-order/
│   │   │   │   ├── confirm-order.controller.ts
│   │   │   │   ├── confirm-order.schema.ts
│   │   │   │   └── confirm-order.test.ts
│   │   │   └── get-order-status/
│   │   │       ├── get-order-status.controller.ts
│   │   │       ├── get-order-status.schema.ts
│   │   │       └── get-order-status.test.ts
│   │   └── consumers/
│   │       └── payment-approved/
│   │           ├── payment-approved.consumer.ts
│   │           ├── payment-approved.schema.ts
│   │           ├── payment-approved.mapper.ts
│   │           └── payment-approved.test.ts
│   └── outbound/
│       ├── persistence/
│       │   └── order/
│       │       ├── order.repository.adapter.ts
│       │       ├── order-status.reader.adapter.ts
│       │       ├── order-record.mapper.ts
│       │       ├── order.repository.test.ts
│       │       └── order-status.reader.test.ts
│       ├── gateways/
│       │   ├── payment/
│       │   │   ├── payment.gateway.adapter.ts
│       │   │   ├── payment.client.ts
│       │   │   ├── payment.schema.ts
│       │   │   ├── payment.mapper.ts
│       │   │   └── payment.gateway.test.ts
│       │   └── inventory/
│       │       ├── inventory.gateway.adapter.ts
│       │       └── inventory.gateway.test.ts
│       └── publishers/
│           └── order-events/
│               ├── order-events.publisher.adapter.ts
│               ├── order-events.publisher.test.ts
│               └── order-confirmed.mapper.ts
├── orders.module.ts
└── index.ts
```

Los tres endpoints de `order.routes.ts` corresponden a dos comandos y una consulta. El comando `pay-order/` solicita el cobro. Al recibir `PaymentApproved`, el consumidor invoca `record-payment-approval/` para registrar el resultado sin volver a cobrar. Publica por HTTP solo las operaciones que requiera el contrato.

En este ejemplo, `order-item.entity.ts` vive con el pedido porque la raíz decide si se puede editar una línea. Otra raíz del módulo tendría su propia carpeta junto a `order/`. Consulta el [diseño de agregados](aggregate-design.md) para distinguir las reglas exclusivas de los conceptos compartidos dentro del módulo.

Este árbol ilustra un módulo que también comunica hechos a otros contextos. En el [ejemplo de confirmación](code-examples.md) basta con el repositorio y el lector porque el hecho se registra internamente. Omite `publishers/` si no hay eventos de integración que entregar.

Los archivos de persistencia ilustran dónde conectar un almacenamiento existente. Si solo necesitas el contrato, declara el puerto en aplicación y deja pendiente el adaptador concreto.

## Pagos

Pagos puede recibir solicitudes de varios canales. Los adaptadores traducen cada formato externo al mismo comando. El agregado protege las transiciones válidas. Pagos se comunica con su proveedor mediante `gateways/payment-provider/`. Los detalles del proveedor permanecen en Pagos y la pasarela `gateways/payment/` de Pedidos solo conoce el contrato público de Pagos.

```txt
payments/
├── domain/
│   ├── aggregates/
│   │   └── payment/
│   │       ├── payment.aggregate.ts
│   │       ├── payment.factory.ts
│   │       ├── payment.transitions.ts
│   │       ├── payment-attempt.entity.ts
│   │       ├── payment.errors.ts
│   │       ├── payment.events.ts
│   │       └── payment.test.ts
│   └── value-objects/payment-id.vo.ts
├── application/
│   ├── commands/
│   │   ├── create-payment/
│   │   │   ├── create-payment.command.ts
│   │   │   └── create-payment.test.ts
│   │   ├── reject-payment/
│   │   │   ├── reject-payment.command.ts
│   │   │   └── reject-payment.test.ts
│   │   ├── confirm-payment/
│   │   │   ├── confirm-payment.command.ts
│   │   │   └── confirm-payment.test.ts
│   │   └── dispatch-payment-events/
│   │       ├── dispatch-payment-events.command.ts
│   │       └── dispatch-payment-events.test.ts
│   ├── queries/
│   │   └── get-payment-status/
│   │       ├── get-payment-status.query.ts
│   │       └── get-payment-status.test.ts
│   └── ports/
│       ├── repositories/
│       │   ├── payment.repository.ts
│       │   └── payment-outbox.repository.ts
│       ├── readers/
│       │   └── payment-status.reader.ts
│       ├── gateways/
│       │   └── payment-provider.gateway.ts
│       └── publishers/
│           └── payment-events.publisher.ts
├── infrastructure/
│   ├── inbound/
│   │   ├── http/
│   │   │   ├── payment.routes.ts
│   │   │   ├── create-payment/
│   │   │   │   ├── create-payment.controller.ts
│   │   │   │   ├── create-payment.schema.ts
│   │   │   │   └── create-payment.test.ts
│   │   │   └── get-payment-status/
│   │   │       ├── get-payment-status.controller.ts
│   │   │       ├── get-payment-status.schema.ts
│   │   │       └── get-payment-status.test.ts
│   │   ├── webhooks/
│   │   │   └── payment-provider/
│   │   │       ├── payment-provider.webhook.ts
│   │   │       ├── payment-provider.schema.ts
│   │   │       └── payment-provider.test.ts
│   │   └── jobs/
│   │       └── dispatch-payment-events/
│   │           ├── dispatch-payment-events.job.ts
│   │           └── dispatch-payment-events.test.ts
│   └── outbound/
│       ├── persistence/
│       │   └── payment/
│       │       ├── payment.repository.adapter.ts
│       │       ├── payment-outbox.repository.adapter.ts
│       │       ├── payment-status.reader.adapter.ts
│       │       ├── payment-record.mapper.ts
│       │       ├── payment.repository.test.ts
│       │       └── payment-status.reader.test.ts
│       ├── gateways/
│       │   └── payment-provider/
│       │       ├── payment-provider.gateway.adapter.ts
│       │       ├── payment-provider.client.ts
│       │       ├── payment-provider.schema.ts
│       │       ├── payment-provider.mapper.ts
│       │       └── payment-provider.gateway.test.ts
│       └── publishers/
│           └── payment-events/
│               ├── payment-events.publisher.adapter.ts
│               ├── payment-events.publisher.test.ts
│               ├── payment-approved.mapper.ts
│               └── payment-rejected.mapper.ts
├── payments.module.ts
└── index.ts
```

Aquí una tarea activa la entrega de mensajes pendientes. Si el proyecto ya usa otro mecanismo de entrega fiable, conserva ese mecanismo y omite la tarea. El webhook recibe una notificación externa en Pagos. El consumidor de Pedidos recibe el evento público que Pagos decide emitir tras validar el cambio.

## Aplicación a otros módulos

| Módulo | Dominio | Aplicación | Infraestructura |
| --- | --- | --- | --- |
| Inventario | Existencias y reglas de reserva | Reservar o liberar unidades | Adaptador de inventario y consumidor de eventos |
| Notificaciones | Canales permitidos y plantillas válidas | Enviar una confirmación | Proveedor de correo y consumidor de eventos |

## Entrada pública y composición

El nombre de la carpeta del módulo determina el del archivo de composición. En `orders/` usa `orders.module.ts` y en `payments/` usa `payments.module.ts`. El único punto de entrada de cada módulo es `index.ts`. Exporta la fábrica y los tipos públicos de manera explícita. Las fábricas de operaciones, los puertos internos, los agregados y los adaptadores se mantienen privados.

Al iniciar el backend, importa `createOrdersModule` desde `@/modules/orders`. La instancia separa las operaciones bajo `orders.commands` y `orders.queries`. Expón solo las operaciones necesarias para el contrato. Si hoy solo hay consultas, deja fuera el grupo de comandos hasta que haya una operación que lo justifique.

Sigue el [ejemplo de composición y consumo](code-examples.md) para conectar ambos grupos sin exponer el almacenamiento.
