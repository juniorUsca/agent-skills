# Paquetes compartidos y propiedad de los datos

## ¿A quién le corresponde este archivo?

Pregúntate quién tiene autoridad para cambiar su significado. Si cambia cuando cambia una regla de negocio de un backend, ubícalo en el módulo que aplica esa regla. Si expresa un acuerdo entre aplicaciones, define un contrato. Si solo resuelve una necesidad técnica común, considera una biblioteca compartida.

## Código compartido dentro del backend

Esta distribución se aplica tanto a un backend independiente como a la raíz de una aplicación dentro de un monorepo.

| Necesidad | Ubicación | Qué queda en el módulo |
| --- | --- | --- |
| Expresar un resultado o distinguir tipos de valores | `src/shared/core/result.ts` y `brand.ts` | Errores de negocio, identificadores y fábricas de objetos de valor |
| Describir una página de resultados | `src/shared/core/pagination.ts` | Filtros, orden y restricciones de acceso de la consulta |
| Configurar un cliente de almacenamiento | `src/shared/infrastructure/database/` | Repositorios, lectores y traducción de registros |
| Leer configuración, registrar actividad o conectar con mensajería | `src/shared/infrastructure/config/`, `logger/` o `messaging/` | Políticas, mensajes de integración, consumidores y publicadores del módulo |

Antes de extraer código, identifica los consumidores reales y comprueba que cambiaría por el mismo motivo en todos ellos. La coincidencia de nombres o de campos es insuficiente. Evita agrupar utilidades sin relación bajo `utils/`, `helpers/` o `common/`.

Por ejemplo, Pedidos puede congelar un importe con una regla de redondeo y Pagos liquidarlo con otra. Aunque ambos tengan una moneda y una cantidad, cada módulo conserva su objeto de valor y traduce los datos acordados al cruzar su límite. Aplica el mismo criterio a direcciones y correos electrónicos. Si varios agregados de un mismo módulo comparten una definición, usa el dominio de ese módulo.

### Qué puede importar cada parte

- `shared/core/` contiene tipos y funciones puras sin efectos, dependencias de infraestructura ni reglas de negocio. Puede ofrecer una entrada `core/index.ts` con exportaciones explícitas.
- `shared/infrastructure/` puede utilizar `shared/core/`. Los adaptadores y la composición consumen los recursos técnicos que necesiten. El arranque controla la apertura y el cierre de los recursos compartidos.
- `shared/` nunca importa desde `modules/`, ni siquiera mediante alias, tipos o reexportaciones. Mantén separadas las entradas públicas de las dos ramas. Evita un `shared/index.ts` que al importar `Result` cargue configuración, clientes o SDK.
- Dentro de `shared/`, dominio y aplicación solo pueden depender de `core/`. Cuando un caso de uso necesite un efecto, declara un puerto en el módulo consumidor e inyecta la implementación.

## Monorepo

Extrae una biblioteca técnica cuando distintas aplicaciones necesiten la misma capacidad. Mantén separadas las dependencias puras y las que usan infraestructura. En una tienda con dos aplicaciones la distribución podría ser la siguiente.

| Ubicación | Contenido |
| --- | --- |
| `apps/backend-commerce/src/modules/orders/` | Pedido, precio, casos de uso, puerto de repositorio y adaptadores |
| `apps/backend-payments/src/modules/payments/` | Pago, intentos, transiciones y traducción de respuestas de proveedores |
| `packages/shared-core/` | Primitivas puras como `Brand`, `Result` y tipos de paginación |
| `packages/contracts/` | Datos de solicitudes, respuestas y eventos de integración |
| `packages/database/` o `packages/persistence/` | Utilidades técnicas reutilizables para conexiones, transacciones o ejecución de migraciones, si se necesitan |
| `packages/env/`, `packages/logger/`, `packages/tsconfig/` | Validación de configuración, registro de actividad y configuración compartida |

El nombre `@platform/shared-core` identifica la biblioteca pura del ejemplo. Respeta los nombres y el mecanismo de resolución del proyecto. Si una aplicación aún es la única consumidora, conserva su código local. Los contratos públicos entre aplicaciones tienen su propia ubicación y deben poder evolucionar sin compartir modelos internos.

Dos módulos pueden usar el mismo nombre con significados distintos. Por ejemplo, el cliente que recibe envíos y el titular de un medio de pago pueden cambiar por razones diferentes. Comparte el identificador acordado y mantén cada modelo dentro de su contexto.

## Cuando el proyecto usa migraciones

Si el backend usa migraciones, `migrations/` y `scripts/migrate.ts` se sitúan junto a su `package.json`. Si declara recursos como código, puede usar `infra/` en esa misma raíz. Respeta las rutas existentes de la aplicación.

El backend que controla un dato mantiene sus migraciones, cambios de esquema, índices y definiciones de infraestructura. Si varias aplicaciones comparten un ejecutor, cada una le entrega sus propias migraciones. En el monorepo anterior quedarían así.

```txt
apps/
├── backend-commerce/
│   ├── migrations/
│   │   ├── 001-create-orders.sql
│   │   └── 002-create-order-items.sql
│   └── scripts/migrate.ts
└── backend-payments/
    ├── migrations/
    │   ├── 001-create-payments.sql
    │   └── 002-create-refunds.sql
    └── scripts/migrate.ts
```

Si comparten un servidor, revisa qué tablas puede modificar cada uno. Separa sus espacios de nombres, permisos e historiales de migración. Dos archivos con el mismo nombre en aplicaciones distintas deben poder ejecutarse de forma independiente.

## Cuando el proyecto define los recursos como código

Conserva las declaraciones junto al backend que las despliega. En el mismo monorepo, los recursos de cada aplicación pueden organizarse así.

```txt
apps/backend-commerce/infra/tables/orders.table.ts
apps/backend-commerce/infra/tables/order-items.table.ts
apps/backend-payments/infra/tables/payments.table.ts
```

Incluye en la revisión las claves, los índices y las políticas de escritura. Si varias aplicaciones comparten un almacén, identifica las particiones o conjuntos de registros que controla cada una.

## Cuándo centralizar

En un monolito modular una sola aplicación puede ser responsable del esquema completo. En ese caso conserva el mecanismo de migración de la aplicación y documenta qué módulo controla cada cambio. Para backends independientes, coordina los cambios incompatibles mediante contratos y despliegues compatibles. Compartir credenciales o un servidor no convierte a un backend en propietario de los datos del otro.
