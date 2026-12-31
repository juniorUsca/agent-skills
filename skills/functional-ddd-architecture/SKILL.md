---
name: functional-ddd-architecture
description: Aplica el estándar de diseño guiado por el dominio (DDD) funcional en TypeScript. Úsala para descubrir reglas y contextos delimitados, modelar objetos de valor, entidades y agregados, implementar comandos, consultas, transacciones y eventos idempotentes, o revisar y refactorizar backends independientes y monorepos.
---

# DDD funcional con TypeScript

Trabaja sobre una operación concreta. Identifica quién la solicita, quién puede decidir y qué debe seguir siendo cierto al terminar. Usa el lenguaje del negocio en los tipos, las funciones, los errores y las pruebas. Consulta solo las referencias pertinentes.

## Idioma y nombres

Escribe la documentación en español. En los ejemplos y proyectos nuevos usa inglés para el código, incluidos los nombres de archivo, identificadores, estados, eventos, códigos de error y pruebas. Aplica `kebab-case` a carpetas y archivos con sufijo por responsabilidad, `camelCase` a variables y funciones, `PascalCase` a tipos y `UPPER_SNAKE_CASE` a constantes globales. Consulta los [ejemplos de nomenclatura](references/module-blueprints.md#idioma-y-nomenclatura).

En proyectos existentes respeta las convenciones locales y los contratos publicados. Si traducir un término del negocio le resta precisión, conserva el término acordado y explica su significado en español.

## TypeScript en modo estricto reforzado

Para los ejemplos y proyectos nuevos, activa `strict`, `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`. [Comprueba los accesos por índice y las propiedades opcionales](references/functional-ddd-guidelines.md#modo-estricto-reforzado) sin ocultar ausencias con aserciones.

En proyectos existentes, revisa la configuración efectiva de cada aplicación y paquete, incluidas las opciones heredadas. Si faltan comprobaciones, evalúa su impacto y propone una adopción gradual. Conserva la configuración vigente salvo que el encargo incluya cambiarla.

## Importaciones

Usa [alias para entradas compartidas y rutas relativas para archivos cercanos](references/module-blueprints.md#alias-y-rutas-relativas). Por ejemplo, importa `@/shared/core` y `@/modules/orders` desde sus entradas públicas y `./order.transitions` desde el mismo agregado. Conserva los alias del proyecto, respeta los límites de cada módulo y verifica la resolución en la compilación, la ejecución y las pruebas.

## Dependencias y retornos

Al crear un módulo, caso de uso o adaptador, [inyecta las dependencias](references/architecture-principles.md#dependencias-y-contratos-de-retorno) en un único objeto tipado de solo lectura, incluso si solo hay una. Pasa los datos de cada ejecución por separado. Declara el retorno de los contratos públicos y deja que TypeScript infiera los detalles internos. Conserva los contratos publicados al refactorizar.

## Errores y excepciones

Usa [`Result<T, E>`](references/functional-ddd-guidelines.md#valores-válidos-y-errores-esperados) para los errores esperados que el consumidor debe distinguir. Devuelve `ok(value)` o `err(error)` y, en operaciones asíncronas, `Promise<Result<T, E>>`. Reutiliza el equivalente del proyecto o define la utilidad pura en `src/shared/core/result.ts` sin dependencias adicionales.

Propaga como excepciones los fallos inesperados. Si un fallo técnico exige una decisión explícita, tradúcelo en el adaptador al resultado que necesita la aplicación. Por ejemplo, un cobro de resultado incierto requiere conciliación. Consulta [cómo distinguir los fallos](references/architecture-principles.md#distingue-los-fallos-por-su-efecto).

## Del negocio al código

1. **Descubre la regla.** Contrasta los requisitos con el vocabulario, los contratos, las pruebas y el código existentes. Describe un caso aceptado, uno rechazado y el límite entre ambos. Distingue comportamiento observado, regla confirmada y suposición. Si falta una decisión de negocio que cambia el resultado, plantea el caso concreto y avanza con lo independiente. Consulta [modelado del dominio](references/domain-modeling.md) para delimitar contextos, responsabilidades y relaciones.
2. **Elige la representación más simple que proteja la regla.** Usa un objeto de valor para un significado definido por su contenido, una entidad para una identidad que perdura y una función pura para una política sin dueño natural. Valida al entrar, usa datos inmutables y representa estados excluyentes con uniones discriminadas. Consulta [DDD funcional en TypeScript](references/functional-ddd-guidelines.md).
3. **Define la consistencia.** Reúne en el agregado solo lo que deba cambiar de forma atómica. Organiza cada raíz en `domain/aggregates/<aggregate>/` junto con sus entidades hijas, errores, eventos de dominio y pruebas. La raíz controla los cambios de sus hijas. Distingue creación, reconstrucción y transición. Cuando haya reglas de creación y transiciones, separa `*.aggregate.ts`, `*.factory.ts` y `*.transitions.ts`. Consulta [diseño de agregados](references/aggregate-design.md) para conflictos y colecciones grandes.
4. **Distingue comandos y consultas.** Un comando expresa una intención de cambio. Carga el estado necesario, invoca la decisión pura del dominio y coordina la escritura y los efectos. Una consulta devuelve una proyección sin modificar el negocio ni emitir eventos. La infraestructura adapta los formatos externos. Limita las clases a integraciones que las exijan. Consulta [comandos, consultas y puertos](references/architecture-principles.md).
5. **Comprueba el comportamiento.** Verifica las transiciones, los rechazos, el estado original y los efectos que deben ocurrir o evitarse. Cuando haya concurrencia o entrega repetida, prueba el resultado tras el segundo intento. Sigue el [ejemplo de confirmación y consulta de pedidos](references/code-examples.md) o la [guía de pruebas y refactorización](references/testing-and-refactoring.md).

## Garantías según el riesgo

- **Identidad y acceso.** Usa [identificadores tipados y contexto por ejecución](references/execution-context.md) cuando una confusión de actor, mensaje u organización pueda cambiar el resultado. Inyecta solo los datos verificados y limita lecturas y escrituras al ámbito autorizado.
- **Datos públicos.** Construye los [contratos de salida](references/backend-boundaries-and-contracts.md#contratos-de-salida-explícitos) por variante con campos explícitos. Captura la identidad antes del primer `await`. Prueba entradas reutilizadas y datos internos sobrantes.
- **Consistencia.** Decide si basta una escritura condicional, hace falta una [unidad de trabajo o un proceso duradero](references/transactions-and-processes.md). Si hay esperas remotas, conserva el estado y define plazos, reintentos, conciliación y compensaciones.
- **Observabilidad.** Registra [resultado, duración y correlación](references/execution-context.md#observabilidad-de-una-operación) en el límite adecuado. Separa diagnóstico opcional de auditoría obligatoria.
- **Compatibilidad.** Al [evolucionar contratos](references/event-consumers.md#evolución-de-contratos), prueba versiones coexistentes, duplicados y reversión antes de retirar el formato anterior.

## Según el encargo

- **Diseñar.** Explica la regla con un ejemplo y muestra los tipos o las funciones que la protegen. Si la pregunta se limita al dominio, resuélvela sin plantear la estructura del repositorio.
- **Implementar o refactorizar.** Sigue una operación de extremo a extremo. Conserva los contratos públicos salvo que el encargo los cambie. Verifica el comportamiento antes y después. Introduce un agregado cuando haya decisiones de consistencia que proteger.
- **Revisar.** Contrasta el flujo con la [lista de revisión](references/review-checklist.md). Usa los [antipatrones](references/anti-patterns.md) como indicios. Distingue defectos demostrables de desviaciones del estándar. Una consulta de diseño o revisión no autoriza a modificar el proyecto.

## Cuando importe la estructura

Conserva el gestor de paquetes, el entorno de ejecución y las herramientas del proyecto. Puedes modelar el dominio sin elegir ninguno.

- **Módulo de negocio.** Mantén `domain/`, `application/` e `infrastructure/`. Compón las dependencias internas en `<module>.module.ts`. Usa `index.ts` como única entrada pública para la fábrica y los tipos públicos. La instancia agrupa las operaciones en `commands` y `queries`, por ejemplo `orders.commands.confirmOrder` y `orders.queries.getOrderStatus`. Consulta la [estructura del backend y sus módulos](references/module-blueprints.md).
- **Aplicación.** Separa `application/commands/<action>/` y `application/queries/<action>/`. Coloca cada operación junto a sus pruebas. Cada comando y consulta recibe [un único objeto tipado e inmutable](references/architecture-principles.md#entrada-de-cada-operación), incluso con un solo campo, como `confirmOrder({ orderId })`. Inyecta las dependencias al crear la operación. La separación no exige un bus ni almacenes distintos.
- **Puertos.** Agrupa los contratos del consumidor en `application/ports/` por responsabilidad. Usa `repositories/` para persistir agregados, `readers/` para proyecciones, `gateways/` para otros módulos o sistemas y `publishers/` para eventos de integración. Crea solo los grupos necesarios y mantén los adaptadores en infraestructura.
- **Infraestructura.** Separa los [adaptadores de entrada y salida](references/infrastructure-adapters.md) según quién inicia la interacción. En `infrastructure/inbound/` valida la entrada y llama a un comando o consulta. En `infrastructure/outbound/` implementa los puertos de aplicación. Mantén cada traducción de formato junto al adaptador que la necesita.
- **HTTP.** Agrupa cada [operación HTTP](references/infrastructure-adapters.md#operaciones-http) en `infrastructure/inbound/http/<action>/` con su controlador, sus pruebas y el esquema que necesite. Centraliza el registro de rutas por recurso en `http/<resource>.routes.ts`, por ejemplo `http/order.routes.ts`.
- **Consumidores de eventos.** Agrupa cada [consumidor por evento](references/event-consumers.md) en `infrastructure/inbound/consumers/<event>/` junto a sus pruebas y, si hacen falta, su esquema y mapeador. Valida el mensaje, invoca un comando idempotente y confirma la entrega solo después de asegurar el efecto. Distingue fallos transitorios y permanentes.
- **Otras entradas.** Agrupa [webhooks por proveedor y tareas por operación](references/infrastructure-adapters.md#webhooks-y-tareas-programadas) en `infrastructure/inbound/webhooks/<provider>/` y `infrastructure/inbound/jobs/<action>/`. Coloca las pruebas junto al adaptador y crea solo los archivos necesarios.
- **Pasarelas.** Agrupa las [pasarelas por integración](references/infrastructure-adapters.md#pasarelas-por-integración) en `infrastructure/outbound/gateways/<integration>/`. Reúne el adaptador y sus pruebas con el cliente, el esquema y el mapeador que necesite. El módulo consumidor define el puerto en `application/ports/gateways/`.
- **Publicadores.** Agrupa los [publicadores por familia de eventos](references/event-publishers.md) en `infrastructure/outbound/publishers/<family>/` con sus pruebas y los mapeadores necesarios por evento. Separa destinos o garantías de entrega diferentes. Si perder un evento sería inaceptable, coordina el cambio y el mensaje mediante una bandeja de salida transaccional o una garantía equivalente.
- **Código compartido.** Cuando varios módulos necesiten la misma capacidad técnica, separa las primitivas puras en `src/shared/core/` y las integraciones en `src/shared/infrastructure/`. De las dos ramas, dominio y aplicación solo pueden importar `shared/core/`. Ninguna rama puede importar desde `modules/`. Conserva en cada módulo sus reglas, objetos de valor y contratos internos.
- **Backend independiente.** Trabaja desde su raíz. Usa `src/modules/` para los módulos. Tener varios módulos no exige crear un monorepo.
- **Monorepo.** Aplica las mismas reglas dentro de cada backend. Usa la [guía de monorepos](references/monorepo-structure.md) para distinguir el código local de las bibliotecas compartidas. Si la estructura está por decidir, describe el módulo con rutas relativas al backend.
- **Integraciones.** Cada contexto conserva su modelo. Inyecta en cada consumidor solo las operaciones públicas que necesita. Conecta los módulos por sus API públicas y los backends mediante [contratos y eventos](references/backend-boundaries-and-contracts.md). Evita importar los archivos internos de otro módulo o backend.
- **Persistencia.** Reúne los [adaptadores de persistencia](references/persistence-options.md), lectores, mapeadores y pruebas de cada raíz en `infrastructure/outbound/persistence/<aggregate>/`. Reserva `persistence/projections/` para lecturas que combinen distintos tipos de agregado. Mantén los puertos en aplicación por responsabilidad.
- **Almacenamiento.** La elección de base de datos corresponde al proyecto o al usuario. Si falta esa decisión, avanza con los puertos necesarios. Pregunta solo cuando el encargo requiera un adaptador concreto. Respeta la [propiedad de los datos y las migraciones](references/packages-and-migrations.md).

## Respuesta

Responde a la decisión planteada. Si propones una estructura, muestra el árbol pertinente y explica quién controla cada dato. Si cambias código, indica qué comportamiento verificaste y qué quedó pendiente.
