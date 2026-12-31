# Del lenguaje del negocio al modelo

## Investiga una decisión

Busca una operación que cambie un resultado para alguien. Lee el requisito, los ejemplos de quienes conocen el negocio y, si existen, el glosario, las decisiones, los contratos y las pruebas del proyecto. Sigue el flujo real desde la entrada hasta el dato que cambia. Incluye rutas alternativas como una importación o un consumidor de mensajes.

Distingue la intención actual del comportamiento que encuentras. Si una prueba permite cancelar después del vencimiento y el requisito lo prohíbe, muestra el caso donde divergen. Resuelve con la evidencia disponible lo que ya esté decidido. Consulta la política pendiente solo si afecta al encargo. Evita convertir el análisis en un cuestionario o en un documento obligatorio.

## Lenguaje ubicuo

Usa el término que emplean los expertos dentro de cada contexto. Prueba su significado con una frase de negocio. Si «confirmar» significa aceptar un pedido en Comercio y autorizar un cobro en Pagos, nombra las acciones `confirmOrder` y `authorizeCharge`. El estado «confirmado» del primero por sí solo no acredita el segundo.

- Cuando dos nombres expresan el mismo concepto, acuerda un término y mantén la traducción en los límites que aún usan el anterior.
- Cuando un nombre expresa dos conceptos, aclara qué decisión corresponde a cada uno, su identidad y su ciclo de vida.
- Vincula cada término de la documentación en español con su nombre en el código. Por ejemplo, usa `Order` para «pedido» en todo el contexto de Pedidos. Si el equipo distingue un pedido de una solicitud, evita alternar `Order` y `Request` para el mismo concepto. Conserva los nombres ya publicados.

## Pon a prueba cada regla

En una biblioteca de ejemplo, una persona puede tener hasta tres préstamos activos. Para investigar el límite, varía un solo dato en cada escenario.

| Situación inicial | Intención | Resultado en esta biblioteca |
| --- | --- | --- |
| Dos préstamos activos y ejemplar disponible | Solicitar otro | Se admite el tercero |
| Tres activos | Solicitar otro | Se rechaza por cupo agotado |
| Dos activos y dos solicitudes simultáneas | Solicitar dos ejemplares distintos | Como máximo se concede un préstamo adicional |
| Dos activos tras registrar una devolución | Solicitar otro | El cupo liberado vuelve a estar disponible |

«Nunca más de tres préstamos activos por persona» es una **invariante**. «Queda cupo para este préstamo» es una **precondición**. «Se registró el préstamo» es un **hecho**. La consulta de disponibilidad que ve el usuario puede estar desactualizada.

Localiza el punto donde se garantiza el cupo. Dos solicitudes que leen el mismo contador pueden superar el límite. Una opción es controlar el cupo por persona mediante una actualización condicional y conservar solo las referencias activas necesarias. La disponibilidad del ejemplar tiene otro propietario. Si ambas garantías deben ser inmediatas, diseña la coordinación atómica antes de aceptar. Si el negocio permite esperar, representa la reserva pendiente y cómo liberar el cupo si el ejemplar deja de estar disponible.

## Distingue los límites

| Concepto | Pregunta para identificarlo | Ejemplo |
| --- | --- | --- |
| Subdominio | ¿Qué capacidad del negocio estamos resolviendo? | Circulación de libros |
| Contexto delimitado | ¿Dónde tienen un significado coherente estos términos y reglas? | En Circulación interesa el ejemplar prestable, en Catálogo interesa la edición descrita |
| Módulo | ¿Qué responsabilidades cambian juntas dentro del código? | Préstamos y sus operaciones públicas |
| Agregado | ¿Qué datos deben conservar una invariante después de cada escritura? | Cupo de una persona y referencias a sus préstamos activos |

Invierte más esfuerzo en el subdominio que diferencia al negocio. Para capacidades de apoyo o genéricas, adapta soluciones existentes si satisfacen las reglas. Una tabla, una carpeta o una relación entre datos por sí solas dicen poco sobre estos límites.

Respeta la frontera de cada backend. Dentro de ella organiza módulos por responsabilidades. Si el vocabulario o la autoridad cambian entre contextos, conserva modelos separados y haz explícita la traducción. Cambiar la distribución de aplicaciones requiere una decisión de despliegue independiente.

## Traza las relaciones necesarias

Identifica proveedor, consumidor, dato autorizado, contrato y momento en que debe estar disponible. Por ejemplo, Catálogo publica el título de una edición y Circulación decide si presta el ejemplar. Si el título puede llegar tarde, una copia local puede servir para mostrarlo. La reserva de la última copia requiere una decisión del propietario de la disponibilidad.

Cuando un proveedor usa conceptos incompatibles, coloca una traducción en el adaptador del consumidor. Esta **capa anticorrupción** protege el vocabulario local. Si ambos lados acuerdan un contrato estable, comparte solo ese lenguaje publicado. Define cómo tratar versiones y valores desconocidos en los [contratos de integración](backend-boundaries-and-contracts.md).

Para flujos complejos, ordena los hechos ocurridos, identifica qué comando los desencadenó, qué actor lo emitió y qué política reacciona. Busca pasos sin responsable, esperas, rechazos y compensaciones. Para una regla local puede bastar un par de escenarios con el resultado esperado.
