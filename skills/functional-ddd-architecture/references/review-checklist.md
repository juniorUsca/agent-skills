# Lista de revisión

Aplica las comprobaciones relacionadas con el encargo. Distingue un defecto reproducible, una decisión pendiente y una preferencia de estilo.

## Modelo y contexto

- [ ] Hay una intención de negocio identificable, un responsable de decidir y ejemplos que distinguen aceptación y rechazo.
- [ ] Los nombres mantienen su significado dentro del contexto. Los términos de otros contextos se traducen al entrar.
- [ ] La documentación está en español. El código y las pruebas siguen las [convenciones de nombres](module-blueprints.md#idioma-y-nomenclatura) en inglés para proyectos nuevos o las del proyecto existente. Los nombres publicados se conservan.
- [ ] Las reglas confirmadas se distinguen de las suposiciones y del comportamiento histórico. Ninguna plantilla determina políticas del negocio.
- [ ] El límite del agregado responde a una necesidad de consistencia. Las referencias a otras raíces y las copias históricas tienen un motivo.
- [ ] Un flujo que permite demoras tiene un responsable de resolver los estados pendientes y los fallos parciales.

## TypeScript

- [ ] En ejemplos y proyectos nuevos, la configuración efectiva activa `strict`, `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes` y mantiene `strictNullChecks` activo. En proyectos existentes se identifican las diferencias y su impacto por aplicación o paquete.
- [ ] Los accesos por índice contemplan la ausencia o tienen una garantía comprobada. Las actualizaciones distinguen omitir un campo de asignarle un valor explícito. Las aserciones de tipos no ocultan un dato que pueda faltar.

## Estructura y dependencias

- [ ] En un backend independiente, la aplicación resuelve sus utilidades locales sin exigir `apps/`, `packages/` ni un espacio de trabajo.
- [ ] En un monorepo, cada aplicación importa las entradas públicas de sus dependencias. La resolución de paquetes funciona con las herramientas del proyecto.
- [ ] `src/shared/core/` contiene solo primitivas puras y `src/shared/infrastructure/` solo recursos técnicos reutilizados. Ninguna de las dos ramas importa módulos de negocio.
- [ ] Las importaciones de código compartido desde dominio y aplicación se limitan a `shared/core/` o su paquete puro equivalente. Revisa también los alias y las reexportaciones.
- [ ] Las reglas y objetos de valor tienen un propietario de negocio. Una utilidad local se extrae solo si se comprueba una necesidad común.
- [ ] Cada módulo conserva `domain/`, `application/` e `infrastructure/`. El archivo `<module>.module.ts` compone las dependencias internas y devuelve las operaciones bajo `commands` y `queries`.
- [ ] `index.ts` es la única entrada pública. Exporta la fábrica y los tipos acordados sin abrir conexiones al importar ni exponer fábricas internas, repositorios o agregados.
- [ ] Las entradas de `infrastructure/inbound/` validan el formato y llaman a un comando o consulta. Evitan acceder directamente a clientes, repositorios y adaptadores de salida.
- [ ] Cada endpoint reúne controlador, pruebas y esquema cuando corresponda en `infrastructure/inbound/http/<action>/`. El archivo `<resource>.routes.ts` vincula cada método y ruta con el controlador correcto una sola vez y deja las decisiones de negocio al dominio.
- [ ] Cada consumidor se agrupa con sus pruebas en `infrastructure/inbound/consumers/<event>/`. Valida el evento con el contrato disponible, delega en el comando y distingue entre confirmar, reintentar y apartar un mensaje inválido.
- [ ] La identificación de duplicados y el efecto local se guardan de forma atómica. La confirmación de entrega ocurre después de asegurar el efecto. Una nueva entrega tras perder la confirmación conserva el resultado.
- [ ] Las salidas de `infrastructure/outbound/` implementan los puertos y traducen los datos y fallos externos. Las conversiones de formato viven junto al adaptador correspondiente.
- [ ] Los publicadores se agrupan en `infrastructure/outbound/publishers/<family>/` cuando coinciden destino y garantías de entrega. Cada evento conserva su contrato público y su identidad al reintentar.
- [ ] Los webhooks se agrupan por proveedor y las tareas por operación. Las entradas delegan en la aplicación y toleran repeticiones según su contrato.
- [ ] Cada pasarela agrupa su adaptador, pruebas y archivos auxiliares en `infrastructure/outbound/gateways/<integration>/`. El puerto pertenece al consumidor. Los clientes y formatos externos quedan dentro de la integración y los errores de transporte se distinguen de los rechazos de negocio.
- [ ] Los adaptadores de persistencia, sus mapeadores y sus pruebas se agrupan en `infrastructure/outbound/persistence/<aggregate>/`. Las lecturas que combinan distintos tipos de agregado viven en `persistence/projections/` y respetan la propiedad de los datos.
- [ ] El arranque conecta los módulos sin ciclos. Cada consumidor recibe las operaciones que necesita y las solicitudes mantienen aislados sus datos.
- [ ] Cada raíz reúne sus entidades hijas, errores, eventos y pruebas en `domain/aggregates/<aggregate>/`. Las otras raíces respetan ese límite y los conceptos compartidos tienen el mismo significado.
- [ ] Los alias de utilidades compartidas y módulos apuntan a entradas públicas del backend correcto. Las importaciones internas cercanas son relativas. Los nombres se resuelven al comprobar tipos, ejecutar la aplicación y correr las pruebas.
- [ ] Las importaciones y reexportaciones respetan la dirección de dependencias, incluidos los alias. Las API públicas ocultan los detalles internos tanto en los datos devueltos como en las declaraciones de tipos.
- [ ] Las entidades, objetos de valor, agregados y casos de uso se mantienen en su backend. Los contratos compartidos contienen solo datos de integración.

## Dominio y aplicación

- [ ] Se puede identificar qué operación protege cada regla y qué estados debe rechazar.
- [ ] Los objetos de valor se comparan por significado y las entidades por identidad. Las variantes exigen los datos propios de cada estado.
- [ ] Creación y reconstrucción protegen las invariantes comunes. Leer datos anteriores evita repetir el alta, reevaluar sus condiciones históricas y producir eventos nuevos.
- [ ] Todas las entradas, incluidos los procesos en segundo plano, aplican la misma decisión. Los permisos y las reglas de titularidad se comprueban donde corresponda.
- [ ] `application/commands/` y `application/queries/` agrupan cada operación con sus pruebas. La clasificación refleja la intención, aunque un comando devuelva datos.
- [ ] Cada comando y consulta recibe un único objeto tipado de solo lectura, incluso con un campo. Sus valores anidados y colecciones también son inmutables. Las dependencias se inyectan por separado.
- [ ] Los puertos de `application/ports/` están agrupados por responsabilidad en `repositories/`, `readers/`, `gateways/` o `publishers/`. Cada contrato pertenece al consumidor y limita las operaciones a las necesarias.
- [ ] Los nombres y tipos de los puertos expresan operaciones del negocio. Clientes, formatos del proveedor y mecanismos de entrega permanecen en los adaptadores.
- [ ] Las consultas reciben puertos de lectura, respetan permisos y devuelven proyecciones sin modificar el estado de negocio ni publicar eventos.
- [ ] Los comandos comprueban las condiciones de escritura con el estado vigente del propietario, incluso si la interfaz ya consultó una proyección.
- [ ] Las transiciones son puras, preservan el objeto original y controlan los cambios de entidades hijas que afectan a la raíz.
- [ ] Las colecciones potencialmente grandes admiten paginación, lectura progresiva o lotes.
- [ ] Cada fábrica recibe un único objeto tipado de solo lectura con las dependencias necesarias, incluso con una sola. Las pruebas pueden sustituirlas sin configurar un registro global.
- [ ] Los contratos públicos declaran sus retornos, incluidos los resultados asíncronos y los errores esperados. La inferencia interna no altera la API.
- [ ] Los casos de uso detienen los efectos incompatibles con un rechazo.
- [ ] Cada error esperado que requiere una decisión se expresa con `Result<T, E>` o el equivalente del proyecto. El consumidor cubre sus variantes y conserva la identidad de las operaciones inciertas.
- [ ] Los fallos inesperados se propagan como excepciones. Ninguna captura genérica los transforma en ausencia, rechazo de negocio o éxito. La respuesta pública oculta el diagnóstico técnico.
- [ ] Las clases tienen una justificación concreta de integración. El dominio se puede probar sin iniciar servicios externos.

## Identidad y operación

- [ ] Los identificadores incompatibles se distinguen por tipo cuando su confusión sea relevante. Los adaptadores validan los datos al deserializar.
- [ ] El contexto se crea por ejecución. La autenticación y los permisos limitan también el acceso a los datos. Las pruebas intentan cruzar dos ámbitos.
- [ ] Registros y trazas excluyen datos privados. Las etiquetas métricas tienen valores acotados. Un fallo de telemetría opcional conserva el resultado original.

## Integraciones y datos

- [ ] Cada adaptador valida los datos externos y traduce los estados y errores del proveedor. La aplicación distingue rechazo, ausencia, conflicto, fallo técnico y resultado desconocido según el contrato.
- [ ] Los contratos de salida se comprueban con campos privados adicionales. Al reutilizar la entrada durante una espera se mantiene la identidad del intento enviado.
- [ ] La unidad de trabajo confirma solo al terminar todo el cambio. Un rechazo o fallo revierte las escrituras. Las llamadas remotas permanecen fuera de la transacción.
- [ ] Cada proceso prolongado puede reanudarse con su estado, plazo e identidades. Las compensaciones admiten duplicados y contemplan respuestas tardías.
- [ ] Productor y consumidor conviven durante la migración. Hay criterios de retirada, reversión y tratamiento para versiones desconocidas o históricas.
- [ ] Las escrituras concurrentes mantienen la invariante. Todas las rutas participan en la misma garantía de escritura.
- [ ] Los eventos internos se traducen a contratos públicos mínimos. Un cambio no confirmado nunca se comunica como exitoso.
- [ ] Cuando la entrega es necesaria, el cambio y el mensaje pendiente se confirman juntos o existe una garantía equivalente. Se puede recuperar una caída antes o después del envío. Los duplicados y mensajes atrasados tienen tratamiento explícito.
- [ ] Los contratos se prueban desde el consumidor y el productor. El flujo contempla reintentos y entregas repetidas cuando correspondan.
- [ ] Si existe almacenamiento, los clientes, las sentencias de acceso a datos, las claves y los formatos de registros se mantienen en infraestructura.
- [ ] Cada backend controla los cambios de sus datos y las definiciones correspondientes. Si no hay motor definido, su ausencia por sí sola no constituye un defecto.

## Pruebas y evolución

- [ ] Las pruebas cubren límites, secuencias relevantes y efectos ausentes tras un rechazo. Se distingue lo probado en memoria de lo comprobado con adaptadores reales.
- [ ] Al refactorizar, se conservan los contratos públicos acordados y se comprueban las rutas anteriores y nuevas sin duplicar efectos.

## Cómo comunicar el resultado

Para cada defecto indica el archivo, la operación afectada, el efecto observable y el cambio mínimo que lo resolvería. Prioriza riesgos para los datos y las reglas de negocio. Indica qué verificaste y qué faltó comprobar. Si no encuentras problemas, precisa el alcance revisado.
