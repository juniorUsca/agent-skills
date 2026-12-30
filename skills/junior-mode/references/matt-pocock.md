# Matt Pocock

## Técnicas que puedes seleccionar

| Habilidad | Cuándo elegirla |
| --- | --- |
| `grilling` | Una decisión pendiente justifica una entrevista. Investiga los hechos y espera la confirmación del diseño antes de ejecutarlo. Para una duda aislada, pregunta directamente. |
| `domain-modeling` | Hay que acordar qué significa un término de negocio o qué regla expresa. Puede actualizar el glosario y registrar decisiones si el encargo incluye documentación. |
| `codebase-design` | Hay que decidir qué expone un módulo, qué oculta y dónde probarlo. Para comparar dos diseños concretos, consulta `architect` de Poteto. |
| `diagnosing-bugs` | La causa de un fallo o una degradación es incierta. Reproduce el síntoma y contrasta hipótesis. Si también pidieron corregirlo, reutiliza la reproducción como prueba de regresión cuando sea viable. |
| `tdd` | Desarrolla una funcionalidad por ciclos de prueba e implementación. Antes de escribir pruebas, confirma con el usuario las interfaces públicas que se probarán. Para una regresión local aislada fuera de ese ciclo, considera `poteto-tdd`. |
| `code-review` | Fija la base de comparación. Evalúa el cambio frente a los estándares y la especificación. El procedimiento delega ambas revisiones. Si no puedes delegar, revisa ambos aspectos localmente e indícalo. |
| `pr` | Redacta el cuerpo de un PR con el cambio, la evidencia y los riesgos. Abrirlo requiere su propia autorización. |
| `writing-for-agents` | Decide qué instrucciones necesita un agente y cuándo cargar cada referencia en habilidades, `AGENTS.md` o guías similares. Para lectores humanos, considera `technical-writing`. |

## Procedimientos de invocación explícita

Si el usuario pide un análisis o un borrador, responde en el chat. Antes de publicar, comprueba el gestor del proyecto y las decisiones que exige el procedimiento. Respeta las restricciones del encargo en todos sus pasos.

| Habilidad | Uso y efecto |
| --- | --- |
| `setup-matt-pocock-skills` | Configura el gestor, las etiquetas y la documentación del repositorio. Puede escribir archivos y crear etiquetas. |
| `grill-me` | Inicia una entrevista con `grilling`. |
| `grill-with-docs` | Combina `grilling` y `domain-modeling` para aclarar y documentar decisiones durante la entrevista. |
| `to-spec` | Publica una especificación a partir de decisiones ya discutidas. |
| `to-tickets` | Divide una conversación, plan o especificación en tickets verificables. Confirma el reparto y las dependencias antes de publicar. |
| `triage` | Clasifica tickets existentes y, si corresponde, PR externos. Puede cambiar etiquetas, comentar o cerrar tickets. |
| `implement` | Implementa el alcance pedido en la rama actual. Incluye `tdd`, pruebas, commit, `code-review` y commits de corrección. |
| `implement-spec` | Coordina una especificación completa con tickets vinculados. Delega en worktrees separados, integra en una rama, revisa, gestiona el PR o el cierre de tickets y limpia los worktrees. Ya incluye `tdd` y `code-review`. |
| `improve-codebase-architecture` | Descubre qué módulos conviene rediseñar. Un subagente explora el repositorio. El informe HTML temporal permite elegir dónde profundizar. Puede actualizar el glosario y proponer registros de decisiones. |
| `handoff` | Prepara un resumen temporal para continuar en otro chat, omite datos sensibles y enlaza los artefactos existentes. Para ponerse al día en el mismo chat, considera `ketchup`. |
