# agent-skills

[![skills.sh](https://skills.sh/b/juniorUsca/agent-skills)](https://skills.sh/juniorUsca/agent-skills)

## Skills disponibles

| Skill | Cuándo usarla |
| --- | --- |
| [junior-mode](skills/junior-mode/SKILL.md) | Para discutir una idea, delimitar una funcionalidad o verificar un cambio con el modo de trabajo de Junior. |
| [functional-ddd-architecture](skills/functional-ddd-architecture/SKILL.md) | Para modelar, implementar y revisar dominios funcionales en TypeScript, tanto en backends independientes como en monorepos. |

## Junior Mode

Instala solo esta skill para Codex y Claude Code con Bun o pnpm. Elige uno de los dos comandos.

```bash
bunx skills add juniorUsca/agent-skills --skill junior-mode -g -a codex claude-code --symlink
```

```bash
pnpm dlx skills add juniorUsca/agent-skills --skill junior-mode -g -a codex claude-code --symlink
```

Para explorar una idea en Codex, prueba este mensaje.

```txt
$junior-mode Quiero evitar pedidos duplicados. Ayúdame a decidir qué cuenta como reintento y cómo probarlo. Solo discutamos el diseño.
```

En Claude Code usa `/junior-mode` con el mismo mensaje.

Junior Mode elige la ayuda según la tarea. Su [guía de uso](skills/junior-mode/SKILL.md) contempla [18 habilidades de Matt Pocock](skills/junior-mode/references/matt-pocock.md) y [29 habilidades funcionales de pstack](skills/junior-mode/references/pstack.md), con [24 principios de ingeniería](skills/junior-mode/references/principles.md) para decisiones concretas. Estas colecciones son opcionales y se instalan por separado. En esta selección, `tdd` pertenece a Matt y las habilidades de pstack para pruebas de regresión y explicaciones se llaman `poteto-tdd` y `poteto-teach`.

## DDD funcional con TypeScript

[functional-ddd-architecture](skills/functional-ddd-architecture/SKILL.md) define un estándar para diseñar, implementar y revisar backends TypeScript con DDD funcional. Por ejemplo, si un pedido vacío no puede confirmarse, la habilidad te ayuda a decidir qué agregado protege la regla, cómo expresar el rechazo en TypeScript y cómo comprobar que la aplicación no guarda el pedido rechazado.

La documentación está en español. El código de los ejemplos y de los proyectos nuevos usa inglés. Las [convenciones de nombres](skills/functional-ddd-architecture/references/module-blueprints.md#idioma-y-nomenclatura) respetan el vocabulario del negocio y los contratos existentes.

Los ejemplos y proyectos nuevos usan [TypeScript en modo estricto reforzado](skills/functional-ddd-architecture/references/functional-ddd-guidelines.md#modo-estricto-reforzado) con `strict`, `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`. En proyectos existentes se revisa la configuración efectiva y se recomienda una adopción gradual.

Las [importaciones](skills/functional-ddd-architecture/references/module-blueprints.md#alias-y-rutas-relativas) usan alias para utilidades compartidas y entradas públicas como `@/shared/core` y `@/modules/orders`. Para archivos cercanos del mismo módulo usan rutas relativas como `./order.transitions`. Se conserva la resolución de nombres del proyecto.

Los [errores esperados](skills/functional-ddd-architecture/references/architecture-principles.md#distingue-los-fallos-por-su-efecto) se expresan con `Result<T, E>` y los fallos inesperados se propagan como excepciones. Si el resultado de un cobro queda en duda, la aplicación recibe la identidad del intento para poder consultarlo. La habilidad reutiliza el equivalente de `Result` del proyecto o propone una implementación sin dependencias.

Cada agregado tiene su carpeta en `domain/aggregates/<aggregate>/`. La raíz, sus entidades hijas, las reglas de creación, las transiciones, los errores, los eventos y las pruebas del dominio se mantienen juntos. En cada módulo, `application/commands/` agrupa las operaciones que cambian el negocio y `application/queries/` las que solo leen datos. Ambas pueden compartir el mismo almacenamiento.

Los puertos se agrupan por responsabilidad en `application/ports/`. Los repositorios (`repositories/`) recuperan y guardan agregados, los lectores (`readers/`) devuelven proyecciones, las pasarelas (`gateways/`) conectan con otros módulos o sistemas y los publicadores (`publishers/`) entregan eventos de integración. Crea solo los grupos que necesite el módulo.

Los [adaptadores de infraestructura](skills/functional-ddd-architecture/references/infrastructure-adapters.md) se separan según quién inicia la operación. `infrastructure/inbound/` recibe solicitudes, mensajes y tareas programadas. `infrastructure/outbound/` implementa persistencia, pasarelas y publicación de eventos.

Los [endpoints HTTP](skills/functional-ddd-architecture/references/infrastructure-adapters.md#operaciones-http) se agrupan por operación. Por ejemplo, `infrastructure/inbound/http/confirm-order/` reúne el controlador, el esquema y las pruebas de confirmación. El archivo `order.routes.ts` registra las rutas del recurso en la carpeta `http/`.

La [persistencia se agrupa por agregado](skills/functional-ddd-architecture/references/persistence-options.md#persistencia-por-agregado). Por ejemplo, `infrastructure/outbound/persistence/order/` reúne la implementación del repositorio, los lectores de pedidos, los mapeadores y sus pruebas. Las lecturas que combinan distintos tipos de agregado van en `persistence/projections/`.

Los [consumidores se agrupan por evento](skills/functional-ddd-architecture/references/event-consumers.md). En `infrastructure/inbound/consumers/payment-approved/` viven el consumidor, sus pruebas y, cuando se necesitan, el esquema y el mapeador. El comando registra la aprobación de forma idempotente.

Los [publicadores se agrupan por familia de eventos](skills/functional-ddd-architecture/references/event-publishers.md). En `infrastructure/outbound/publishers/payment-events/` se publican aprobaciones y rechazos si comparten destino y garantías de entrega. Cada evento conserva su contrato. Los webhooks se agrupan por proveedor y las tareas programadas por operación.

Las [pasarelas se agrupan por integración](skills/functional-ddd-architecture/references/infrastructure-adapters.md#pasarelas-por-integración). Por ejemplo, `infrastructure/outbound/gateways/payment/` reúne el adaptador, el cliente HTTP, el esquema, el mapeador y las pruebas. Para una llamada local a Inventario pueden bastar el adaptador y sus pruebas.

Las [fábricas de módulos, casos de uso y adaptadores](skills/functional-ddd-architecture/references/architecture-principles.md#dependencias-y-contratos-de-retorno) reciben un objeto tipado de solo lectura con sus dependencias. Los contratos públicos declaran su retorno. Las funciones internas pueden aprovechar la inferencia de TypeScript.

Cada módulo conecta sus dependencias internas en un archivo como `orders.module.ts`. Su única entrada pública es `index.ts`. Desde el arranque del backend, crea la instancia con `createOrdersModule`. Cada comando y consulta recibe [un único objeto tipado e inmutable](skills/functional-ddd-architecture/references/architecture-principles.md#entrada-de-cada-operación), incluso con un solo campo, como en `orders.commands.confirmOrder({ orderId })` y `orders.queries.getOrderStatus({ orderId })`.

Cada backend separa las primitivas puras de `src/shared/core/`, como `Result` y `Brand`, de los recursos técnicos de `src/shared/infrastructure/`, como clientes de conexión y configuración. Las reglas y los objetos de valor permanecen en sus módulos.

Puedes trabajar sobre una única operación de dominio, un backend independiente o un monorepo. La habilidad respeta las herramientas del proyecto y deja la elección de base de datos en tus manos.

### Instalación por proyecto

Instala `functional-ddd-architecture` solo en los proyectos que la usen. Para Codex, ejecuta este comando con el CLI de skills.sh desde la raíz del proyecto de destino.

```bash
skills add juniorUsca/agent-skills --skill functional-ddd-architecture --agent codex --project
```

La habilidad queda en `.agents/skills/functional-ddd-architecture/` y `skills-lock.json` registra la versión del proyecto. En un monorepo, instálala una sola vez en la raíz para compartirla entre las aplicaciones.

Para comprobar la instalación local, ejecuta `skills list --agent codex` en esa misma raíz.

### Ejemplos de uso

```txt
$functional-ddd-architecture Diseña los módulos de pedidos e inventario en mi backend TypeScript independiente. Explica quién decide si se puede reservar un producto.
```

```txt
$functional-ddd-architecture Revisa este monorepo TypeScript. Busca dependencias entre los módulos internos de comercio y pagos. Solo quiero el diagnóstico.
```

```txt
$functional-ddd-architecture Modela la confirmación de un pedido con funciones puras y prueba que un pedido vacío no se pueda confirmar.
```

```txt
$functional-ddd-architecture El proyecto ya usa SQL Server. Revisa si los casos de uso dependen del cliente y si cada backend mantiene las migraciones de sus datos.
```

### Guías y ejemplos

- Para descubrir una regla y delimitar su contexto, consulta [modelado del dominio](skills/functional-ddd-architecture/references/domain-modeling.md). El ejemplo de préstamos muestra cómo detectar una invariante que dos solicitudes simultáneas podrían romper.
- Para organizar el código, consulta los [principios de arquitectura](skills/functional-ddd-architecture/references/architecture-principles.md) y la [estructura del backend y sus módulos](skills/functional-ddd-architecture/references/module-blueprints.md). Si trabajas en un monorepo, revisa la [distribución de responsabilidades](skills/functional-ddd-architecture/references/monorepo-structure.md).
- Para modelar una regla, revisa [DDD funcional](skills/functional-ddd-architecture/references/functional-ddd-guidelines.md), el [diseño de agregados](skills/functional-ddd-architecture/references/aggregate-design.md) y el [ejemplo de confirmación y consulta de pedidos](skills/functional-ddd-architecture/references/code-examples.md).
- Para integrar aplicaciones, consulta los [contratos y eventos](skills/functional-ddd-architecture/references/backend-boundaries-and-contracts.md), la [propiedad de los datos](skills/functional-ddd-architecture/references/packages-and-migrations.md) y los [adaptadores de persistencia](skills/functional-ddd-architecture/references/persistence-options.md).
- Para distinguir identificadores, aislar usuarios y observar operaciones, consulta [identidad y contexto de ejecución](skills/functional-ddd-architecture/references/execution-context.md).
- Para coordinar una escritura con su mensaje pendiente o recuperar una compensación, revisa [transacciones y procesos de larga duración](skills/functional-ddd-architecture/references/transactions-and-processes.md).
- Para comprobar invariantes o extraer una regla de una aplicación existente, sigue la [guía de pruebas y refactorización](skills/functional-ddd-architecture/references/testing-and-refactoring.md).
- Para revisar código existente, usa la [lista de revisión](skills/functional-ddd-architecture/references/review-checklist.md) y la [guía de antipatrones](skills/functional-ddd-architecture/references/anti-patterns.md).

### Pruebas de los ejemplos

Para mantener la habilidad, ejecuta desde la raíz de este repositorio con Node.js 22 o posterior y npm.

```bash
npm ci
npm test
```

Las pruebas leen los fragmentos TypeScript de las guías, comprueban los tipos y ejecutan los ejemplos en carpetas temporales. Cubren un backend independiente y dos variantes de monorepo, una con utilidades locales y otra con un núcleo compartido. Las pruebas de integración pasan los mensajes serializados de ambos productores al consumidor. Los dobles de prueba simulan los servicios externos.

Para verificar una copia instalada de confianza con las mismas pruebas, indica la ruta de la carpeta que contiene `SKILL.md`.

```bash
npm test -- /ruta/al/proyecto/.agents/skills/functional-ddd-architecture
```

Estas herramientas son exclusivas del mantenimiento de la habilidad. Cada proyecto conserva su entorno y su gestor de paquetes.

## Licencia

MIT
