# Principios de arquitectura

## Cómo encontrar un límite

Toma un flujo concreto y escribe la regla que podría romperse si dos operaciones ocurrieran a la vez. Localiza quién conoce el estado necesario para decidir y quién puede cambiarlo. Esas respuestas orientan el diseño del agregado y del módulo.

Por ejemplo, en una tienda puede haber dos decisiones distintas.

- **Pedidos** decide si un pedido admite más productos y qué importe queda confirmado.
- **Pagos** decide si un intento de cobro se puede autorizar o reembolsar.

Un pedido y un pago pueden compartir un identificador sin compartir su modelo. Que existan dos responsabilidades tampoco obliga a desplegar dos backends. Respeta la organización del proyecto y separa los módulos incluso cuando se ejecutan juntos.

## Qué conoce cada capa

| Capa | Responsabilidad | Ejemplo |
| --- | --- | --- |
| `domain/` | Validar reglas, construir valores, cambiar estados y producir eventos de dominio | Rechazar la confirmación de un pedido vacío |
| `application/` | Coordinar comandos, consultas y dependencias | Confirmar un pedido o consultar su estado |
| `infrastructure/inbound/` | Traducir el estímulo externo e invocar la operación | Validar los parámetros HTTP y llamar al comando de confirmación |
| `infrastructure/outbound/` | Implementar los puertos del consumidor y traducir los datos externos | Reconstruir un pedido y guardar su nueva versión |
| `<module>.module.ts` | Construir los adaptadores internos y conectarlos a los comandos y consultas | `orders.module.ts` crea las operaciones de confirmación y consulta con el mismo almacenamiento |
| `index.ts` | Seleccionar la fábrica y los tipos que el módulo publica | Exportar `createOrdersModule` y el tipo `OrdersModule` |

Las dependencias entre las tres capas apuntan hacia dentro. El archivo de composición está fuera de ellas y puede importar tanto las fábricas de aplicación como los adaptadores necesarios.

```txt
infrastructure/inbound/  → application/commands/ o application/queries/ → domain/
infrastructure/outbound/ → application/ports/
```

Las flechas representan dependencias del código. Durante la ejecución, el comando llama al puerto y el adaptador de salida realiza el efecto. El dominio devuelve el resultado de la decisión al comando. El [ejemplo de entrada HTTP](infrastructure-adapters.md) muestra cómo comprobar el recorrido.

El adaptador de salida puede conocer los tipos de dominio que transforma. El dominio debe poder ejecutarse sin servidor, cliente de base de datos, colas, variables de entorno ni SDK externos.

## Límites del código compartido

Un módulo puede reutilizar `Result` desde `shared/core/` sin cargar configuración ni abrir conexiones. Los adaptadores pueden usar clientes de `shared/infrastructure/` que les proporciona la composición. El cliente de mensajería puede atender a varios módulos. La decisión de publicar un pago aprobado y el formato del mensaje pertenecen al módulo de Pagos.

Comprueba la dirección de las importaciones directas e indirectas. El código técnico compartido debe poder compilarse sin los módulos. El dominio y la aplicación deben poder probarse sin inicializar `shared/infrastructure/`. Consulta [qué compartir dentro del backend o entre aplicaciones](packages-and-migrations.md).

## Diferencia entre llamada y dependencia

El caso de uso declara las operaciones que necesita en su capa de aplicación y recibe una implementación al componer el módulo. El adaptador importa el contrato y lo implementa. El caso de uso desconoce el cliente concreto.

## Puertos por responsabilidad

Define el puerto desde el punto de vista del consumidor. Usa nombres del negocio y crea únicamente los grupos que tengan una operación real.

| Grupo en `application/ports/` | Responsabilidad | Ejemplo |
| --- | --- | --- |
| `repositories/` | Cargar una raíz para decidir y guardar el cambio con sus garantías de consistencia | `order.repository.ts` recupera el pedido y guarda una confirmación si la versión coincide |
| `readers/` | Entregar una proyección de lectura del propio módulo | `order-status.reader.ts` devuelve el estado visible sin métodos de escritura |
| `gateways/` | Solicitar una capacidad que controla otro módulo o sistema | `inventory.gateway.ts` solicita una reserva de existencias |
| `publishers/` | Entregar eventos de integración según el contrato acordado | `payment-events.publisher.ts` comunica aprobaciones y rechazos de pagos |

- **Lectura para decidir.** Cargar un agregado con su versión para modificarlo pertenece al repositorio. Consultar el resumen de ese pedido pertenece al lector. El [ejemplo completo](code-examples.md) conecta ambos a un mismo adaptador con interfaces distintas.
- **Lectura de otro propietario.** Si Pedidos pregunta a Inventario por la disponibilidad actual, Pedidos define su `inventory.gateway.ts` aunque solo consulte. Si Pedidos mantiene una proyección local, la lee mediante un lector propio.
- **Integraciones.** Una solicitud de cobro dirigida a Pagos usa una pasarela aunque viaje por una cola. El anuncio de un pago aprobado usa un publicador. El transporte y la biblioteca elegidos quedan en los adaptadores. Un hecho interno del agregado por sí solo no exige publicación.
- **Tamaño del contrato.** Incluye solo las operaciones que usa el consumidor. Evita heredar de `BaseRepository<T>` si eso introduce operaciones genéricas que pueden saltarse las reglas de la raíz. Una función inyectada puede bastar para una única capacidad, como obtener la hora.

Si existe un contrato equivalente en otra ruta, reutilízalo mientras se migren sus consumidores dentro del alcance autorizado. Evita duplicar el contrato solo para cumplir una convención de carpetas.

## Comandos y consultas

Clasifica cada caso de uso por la intención y sus efectos de negocio. El verbo HTTP, el número de lecturas y la presencia de una respuesta no determinan la categoría.

| Operación | Ubicación en `application/` | Motivo |
| --- | --- | --- |
| Confirmar un pedido | `commands/confirm-order/` | Cambia el estado y puede devolver la fecha de confirmación |
| Consultar el estado del pedido | `queries/get-order-status/` | Devuelve solo los datos visibles al solicitante |
| Calcular una cotización orientativa | `queries/estimate-price/` | Calcula con una política pura sin asumir un compromiso |
| Fijar un precio hasta el vencimiento | `commands/issue-quote/` | Registra una oferta vinculante aunque devuelva los mismos importes |

### Entrada de cada operación

Define un tipo de entrada propio para cada comando y consulta, incluso con un solo campo. En [Pedidos](code-examples.md), `ConfirmOrderInput` y `GetOrderStatusInput` tienen hoy la misma forma, `Readonly<{ orderId: string }>`. Si confirmar requiere además la identidad del solicitante, solo cambia el comando. Conserva esta firma desde la entrada pública del módulo hasta la operación de aplicación.

El adaptador valida los datos externos y construye el objeto con los campos necesarios. Obtén la identidad del contexto autenticado. Inyecta repositorios, lectores y relojes al crear la operación y mantenlos fuera de los datos de la solicitud.

`Readonly` protege el primer nivel durante la comprobación de tipos. Usa también tipos de solo lectura para los valores anidados y las colecciones, por ejemplo `readonly OrderLineInput[]` con cada línea inmutable. Evita modificar las entradas o conservar referencias mutables ajenas. Las funciones puras del dominio pueden recibir parámetros directos cuando expresen mejor la regla.

### Comandos

Identifica una intención como `confirmOrder`. Un contrato genérico `updateOrder({ status })` dejaría a los consumidores decidir qué transiciones son válidas.

1. El adaptador comprueba la forma del mensaje y obtiene la identidad autenticada por el mecanismo del proyecto. No confíes en el propietario declarado en la entrada.
2. El caso de uso comprueba los permisos de acceso y obtiene el estado necesario. Si «solo el titular puede cancelar» es una regla de negocio, el dominio recibe la identidad verificada y comprueba esa relación.
3. La transición recibe el estado y los hechos necesarios, como el instante de la operación o los identificadores ya obtenidos. Devuelve el nuevo estado, los hechos producidos si corresponden o un rechazo explícito.
4. La aplicación coordina la escritura y los efectos. Respeta el límite de consistencia. Devuelve al consumidor los datos públicos acordados y traduce la respuesta al formato externo en el adaptador.

Un comando puede leer datos por sus puertos antes de decidir. Para compartir un cálculo, extrae una función pura. Para reutilizar una lectura, comparte el puerto adecuado. Evita encadenar operaciones públicas cuando eso mezcle permisos, transacciones o efectos.

### Consultas

Usa un puerto de solo lectura que devuelva la proyección necesaria y respete el acceso a los datos. Una lista de pedidos puede leer resúmenes sin reconstruir cada agregado. Si existe una proyección diferida, aclara su posible retraso. Para aceptar una escritura, comprueba la regla con el estado vigente que controla el propietario.

Una consulta puede aplicar una política pura. Si «ver el aviso» debe marcarlo como leído, trata ese cambio como comando explícito. Una consulta repetida conserva el estado del negocio y evita emitir eventos o iniciar procesos.

### Alcance de la separación

Ambos caminos pueden compartir proceso, conexión, almacenamiento e incluso un adaptador que implemente dos puertos. La separación de carpetas tampoco obliga a usar un bus, mensajería asíncrona o almacenamiento basado en eventos. Si hacen falta proyecciones independientes, define cómo actualizarlas, reconstruirlas y representar el retraso admitido.

## Repositorios y composición

- Expón un repositorio por raíz cuando haga falta recuperar y guardar su estado. Define las operaciones que necesita el consumidor. Mantén los constructores de consultas, las filas y las sesiones en infraestructura. Canaliza las escrituras sobre entidades hijas a través de la raíz.
- Define la unidad de trabajo alrededor del cambio que debe quedar confirmado en conjunto. La aplicación declara la garantía y el adaptador implementa la transacción o escritura condicional. Las llamadas remotas pueden fallar independientemente de la transacción local.
- Al construir las operaciones, pasa únicamente las dependencias que necesitan. Una consulta que solo lee recibe su puerto de lectura. Evita un registro global de servicios.

Consulta [transacciones y procesos de larga duración](transactions-and-processes.md) para decidir qué hacer si falla una segunda escritura, vence una reserva o llega una aprobación tardía.

### Dependencias y contratos de retorno

Usa dos llamadas con responsabilidades distintas. Por ejemplo, `const getOrderStatus = createGetOrderStatusQuery({ orderStatusReader })` conecta el lector una vez. Cada solicitud ejecuta `getOrderStatus({ orderId })`. El lector pertenece al objeto de dependencias de la fábrica y el identificador a la entrada de la consulta.

- Declara las dependencias de cada fábrica con `Readonly<{ ... }>`. Nombra las capacidades por su responsabilidad y limita el tipo de cada una al puerto que necesita el consumidor. Un objeto de solo lectura impide reasignar sus campos desde ese tipo. La conexión o el cliente inyectado conserva su ciclo de vida.
- Define explícitamente qué devuelve cada módulo, comando, consulta, puerto y fábrica exportada. Un tipo de función como `GetOrderStatus` declara el contrato una vez y permite inferir los parámetros de la implementación. En una función interna como `makeDraft` de una prueba, aprovecha la inferencia.
- Mantén las funciones puras del dominio independientes de la inyección. Por ejemplo, `createQuantity(value)` recibe el dato que va a validar.
- Si existe una firma publicada diferente, comprueba quién la consume y adapta la llamada en el límite. Cambia esa firma solo cuando el encargo incluya la migración.

El [ejemplo de Pedidos](code-examples.md#5-confirmar-el-pedido) muestra las dos llamadas y el contrato del módulo. Al revisar una API, comprueba tanto los tipos como los campos que devuelve en ejecución.

### Dos niveles de composición

1. **Arranque de la aplicación.** `src/main.ts` obtiene los recursos compartidos, importa cada módulo por su entrada pública y llama a su fábrica. Conecta los módulos por las operaciones que necesita cada consumidor. El propietario de cada recurso controla su cierre.
2. **Composición del módulo.** `orders.module.ts` recibe las dependencias externas explícitas, construye sus adaptadores y conecta los comandos y las consultas. Devuelve una instancia con `commands` y `queries`. Comparte los recursos que deban tener el mismo ciclo de vida dentro de la instancia.

En `index.ts` exporta por nombre la fábrica y los tipos del contrato público. Evita `export *` y la creación de instancias al importar. Usa [alias para las entradas públicas](module-blueprints.md#alias-y-rutas-relativas) y rutas relativas directas entre archivos del mismo módulo para evitar ciclos a través de su propio `index.ts`. Mantén las decisiones del negocio en el dominio y la coordinación de cada operación en aplicación.

Comprueba la firma pública desde un consumidor. Si el proyecto distribuye declaraciones TypeScript, revisa que los tipos públicos se puedan resolver sin publicar archivos privados. Para adaptar una API existente, migra sus consumidores dentro del alcance autorizado y conserva los contratos vigentes mientras se necesiten.

El [ejemplo de Pedidos](code-examples.md) expone `orders.commands.confirmOrder({ orderId })` y `orders.queries.getOrderStatus({ orderId })`. La interfaz de entrada depende de esas operaciones. El consumidor que solo consulta el estado puede recibir únicamente `orders.queries.getOrderStatus` a través de su puerto. Mantén los datos de cada solicitud, como la identidad del usuario, fuera del estado mutable compartido de la instancia.

Si dos módulos necesitan construirse mutuamente, revisa primero qué dato o decisión pertenece a cada uno. Aísla la necesidad del consumidor en un puerto o mueve la coordinación del flujo a su responsable. Recurre a un evento solo si el negocio admite la entrega diferida.

## Distingue los fallos por su efecto

Identifica qué decisión debe tomar quien llama a la operación. Un rechazo previsto forma parte del contrato. Un fallo inesperado se propaga como excepción hasta el mecanismo de errores del proyecto.

| Situación | Quién la interpreta | Respuesta |
| --- | --- | --- |
| Mensaje ilegible o campo del tipo equivocado | Adaptador de entrada | Detener antes de invocar el caso de uso |
| Pedido vacío | Dominio | Devolver `err("EMPTY_ORDER")` sin guardar cambios |
| Pedido inexistente | Aplicación | Devolver `err("ORDER_NOT_FOUND")` si el contrato y los permisos permiten distinguirlo |
| Versión distinta al guardar | Aplicación y puerto de escritura | Devolver `err("CONFLICT")` o volver a leer y evaluar cuando repetir sea seguro |
| Existencias insuficientes | Pasarela de Inventario | Traducir el rechazo conocido a `err("INSUFFICIENT_STOCK")` |
| Cobro rechazado por Pagos | Pasarela de Pagos | Devolver `PAYMENT_REJECTED` en la rama de error de `Result` |
| Se perdió la respuesta después de enviar un cobro | Pasarela y aplicación | Devolver `PAYMENT_OUTCOME_UNKNOWN` con `attemptId` para consultar el intento antes de decidir |
| Almacenamiento caído, registro corrupto o defecto de programación | Infraestructura o lugar del fallo | Propagar la excepción con su causa. Conservar el diagnóstico interno y devolver una respuesta externa segura |

Conserva los contratos públicos vigentes. En HTTP traduce los errores esperados al formato acordado y deja los inesperados al manejador del servidor. En un consumidor, decide si confirmar, reintentar o apartar el mensaje según el resultado del comando. En una tarea, comunica el fallo al planificador. Registra el diagnóstico una vez en el límite responsable, sin exponer trazas, secretos ni detalles internos al cliente.

Revisa la [confirmación de pedidos](code-examples.md#5-confirmar-el-pedido), la [pasarela de cobro](backend-boundaries-and-contracts.md#pasarela-remota-de-cobro) y el [consumidor de aprobaciones](event-consumers.md#consumidor).

## Cómo comprobar el diseño

- Ejecuta la regla con datos en memoria y entradas explícitas, incluida la hora si interviene en el resultado.
- Sustituye los adaptadores por implementaciones de prueba. Comprueba qué se guarda o publica tanto si la regla acepta la operación como si la rechaza.
- Revisa qué archivos tendrían que cambiar si variara el formato externo. Un cambio de columna o de respuesta HTTP debería quedar localizado en el adaptador y sus pruebas.
- Si otro módulo necesita información, define qué consulta o evento público la entrega. Evita darle acceso al estado interno o a las tablas del propietario.
