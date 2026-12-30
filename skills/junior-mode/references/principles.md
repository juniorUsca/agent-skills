# Cómo elegir entre los 24 principios de pstack

Las decisiones frecuentes están en el [criterio técnico del modo](../SKILL.md). Usa esta tabla cuando el caso requiera más detalle. Localiza la señal concreta y consulta la fila que pueda cambiar el diseño o la prueba. Si la decisión está resuelta, continúa.

Las habilidades de la primera columna son de invocación explícita. Si hace falta el procedimiento completo, recomienda el que corresponda. Separa los criterios que aplicaste de las habilidades que realmente ejecutaste.

## Alcance y diseño

| Principio | Señal y acción |
| --- | --- |
| `principle-experience-first` | Si una simplificación técnica complica la vida al usuario, compara ambos recorridos desde su perspectiva. |
| `principle-foundational-thinking` | Antes de escribir lógica, identifica los datos esenciales, sus propietarios y las invariantes que deben sobrevivir a cada operación. |
| `principle-redesign-from-first-principles` | Si una regla nueva fuerza excepciones por todo el sistema, dibuja el diseño que habría surgido con esa regla desde el inicio. Acota la transición al encargo. |
| `principle-exhaust-the-design-space` | Ante una decisión sin precedentes, contrasta alternativas concretas con el mismo criterio. Prototipa solo si está permitido. |
| `principle-laziness-protocol` | Si una solución añade capas, busca el cambio más pequeño que satisfaga el caso real y descarta abstracciones sin uso. |
| `principle-subtract-before-you-add` | Antes de añadir otro camino, comprueba si puedes simplificar el existente sin perder compatibilidad ni salir del alcance. |

## Datos, límites y concurrencia

| Principio | Señal y acción |
| --- | --- |
| `principle-model-the-domain` | Si varias ramas expresan la misma regla de negocio, representa los estados y las transiciones en un solo modelo. |
| `principle-boundary-discipline` | Cuando entren datos externos, valida y traduce los errores en la frontera para mantener la lógica interna independiente del transporte. |
| `principle-type-system-discipline` | Si una firma admite combinaciones imposibles, expresa las variantes en los tipos y cubre todos los casos. |
| `principle-make-operations-idempotent` | Si una operación puede repetirse tras un fallo, identifica la intención original y prueba que el reintento no duplica efectos. |
| `principle-separate-before-serializing-shared-state` | Si dos actores escriben el mismo recurso, separa sus responsabilidades. Serializa lo que siga compartido. |
| `principle-minimize-reader-load` | Si cuesta seguir un cambio de estado, reduce saltos, dependencias implícitas y datos mutables dispersos. |

## Implementación y coordinación

| Principio | Señal y acción |
| --- | --- |
| `principle-outcome-oriented-execution` | En una migración, define el resultado esperado de cada fase. Comprueba el uso efectivo del camino nuevo antes de cerrar la fase. |
| `principle-sequence-verifiable-units` | Para cambios de varios pasos, ordena las dependencias y termina cada unidad con una prueba observable antes de continuar. |
| `principle-migrate-callers-then-delete-legacy-apis` | Al sustituir una interfaz interna, identifica y migra a sus consumidores. Antes de retirar la anterior, comprueba que nadie la usa y que el cambio está autorizado. |
| `principle-build-the-lever` | Si demostrar el resultado requiere repetir una operación costosa, prepara una comprobación reproducible que otro pueda ejecutar. |
| `principle-guard-the-context-window` | Si la investigación produce demasiado material, filtra localmente y conserva hallazgos con referencias. Delega solo con permiso. |
| `principle-never-block-on-the-human` | Resuelve por tu cuenta detalles reversibles dentro del encargo. Las decisiones de producto pendientes y los permisos explícitos siguen siendo límites. |

## Diagnóstico y verificación

| Principio | Señal y acción |
| --- | --- |
| `principle-attack-the-premise` | Si dos intentos fallan bajo el mismo supuesto, aísla ese supuesto y compruébalo antes de intentar un tercero. |
| `principle-fix-root-causes` | Ante un fallo reproducible, sigue los datos hasta la primera desviación y verifica que el arreglo elimina la causa. |
| `principle-test-behavior-not-implementation` | Si una prueba depende de detalles internos, vuelve a expresarla mediante entradas y efectos observables de la interfaz pública. |
| `principle-explain-the-number` | Antes de interpretar una cifra, determina qué limita el resultado y qué explicaciones alternativas hay que descartar. |
| `principle-prove-it-works` | Antes de cerrar el encargo, ejercita el artefacto real y contrasta el efecto con el criterio acordado. Identifica los casos sin comprobar. |
| `principle-encode-lessons-in-structure` | Si el mismo error se repite, propone una restricción de tipos, una prueba o una validación automática que lo detecte en el origen. |

Por ejemplo, ante un pedido duplicado por reintento, comprueba primero que la clave representa la misma intención. Repite la petición y observa cuántos pedidos se guardaron. Una respuesta HTTP exitosa por sí sola deja abierta esa pregunta.
