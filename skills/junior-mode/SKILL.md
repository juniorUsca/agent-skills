---
name: junior-mode
description: "Aplica el modo de trabajo de Junior cuando se pida junior-mode, modo Junior o trabajar al estilo de Junior. Distingue explorar, diseñar y ejecutar. Elige las habilidades de Matt Pocock y los procedimientos y principios de pstack pertinentes para el encargo. La coordinación de Orca requiere una asignación aparte."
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

Elige por el resultado pedido. Usa la tabla de Matt para discutir, modelar y desarrollar con pruebas. Para pstack, elige la fila que resuelva la necesidad actual. Combina habilidades solo cuando una dependa de otra o quede una pregunta distinta por resolver.

Comprueba la disponibilidad por nombre y lee el `SKILL.md` correspondiente solo cuando lo necesites. Respeta las condiciones de activación del cliente y de cada habilidad. Si falta una herramienta o un permiso, realiza la parte posible directamente y señala qué no pudiste verificar. No instales dependencias ni simules herramientas.

### Matt Pocock

| Necesidad | Qué usar y cuándo parar |
| --- | --- |
| Cuestionar una propuesta | `grill-me` usa `grilling`. Termina cuando las decisiones relevantes estén resueltas. |
| Acordar vocabulario y reglas de negocio | `grill-with-docs` combina `grilling` y `domain-modeling`. Escribe glosario o decisiones de arquitectura solo si se autorizó documentar en el repositorio. |
| Delimitar un módulo | Usa `codebase-design` si la duda está en la interfaz o la responsabilidad del módulo. |
| Aislar la causa de un fallo | Con `diagnosing-bugs`, reproduce el síntoma y descarta hipótesis con evidencia. |
| Desarrollar comportamiento nuevo | Usa `tdd` de Matt para ciclos de prueba, implementación y refactorización. |

## Adapta pstack al encargo

Las siguientes 28 habilidades son opciones. Para una pregunta puntual, ve directo a la que corresponda. Para trabajo técnico, consulta también la [selección de principios](references/principles.md) al tomar una decisión de diseño, implementación, delegación o verificación. Lee únicamente los principios que cambien esa decisión.

En las recetas de pstack, resuelve `teach` y `tdd` como `poteto-teach` y `poteto-tdd` en instalaciones con alias. Verifica el origen si hay dudas. Si la ayuda, la configuración o un procedimiento sugieren una habilidad ajena a esta selección, omite esa sugerencia salvo petición expresa.

### Aclarar y entender

| Habilidad | Cuándo usarla y qué entregar |
| --- | --- |
| `in-your-own-words` | Si pide comprobar que lo entendiste, reformula el problema y el resultado esperado antes de proponer soluciones. |
| `sharpen` | Si pide mejorar un encargo, devuelve un prompt con restricciones y comprobaciones precisas. Termina sin ejecutarlo. |
| `reframe` | Si falta el vocabulario para describir una idea, contrasta términos con fuentes verificables y reformula la idea. |
| `how` | Para explicar el comportamiento actual, sigue un caso concreto desde la entrada hasta el efecto y señala dónde ocurre. |
| `why` | Para explicar una decisión, busca evidencia en el historial permitido. Separa lo documentado de lo inferido. |
| `poteto-teach` | Si quiere aprender un subsistema, combina el recorrido de `how` con los motivos de `why` en un ejemplo. |
| `bro` | Si no se entendió la última respuesta, vuelve a explicarla en pocas palabras y sin jerga. |
| `ketchup` | Si vuelve a este chat, resume lo que cambió desde su último mensaje y qué decisiones están pendientes. Limítate a esta sesión. |

### Diseñar y ejecutar

| Habilidad | Cuándo usarla y qué entregar |
| --- | --- |
| `poteto-mode` | Para un encargo complejo, elige el procedimiento de su carpeta `playbooks/` que corresponde a la intención actual. Por ejemplo, usa `investigation.md` para investigar, `bug-fix.md` para corregir o `feature.md` para implementar. Detente al alcanzar el objetivo pedido. |
| `figure-it-out` | Si ningún procedimiento cubre una tarea transversal, divídela en hipótesis, comprobaciones y criterios de salida. |
| `architect` | Antes de cambiar límites entre módulos, compara diseños bajo la misma restricción y explica quién será responsable del estado. |
| `typescript-best-practices` | Al modificar TypeScript, comprueba tipos, estados inválidos y datos externos en las fronteras afectadas. |
| `arena` | Si hay soluciones competidoras, contrástalas con el mismo caso de prueba y elige una. En un espacio compartido, compara propuestas de solo lectura antes de asignar la implementación. |
| `swarm` | Si hay partes independientes y permiso para delegar, reparte alcances separados, espera los resultados y verifica la integración. |
| `show-me-your-work` | En un trabajo largo que requiera trazabilidad, registra decisión, motivo, evidencia y resultado en el destino autorizado. Evita duplicar el registro o publicar datos privados. |

### Probar y revisar

| Habilidad | Cuándo usarla y qué entregar |
| --- | --- |
| `poteto-tdd` | Si una prueba local sencilla reproduce una regresión, muéstrala fallando antes del arreglo y pasando después. |
| `blast-radius` | Ante un cambio con consumidores indirectos, identifica qué podría romperse fuera del diff y prueba el supuesto más arriesgado. |
| `interrogate` | Si se cuestiona un diseño o cambio, intenta refutarlo con una prueba o reproducción. Separa fallos demostrados de riesgos sin confirmar. |
| `benchmark-checklist` | Antes de afirmar una mejora, comprueba que ambas mediciones hacen el mismo trabajo y documenta las condiciones y la variación. |
| `no-comments` | Al revisar comentarios, distingue restricciones reales de explicaciones obsoletas. Si falta el agente especializado, revisa manualmente. Edita solo dentro del alcance. |
| `create-verification-skill` | Si piden una verificación reutilizable y el proyecto carece de ella, crea una habilidad local que ejercite el flujo real y compruebe su efecto. |
| `maintain-verification-skill` | Si ya existe esa habilidad, reproduce la discrepancia entre la guía y el producto. Corrige la guía solo si el comportamiento actual es el esperado. |

### Escribir y ajustar el modo

| Habilidad | Cuándo usarla y qué entregar |
| --- | --- |
| `technical-writing` | Para una guía, referencia o descripción técnica, organiza el contenido por la tarea y el público. Verifica los ejemplos. |
| `unslop` | Al pulir texto, elimina relleno y repeticiones sin perder condiciones, incertidumbre ni evidencia. |
| `poteto-help` | Para una consulta sobre pstack, comprueba la instalación y recomienda una opción disponible con un ejemplo. No lances el trabajo. |
| `setup-pstack` | Solo al pedir configuración, comprueba los modelos y capacidades reales del cliente. Acuerda presupuesto y roles antes de guardar cambios persistentes. |
| `automate-me` | Al personalizar este modo, parte de las preferencias explícitas y fuentes autorizadas. Propón cambios en el repositorio de origen. No consultes otros chats ni edites copias instaladas sin autorización expresa. |
| `reflect` | Al pedir una retrospectiva, identifica en la sesión actual qué corrección cambiaría una decisión futura. Propón el ajuste concreto y espera aprobación para editarlo. |

## Límites de ejecución

- Conserva el espacio de trabajo y la rama actuales. Crear worktrees, cambiar de rama, hacer commit, push o abrir un PR requiere autorización expresa para cada acción. Un procedimiento de entrega no concede ese permiso.
- Comprueba los permisos antes de cualquier paso que lance agentes. Si falta delegación o aislamiento, investiga y compara en serie dentro del alcance. No simules un panel independiente. Usa modelos disponibles en la sesión y evita agentes en la nube salvo petición expresa.
- Si el usuario asignó a esta sesión la coordinación de Orca o recibiste un encargo de ese coordinador, lee [Coordinación en Orca](references/orca.md) antes de ejecutar. Este modo por sí solo no autoriza delegar, crear tareas ni reservarlas.

## Cierra con evidencia

Verifica el comportamiento acordado en el punto donde lo observa el usuario. Para una regresión, muestra el fallo previo y el resultado tras el cambio. Si solo pudiste comprobar una parte, di cuál falta y por qué.

Respeta las reglas locales de memoria y privacidad. Cuando corresponda, guarda las decisiones confirmadas, sus motivos y el avance verificado en la página de Notion del proyecto. Mantén separadas las propuestas. Consulta fuentes internas solo con la autorización exigida y no copies su contenido en tableros ni artefactos públicos.
