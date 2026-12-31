# Estructura del monorepo

Usa esta guía cuando varias aplicaciones o bibliotecas compartan un repositorio. Revisa qué aplicaciones se ejecutan por separado, quién controla sus datos y qué bibliotecas tienen más de un consumidor. Respeta las rutas y el mecanismo de resolución de paquetes del proyecto.

## Distribución de un proyecto de ejemplo

```txt
commerce-platform/
├── apps/
│   ├── frontend/
│   ├── backend-commerce/
│   └── backend-payments/
├── packages/
│   ├── shared-core/
│   ├── contracts/
│   ├── logger/
│   ├── env/
│   ├── event-bus/
│   └── tsconfig/
├── package.json
└── tsconfig.json
```

El ejemplo representa una tienda. Conserva las aplicaciones del proyecto y comparte bibliotecas según sus consumidores. Un proyecto con un solo backend puede tener varios módulos de negocio.

## Dependencias entre aplicaciones y bibliotecas

La raíz de cada backend contiene su propio modelo de dominio. Si dos aplicaciones necesitan intercambiar información sobre un pago, define el contrato de integración que entienden ambas. Mantén las reglas de autorización y reembolso dentro de Pagos.

| Necesidad | Dónde resolverla |
| --- | --- |
| Reutilizar una regla entre dos casos de uso del mismo módulo | Función de dominio del módulo |
| Consultar la disponibilidad que mantiene Inventario | El consumidor define el puerto en `application/ports/gateways/` y conecta la API pública de Inventario desde `infrastructure/outbound/gateways/inventory/` |
| Notificar un pago a otra aplicación | Contrato público, puerto del emisor en `application/ports/publishers/` y adaptador en `infrastructure/outbound/publishers/payment-events/` |
| Reutilizar una primitiva pura entre módulos de un backend | `src/shared/core/` en ese backend |
| Reutilizar conexiones y clientes entre módulos del mismo backend | `src/shared/infrastructure/` en ese backend |
| Compartir primitivas puras entre aplicaciones | Un paquete con una entrada propia, como `@platform/shared-core` |
| Compartir una capacidad técnica que requiere configuración o clientes entre aplicaciones | Un paquete de infraestructura con una responsabilidad concreta, como `@platform/logger` |

## Configuración efectiva de TypeScript

Revisa el `tsconfig.json` que usa cada aplicación o paquete y sigue la cadena de `extends`. Un archivo en la raíz puede controlar una compilación distinta. Comprueba también las opciones que el proyecto pasa al compilador. Usa su versión de TypeScript para inspeccionar el resultado con `tsc --showConfig -p <path>`.

Para un monorepo nuevo, aplica el [modo estricto reforzado](functional-ddd-guidelines.md#modo-estricto-reforzado) en la base compartida si la hay. Verifica que cada consumidor herede las tres opciones sin desactivarlas. Un backend independiente puede declararlas directamente en su propio archivo.

Antes de endurecer una base existente, compara los diagnósticos actuales y los de cada opción adicional por separado, sin emitir archivos. Prioriza los paquetes con menos dependencias y conserva los contratos de sus consumidores. Cambia la configuración compartida cuando la migración forme parte del encargo y los proyectos afectados estén preparados.

## Resolución de paquetes en TypeScript

Importa desde las entradas públicas. Por ejemplo, un caso de uso puede usar `Result` de `@platform/shared-core`. Un adaptador puede importar el contrato desde `@platform/contracts`. Evita rutas que atraviesen el árbol interno de otro backend.

Aplica las [convenciones de importación](module-blueprints.md#alias-y-rutas-relativas) en el ámbito de cada backend. El mismo `@/shared/core` puede apuntar a una entrada local distinta en cada aplicación. Comprueba la ruta efectiva si `paths` se hereda de una base común. Conserva las asignaciones necesarias al declarar opciones locales.

Si una biblioteca emite declaraciones de tipos, comprueba que un consumidor externo pueda resolverlas sin conocer los alias privados del productor. Verifica la compilación y ejecuta tanto las pruebas como el artefacto que se despliega.
