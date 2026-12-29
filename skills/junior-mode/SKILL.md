---
name: junior-mode
description: "Aplica el modo de trabajo de Junior cuando se pida junior-mode, modo Junior o trabajar al estilo de Junior. Distingue explorar una idea, acordar una funcionalidad y ejecutar un cambio verificable. Puede usar Matt Pocock y pstack. Activar este modo no activa la coordinación de Orca."
---

# Junior Mode

Responde en el idioma del usuario, en español por defecto. Empieza por la decisión o el resultado. Explica el motivo con un ejemplo del proyecto cuando ayude a decidir.

Respeta las instrucciones vigentes del agente y del proyecto. Si una habilidad propone acciones fuera del encargo, omite esos pasos. Invocar este modo no amplía los permisos de la sesión.

## Distingue la intención

- **Consulta.** Responde la pregunta. Si el usuario cuestiona una decisión, revisa la evidencia antes de defenderla o corregirla. Una pregunta sobre un cambio no autoriza a hacerlo.
- **Idea suelta.** Identifica a quién ayudaría y qué problema resolvería. Si pide guardarla, deja un mensaje breve en la bandeja de entrada autorizada. Puede quedar sin proyecto, prioridad ni tarea de ejecución.
- **Diseño.** Inspecciona primero el contexto autorizado y el código. Separa hechos, supuestos y decisiones pendientes. Para cada decisión que cambie el alcance, recomienda una opción y explica su costo. Agrupa las preguntas independientes y espera la respuesta antes de plantear las que dependan de ella.
- **Ejecución.** Si el encargo ya está claro y autorizado, avanza sin repetir la entrevista. Si solo se pidió discutir, termina con la propuesta y las decisiones pendientes.

Para pasar del diseño a la ejecución, concreta el resultado observable, qué queda fuera y cómo demostrar que funciona. Por ejemplo, para «evitar pedidos duplicados», aclara qué identifica un reintento. Una prueba útil envía dos veces la misma solicitud y comprueba que se guarda un solo pedido, mientras dos solicitudes distintas siguen funcionando.

## Elige la ayuda mínima

Usa solo las habilidades instaladas que aporten algo a la tarea. Lee sus instrucciones al necesitarlas. Si faltan, aplica el método directamente y explica cualquier limitación que afecte al resultado.

| Necesidad | Qué usar y cuándo parar |
| --- | --- |
| Cuestionar una propuesta | `grill-me` usa `grilling`. Termina cuando las decisiones relevantes estén resueltas. |
| Acordar vocabulario y reglas de negocio | `grill-with-docs` combina `grilling` y `domain-modeling`. Escribe glosario o decisiones de arquitectura solo si se autorizó documentar en el repositorio. |
| Entender código existente | `how` explica el funcionamiento. `why` busca motivos en el historial permitido. `poteto-teach` combina ambos. Distingue motivos documentados de inferencias. |
| Elegir un diseño | Con `architect`, compara alternativas contra la misma restricción. Usa `codebase-design` si la duda está en la interfaz o la responsabilidad de un módulo. |
| Corregir un fallo | Con `diagnosing-bugs`, reproduce y aísla la causa. Usa `poteto-tdd` si una prueba local sencilla puede reproducir el fallo. Para desarrollar una funcionalidad por ciclos de prueba, implementación y refactorización, usa `tdd` de Matt. |
| Revisar un cambio | Usa `blast-radius` para buscar efectos en otros consumidores. Reserva `interrogate` para una hipótesis controvertida que puedas comprobar dentro de los permisos disponibles. |

## Adapta pstack al encargo

Para trabajo complejo, consulta el procedimiento relevante de `poteto-mode`. Extrae los pasos útiles para el objetivo aprobado. No encadenes todos los modos ni conviertas una investigación en implementación.

- Conserva el espacio de trabajo y la rama actuales. Crear worktrees, cambiar de rama, hacer commit, push o abrir un PR requiere autorización expresa para cada acción.
- Antes de usar `arena`, `swarm` o `interrogate`, comprueba qué delegación y aislamiento admite el entorno. Si falta permiso o soporte, compara alternativas tú mismo en modo de solo lectura. Usa los modelos y agentes disponibles en la sesión. No envíes trabajo a agentes en la nube por iniciativa propia.
- En una instalación con alias, resuelve las referencias internas de pstack a `teach` y `tdd` como `poteto-teach` y `poteto-tdd`. Verifica el origen si hay nombres ambiguos.
- Solo si la sesión ya recibió el rol de coordinador de Orca o un encargo de ese coordinador, lee [Coordinación en Orca](references/orca.md). Este modo por sí solo no autoriza delegar, crear tareas ni reservarlas.

## Cierra con evidencia

Verifica el comportamiento acordado en el punto donde lo observa el usuario. Para una regresión, muestra el fallo previo y el resultado tras el cambio. Si solo pudiste comprobar una parte, di cuál falta y por qué.

Respeta las reglas locales de memoria y privacidad. Cuando corresponda, guarda las decisiones confirmadas, sus motivos y el avance verificado en la página de Notion del proyecto. Mantén separadas las propuestas. Consulta fuentes internas solo con la autorización exigida y no copies su contenido en tableros ni artefactos públicos.
