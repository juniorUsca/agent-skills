# Probar reglas y evolucionar el modelo

## Empieza por el riesgo observable

Describe el estado inicial, la intención y el resultado esperado en el vocabulario del negocio. Incluye efectos prohibidos, además del resultado devuelto. Elige las comprobaciones que correspondan al cambio.

| Riesgo | Dónde probar | Caso que distingue las implementaciones |
| --- | --- | --- |
| Una entrada rompe un objeto de valor | Fábrica y adaptador | Cero, fracción, límite permitido, tipo equivocado y dato ausente |
| Una transición deja una combinación imposible | Dominio puro | Intentar confirmar sin líneas, confirmar dos veces y quitar una línea de un pedido cerrado |
| Dos entradas aplican reglas distintas | Caso de uso y adaptadores | La misma cantidad inválida llega por HTTP, por importación y durante la lectura de datos guardados |
| Se filtra un efecto tras un rechazo | Aplicación | El repositorio o el publicador de prueba falla si alguien lo invoca |
| Se pierde una escritura | Adaptador con almacenamiento real | Dos lectores obtienen la misma versión antes de iniciar las dos escrituras y solo una avanza el estado |
| Se duplican efectos o se pierden mensajes | Integración | Interrumpir tras guardar, tras enviar y antes de confirmar la recepción. Reanudar y comprobar el efecto final |
| Cambia un contrato | Proveedor y consumidor | Una versión recién desplegada debe convivir con mensajes de la anterior |
| Una operación modifica los datos recibidos | Comando o consulta | Pasa una entrada congelada y comprueba que el resultado sea correcto y el objeto siga intacto. Incluye los objetos anidados y las colecciones cuando existan. |

Guarda las pruebas puras junto a la raíz, por ejemplo en `domain/aggregates/order/order.test.ts`. Usa las fábricas y transiciones del agregado para comprobar las reglas. Junto a cada comando prueba las escrituras, los rechazos y los efectos que deben evitarse. Junto a cada consulta prueba la proyección, la ausencia de datos y los permisos aplicables con un puerto que solo permita leer. Si una prueba conecta las dos operaciones con un adaptador, ubícala fuera de las capas de dominio y aplicación. Consulta el [ejemplo de pedidos](code-examples.md).

Prueba la composición del módulo mediante su `index.ts`. Instancia el módulo con sus dependencias de prueba, ejecuta un comando y observa el resultado con la consulta pública. Comprueba que los consumidores no necesiten importar un archivo interno ni conocer el adaptador. Si varias instancias apuntan a almacenes independientes, verifica que sus cambios se mantengan aislados. Si apuntan al mismo almacén, verifica la visibilidad que promete ese adaptador.

Para comprobar que una lectura carece de efectos, repítela contra el mismo estado y observa también las versiones, las escrituras y los eventos. Obtener dos veces la misma respuesta por sí solo no demuestra que el estado se conserve.

## Contratos de las fábricas y operaciones

Compila una llamada desde el consumidor. Sustituye el lector con `createGetOrderStatusQuery({ orderStatusReader })` y consulta con `getOrderStatus({ orderId })`. Verifica que el compilador rechace un lector posicional, una dependencia ausente y un retorno incompatible con el contrato. Si se generan declaraciones de tipos, comprueba que la entrada pública del módulo solo dependa de tipos públicos. Prueba también la respuesta en ejecución para detectar campos internos sobrantes.

## Pruebas de límites y recuperación

- Usa una solicitud con un campo privado adicional. Captura el cuerpo serializado, reutiliza la solicitud antes de que termine la promesa y simula una respuesta perdida. Comprueba el identificador enviado y el que se devuelve para conciliar.
- Cambia el lector por uno que devuelva columnas internas. Compara el objeto público completo en cada variante. Prueba dos solicitudes concurrentes en organizaciones distintas con el mismo identificador local.
- Fuerza un fallo en la segunda escritura y verifica la reversión. Interrumpe el proceso después del envío y antes de registrar la aceptación. Reanuda desde el estado guardado y observa el efecto final.
- Pasa datos representativos de cada versión del productor por el consumidor. Comprueba que repetir el mismo hecho produzca un único efecto. Cambiar los datos de esa identidad debe activar el tratamiento de conflicto.

Ejecuta estos casos en el entorno del proyecto. Las pruebas de los ejemplos usan dobles y procesos locales. Documenta qué garantías requieren el almacenamiento, el transporte o el proveedor reales.

## Errores esperados y excepciones

Para el mismo caso de uso, comprueba el valor de éxito, cada error esperado de `Result` y la propagación de un fallo inesperado. Por ejemplo, distingue una búsqueda sin resultados de una lectura interrumpida. Comprueba que el adaptador traduzca solo los fallos reconocidos y que el resto conserve su causa. Si el efecto remoto pudo ocurrir, comprueba la identidad del intento y que la aplicación no inicie automáticamente otro.

## Resolución de importaciones

Verifica un recorrido que mezcle un alias y una ruta relativa. Por ejemplo, importa `createOrdersModule` desde `@/modules/orders`, confirma un pedido y consulta su estado. Comprueba que la transición local y `@/shared/core` se cargan al ejecutar el artefacto, además de pasar la comprobación de tipos y las pruebas. Si hay varias aplicaciones, repite la comprobación desde cada una con su configuración.

## Aislamiento del código compartido

Comprueba que `shared/core/` y sus reexportaciones puedan cargarse sin inicializar un cliente, obtener configuración del entorno o importar un módulo de negocio. Ejecuta las pruebas puras de dominio sin montar `shared/infrastructure/`. Si mueves una utilidad a un paquete del monorepo, comprueba su entrada pública desde los consumidores reales y conserva una sola implementación.

## Pruebas de adaptadores

Prueba cada entrada con datos externos válidos e inválidos. Comprueba qué operación se invoca, qué datos se le entregan y cómo se traduce su resultado. En las salidas verifica el contrato del puerto frente al proveedor o almacenamiento correspondiente. Incluye al menos un recorrido representativo entre ambas direcciones cuando cambie la composición. Para HTTP, coloca la prueba junto al controlador en `infrastructure/inbound/http/<action>/<action>.test.ts`. Verifica el método y la ruta registrados, el rechazo de entradas inválidas antes de invocar la operación y la respuesta HTTP. Reserva las reglas del negocio para las pruebas del dominio. El [ejemplo HTTP de pedidos](infrastructure-adapters.md#comprobar-el-recorrido) ejercita el registro y el controlador sin iniciar un servidor.

Guarda las pruebas de persistencia junto al adaptador del agregado, por ejemplo `infrastructure/outbound/persistence/order/order.repository.test.ts`. Para una [proyección de varias raíces](persistence-options.md#persistencia-por-agregado), prueba el lector en `persistence/projections/`. En el resumen de devoluciones, distingue un pedido inexistente de uno sin devoluciones y comprueba que varias líneas de una misma devolución se cuenten una sola vez.

Prueba cada [consumidor de eventos](event-consumers.md) junto a su implementación. Una entrada inválida debe detenerse antes del comando. Simula una caída tras guardar y antes de confirmar la recepción. Repite la entrega y comprueba el efecto persistido, además del número de confirmaciones. Prueba por separado las entregas concurrentes y los reinicios con el almacenamiento real.

## Qué comprobar en cada puerto

- **Repositorio.** Comprueba el recorrido de guardar y recuperar, las invariantes reconstruidas y el conflicto ante una versión antigua.
- **Lector.** Verifica la proyección, los límites de acceso y la diferencia entre ausencia y fallo técnico. El lector carece de métodos de escritura.
- **Pasarela.** Prueba el contrato en `infrastructure/outbound/gateways/<integration>/<integration>.gateway.test.ts`. En una integración local sustituye solo la operación pública que se invoca. En una remota simula el transporte y comprueba la solicitud enviada, la traducción de respuestas válidas, los datos inesperados y la pérdida de respuesta. Si hay reintentos, comprueba la identidad del intento.
- **Publicador.** Verifica cada contrato y su destino en [las pruebas de la familia](event-publishers.md). Simula un fallo antes de la aceptación del transporte y otro después de que acepte el mensaje pero antes de marcarlo como enviado. Comprueba que el reintento use la misma identidad y que el consumidor conserve un único efecto.

## Reglas que se mantienen durante una secuencia

Para un agregado con varios estados, enumera acciones permitidas y rechazadas por estado. En cada paso comprueba las invariantes y que las entradas sigan intactas. Por ejemplo, un borrador puede quedar vacío tras quitar la última línea. Entonces confirmar debe fallar y volver a añadir una línea válida debe permitir la confirmación.

Si hay muchas combinaciones, genera secuencias válidas y acciones deliberadamente inválidas con las herramientas del proyecto. Comprueba una propiedad independiente de la implementación, por ejemplo que la suma de asignaciones nunca supere el cupo. Conserva el caso mínimo que reproduzca el fallo.

Comprueba también el recorrido de ida y vuelta por almacenamiento. El estado reconstruido debe conservar identidad, valores y significado sin repetir efectos de alta. Prueba explícitamente los formatos históricos que el proyecto todavía acepte.

## Qué demuestra cada prueba

Usa valores explícitos para reloj, identidad y respuestas externas. Ejecuta las funciones puras directamente. Un repositorio en memoria permite observar los cambios solicitados, mientras que el aislamiento, las restricciones y la durabilidad requieren pruebas del adaptador concreto. Ejecuta las mismas pruebas de contrato contra los adaptadores que prometan las mismas garantías.

Comprueba los ejemplos TypeScript con el [modo estricto reforzado](functional-ddd-guidelines.md#modo-estricto-reforzado). Verifica que el compilador rechace tratar el primer elemento de un arreglo posiblemente vacío como un valor seguro y asignar `{ limit: undefined }` a `{ limit?: number }`. También deben compilar los casos válidos, como omitir `limit` o suministrar un número. Para reglas expresadas por tipos, usa una prueba de compilación negativa si el proyecto lo permite. Por ejemplo, asignar un `number` directamente a `Quantity` y construir un `ConfirmedOrder` con `items: []` deben fallar. Los datos externos necesitan además pruebas durante la ejecución.

## Refactorizar una operación existente

1. Sigue un flujo hasta el estado que cambia. Localiza los demás escritores, contratos públicos y consumidores, incluidas tareas en segundo plano.
2. Fija con pruebas lo que debe seguir funcionando. Distingue el comportamiento histórico de un defecto que el encargo exige corregir. Para el defecto, reproduce el resultado incorrecto antes de cambiarlo.
3. Extrae una decisión pura con su vocabulario e invariantes. Deja en el adaptador la traducción del formato anterior. Haz que las entradas relevantes usen la misma regla.
4. Coloca la coordinación en el caso de uso. Introduce un puerto solo para una dependencia real y conecta el adaptador desde la composición. Conserva la API pública acordada.
5. Migra los consumidores por operaciones completas. Evita ejecutar dos veces escrituras, cobros o publicaciones para comparar resultados. Si se comparan versiones en paralelo, compara solo decisiones sin efectos.
6. Repite las pruebas y revisa el comportamiento externo, incluidos errores y efectos. Retira la ruta anterior cuando se hayan migrado sus consumidores y el alcance lo permita.

Por ejemplo, si un controlador comprueba que el pedido tenga líneas y una importación lo confirma sin esa comprobación, mueve la decisión a `confirmOrder` y llama al mismo caso de uso desde ambas entradas. Conserva la traducción de errores HTTP en el controlador. Comprueba que las dos entradas evitan guardar el pedido vacío.
