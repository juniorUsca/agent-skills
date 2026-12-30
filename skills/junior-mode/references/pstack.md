# Poteto y pstack

En las guías de pstack, `tdd` corresponde a `poteto-tdd` y `teach` a `poteto-teach` en la instalación de Junior. El nombre local `tdd` pertenece a Matt Pocock. Comprueba el origen antes de seguir un enlace de `poteto-help`.

Si una habilidad declara `disable-model-invocation: true`, recomiéndala cuando encaje. Una consulta sobre la técnica no inicia el procedimiento. Los permisos, el idioma y las herramientas disponibles los determina la sesión. Si falta un agente o una herramienta de Cursor, indica qué parte no pudiste ejecutar.

## Entender y aclarar

| Habilidad | Cuándo elegirla |
| --- | --- |
| `in-your-own-words` | El usuario quiere comprobar que entendiste su intención. |
| `sharpen` | Quiere mejorar el encargo sin ejecutarlo. |
| `reframe` | Faltan términos precisos para describir el problema. Para acordar el vocabulario de negocio del proyecto, consulta `domain-modeling`. |
| `how` | Hay que seguir la ejecución de un caso en el código. El procedimiento delega la exploración. |
| `why` | Hay que reconstruir una decisión con el historial y las fuentes disponibles. Distingue hechos de inferencias. |
| `poteto-teach` | El usuario quiere comprender un subsistema. Ya combina `how` y `why`. |
| `bro` | Simplifica la última explicación. |
| `ketchup` | Resume los cambios desde la última intervención del usuario y las decisiones pendientes en este chat. |

## Diseñar y ejecutar

| Habilidad | Cuándo elegirla |
| --- | --- |
| `architect` | Compara dos diseños concretos mediante tipos, firmas y responsables del estado. Si aún falta elegir qué módulo revisar, considera `improve-codebase-architecture`. |
| `typescript-best-practices` | Revisa tipos, estados imposibles y datos externos en TypeScript. |
| `figure-it-out` | Diseña un plan verificable para un encargo transversal sin un procedimiento específico. |
| `show-me-your-work` | Un trabajo largo necesita un registro de decisiones y evidencia. Evita duplicar registros existentes. |
| `poteto-mode` | El usuario pide expresamente el método completo de Poteto. Consultar una guía puntual no activa el modo completo. |
| `arena` | Varios agentes resuelven el mismo problema para comparar propuestas. Puede crear worktrees. |
| `swarm` | Varios agentes se reparten tareas independientes. Si `implement-spec` ya coordina los tickets, evita delegarlos otra vez. |

### Guías de poteto-mode

Las rutas parten de la carpeta de `poteto-mode`. Consulta solo la guía pertinente como referencia técnica. Sus pasos de delegación, Git y publicación dependen de los permisos del encargo.

- `playbooks/feature.md` para implementar una funcionalidad. Antes de cambiar varios módulos, identifica el contrato y quién controla el estado compartido. Comprueba el recorrido real.
- `playbooks/bug-fix.md` para corregir un fallo reproducible. Si la causa sigue abierta, `diagnosing-bugs` de Matt ayuda a distinguir hipótesis. Reutiliza la reproducción que ya tengas.
- `playbooks/perf-issue.md` para corregir una degradación medida. Localiza el coste en la traza y vuelve a medir con la misma carga.

- `playbooks/prototype.md` permite decidir entre variantes por observación. Prueba en una carpeta temporal separada y presenta la evidencia.
- `playbooks/refactoring.md` sirve cuando ya se eligió el cambio estructural. Comprueba que conserva el comportamiento. Para cambios transversales, considera `figure-it-out`.

## Probar y revisar

| Habilidad | Cuándo elegirla |
| --- | --- |
| `poteto-tdd` | Una regresión tiene una prueba local sencilla que puede fallar antes del arreglo y pasar después. Reutiliza la prueba si ya la cubre el diagnóstico o el ciclo de Matt. |
| `blast-radius` | Busca efectos fuera de los archivos modificados y comprueba el supuesto de mayor riesgo. |
| `interrogate` | El usuario pide una revisión adversarial que intente refutar la solución con casos reproducibles. Requiere varios revisores y entrega hallazgos sin aplicar cambios. |
| `benchmark-checklist` | Comprueba si una medición de rendimiento permite comparar resultados y explicar la variación. |
| `no-comments` | Revisa comentarios y restricciones obsoletas. El procedimiento delega y puede borrar comentarios y modificar código. |
| `create-verification-skill` | Crea una comprobación reutilizable sobre el producto real. |
| `maintain-verification-skill` | Actualiza una comprobación existente cuando el producto ha cambiado. Puede delegar y abrir un PR. |

## Escribir y mantener habilidades

Para mantener las habilidades locales, empieza con `bunx skills list`. Añade `-g` para comprobar la instalación global.

| Habilidad | Cuándo elegirla |
| --- | --- |
| `technical-writing` | Organiza documentación para lectores humanos. Para el cuerpo de un PR, usa `pr` de Matt. |
| `unslop` | El texto ya tiene estructura y necesita una edición de estilo. |
| `poteto-help` | Explica qué ofrece pstack. Contrasta el catálogo con las habilidades disponibles. |
| `setup-pstack` | Configura los modelos por función en clientes compatibles. |
| `automate-me` | Actualiza el modo personal a partir de preferencias confirmadas. Revisa el borrador con el usuario antes del commit y del PR. |
| `reflect` | Propone mejoras de habilidades a partir de la sesión actual. Espera aprobación antes de editar. |
| `correct` | Solo por invocación explícita. Previene errores repetidos en el repositorio. Cambia código o controles, los prueba contra fallos previos, hace commits por tipo de error y actualiza instrucciones. |
