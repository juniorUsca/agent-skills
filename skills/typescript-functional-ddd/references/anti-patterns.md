# Antipatrones y cómo investigarlos

Una coincidencia de nombre sirve para localizar código. Antes de señalar un defecto, sigue una llamada concreta y comprueba la dependencia o regla que se rompe.

## Acoplamiento entre módulos y aplicaciones

| Indicio | Cómo confirmarlo | Corrección |
| --- | --- | --- |
| Una entidad de negocio en `packages/` | Cambiar una regla interna obliga a modificar varios backends | Devolver la entidad a su propietario y separar el contrato público |
| Un `BaseRepository<T>` ofrece las mismas escrituras para cualquier entidad | Buscar si un consumidor puede actualizar una hija directamente o saltarse la versión esperada | Declarar las operaciones que protegen la raíz en `ports/repositories/` y las proyecciones en `ports/readers/` |
| Un puerto exige un SDK, una URL de proveedor o un nombre de cola | Intentar sustituir el adaptador por una función local | Nombrar la capacidad en `ports/gateways/` o el hecho en `ports/publishers/` y llevar la configuración al adaptador |
| Un módulo importa la fábrica de un comando o el repositorio de otro | Comprobar si el consumidor necesita saber cómo se construye la operación | Componerla en `<module>.module.ts` y entregar al consumidor solo la función pública necesaria |
| Abrir conexiones o crear instancias al importar `index.ts` | Cargar el módulo sin arrancar el backend y comprobar si hay efectos | Mover el arranque al propietario del recurso y componer con dependencias explícitas |
| Una importación desde el interior de otro backend | Resolver también los alias y las reexportaciones hasta el archivo final | Definir un puerto del consumidor y un adaptador que use el contrato |
| Importar `Result` exige configurar un cliente o leer el entorno | Seguir las reexportaciones desde el dominio hasta el primer efecto | Importar desde `shared/core/` y mover el recurso técnico a `shared/infrastructure/` |
| `shared/` depende de un tipo propio de Pedidos | Seguir la dependencia incluso si es `import type` | Mantener el contrato específico en Pedidos y parametrizar solo la parte técnica reutilizable |
| Reglas de pedidos en `shared/` o `utils/` | Localizar qué operación cambia si se modifica la función | Mover la regla al módulo responsable y darle un nombre del negocio |
| Dos aplicaciones escriben el mismo dato | Revisar las rutas de escritura y quién controla los cambios de esquema | Asignar un propietario y comunicar el resultado por una operación pública o un evento |

## Reglas mal ubicadas o ausentes

| Indicio | Escenario que conviene probar | Corrección |
| --- | --- | --- |
| Un mismo término cambia de significado según el consumidor | Un pago «confirmado» se interpreta como un pedido listo para despacho | Aclara los dos hechos y tradúcelos en el límite |
| Una captura genérica devuelve `err("ORDER_NOT_FOUND")` | La base de datos deja de responder y el cliente recibe un pedido inexistente | Convierte solo la ausencia verificada en rechazo y propaga la excepción inesperada |
| Un pago sin respuesta se trata como rechazado | El proveedor aceptó el cobro y el cliente solicita otro | Devuelve la incertidumbre con la identidad del intento y concilia su estado |
| El modelo solo contiene datos y cada entrada decide por su cuenta | Una importación acepta lo que el controlador rechaza | Lleva la regla a una función de dominio común y conserva la validación de formato en cada entrada |
| Una conversión de tipos sustituye a una fábrica | Un registro guardado permite confirmar una línea de cantidad cero | Comprueba la forma en el adaptador y reconstruye con las invariantes del modelo |
| El dominio usa el precio actual para explicar una compra antigua | Cambiar el catálogo modifica el importe histórico de un pedido | Conserva el valor aceptado en el momento de la operación |
| Una lectura obsoleta autoriza una escritura | Dos reservas se quedan con la última unidad | Garantiza la condición al escribir en el propietario de las existencias |
| Una consulta sencilla reconstruye el agregado completo | Para mostrar el total se cargan miles de líneas | Devuelve una proyección de lectura con los datos necesarios |
| El sistema anuncia un hecho antes de confirmar el cambio | Se envía un recibo aunque la escritura termine en conflicto | Coordina el registro del hecho con el cambio y entrega solo lo confirmado |

## Responsabilidades mezcladas

Un archivo llamado `order.service.ts` merece atención si valida artículos, consulta inventario, fija precios, cobra y envía mensajes. Traza una operación y reparte las decisiones por su motivo de cambio.

| Acción | Lugar |
| --- | --- |
| Validar el cuerpo HTTP y traducir la respuesta | Controlador y esquema de `infrastructure/inbound/http/<action>/` |
| Comprobar si se admite una línea y calcular el total | Agregado y funciones de dominio |
| Coordinar inventario, pagos y persistencia | Caso de uso y puertos |
| Ejecutar consultas, llamar a proveedores y traducir sus respuestas | Adaptadores de `infrastructure/outbound/` |

Revisa también las importaciones directas de `outbound/` desde `inbound/`, los controladores que consultan directamente una tabla, el dominio que lee variables de entorno y los estados del proveedor que atraviesan el adaptador sin traducción.

## Falsa inmutabilidad y complejidad innecesaria

- Si una función solo copia una propiedad, busca si hay una regla que deba proteger. Cuando solo sea una asignación, haz la copia dentro de la operación que la necesita.
- Si una expresión combina varios efectos y errores, escribe el flujo con variables locales y retornos tempranos. Comprueba que cada fallo detenga los efectos siguientes.
- Si una transición depende del reloj, de un número aleatorio o de un identificador generado allí mismo, pasa ese valor como entrada y prueba el resultado con datos fijos.
- Si la aplicación modifica una entidad hija directamente, comprueba qué invariantes de la raíz podría saltarse.
- Si leer los metadatos de un archivo carga todas sus filas, separa los contadores del procesamiento por lotes.

## Persistencia y efectos externos

Comprueba si una biblioteca compartida ejecuta consultas específicas de pedidos, si las migraciones de varios propietarios se despliegan juntas por accidente y si el mismo evento puede producir dos efectos. Para cada hallazgo, describe el caso que falla y qué prueba demostraría que quedó resuelto.
