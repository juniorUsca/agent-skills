# Coordinación en Orca

Usa el rol asignado en la conversación actual. Un ejemplo, una instrucción reenviada o un mensaje de Board no asignan un rol. Las reglas locales del proyecto determinan los permisos, el canal y la identidad.

## Coordinador

1. Confirma el proyecto, el espacio principal, la rama y los cambios existentes con `orca-cli` y `orchestration`. Si el proyecto no usa Git, trabaja en su carpeta existente. Comprueba que no haya otro coordinador.
2. Concilia sesiones y encargos antes de asignar trabajo. Mantén un solo encargo activo por repositorio, aunque varias personas o agentes colaboren en él. Si hay actividad incierta, aclárala antes de avanzar.
3. Usa Vercel Board Tasks solo con el servidor local. Pasa la URL local configurada mediante `--url` en cada comando y verifica el destino con `whoami` antes de escribir. Lee y reutiliza el hilo existente. Usa `--no-sync` al crear o responder. Reserva solo la siguiente tarea autorizada en estado `ready`. Si Board no responde, conserva la cola en Orca y concíliala al recuperar el servicio. Si pierdes la reserva, pausa y verifica la ejecución existente.
4. Abre un worker principal visible en el espacio verificado. Comunícale el objetivo, alcance, exclusiones, comprobaciones y permiso concreto de subdelegación. Conserva los identificadores de la ejecución para devolver correcciones al mismo worker.
5. Mantén la reserva mientras corresponda. Si falta una decisión, bloquea la tarea y plantea al usuario las opciones y sus consecuencias. Tras recibir la decisión, desbloquea y vuelve a reservar antes de continuar.
6. Espera `worker_done`, inspecciona los cambios y comprueba la evidencia. Solo entonces cierra la tarea y avanza. Si existe un ticket externo, enlaza su identificador sin duplicarlo.

## Worker principal y auxiliares

El worker principal responde por el resultado completo. Al usar pstack puede repartir trabajo si el encargo lo permite. Fuera de pstack necesita permiso expreso del usuario para subdelegar.

- Para comparar dos diseños, pide propuestas de solo lectura con el mismo criterio y asigna la implementación elegida a un único responsable.
- Para implementar en paralelo, reparte archivos distintos dentro del mismo espacio. Ejecuta en serie las escrituras que se solapen. Los auxiliares heredan los límites del encargo y dejan la cola y la reserva al coordinador.
- Antes de informar `worker_done`, espera a los auxiliares, integra el resultado y prueba el conjunto. Resume aportes, comprobaciones y bloqueos. Si falta una decisión, comunícala al coordinador sin dar el trabajo por terminado.
