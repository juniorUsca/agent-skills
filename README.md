# agent-skills

Repositorio de skills para agentes de IA. La skill principal ayuda a crear, revisar y refactorizar monorepos TypeScript con Bun o pnpm usando DDD funcional, arquitectura hexagonal, PostgreSQL y límites backend estrictos.

## Skill incluida

```txt
skills/
  bun-pnpm-ddd-architecture/
    SKILL.md
    references/
      aggregate-design.md
      architecture-principles.md
      functional-ddd-guidelines.md
      monorepo-structure.md
      packages-and-migrations.md
      module-blueprints.md
      backend-boundaries-and-contracts.md
      code-examples.md
      anti-patterns.md
      review-checklist.md
    scripts/
      generate-structure.mjs
      validate-structure.mjs
    lib/
      file-utils.mjs
```

## Qué resuelve

- Diseñar monorepos con `apps/` y `packages/`.
- Separar dominio, aplicación e infraestructura por módulo.
- Modelar aggregates, factories y transitions sin clases innecesarias.
- Usar `Readonly` para proteger el dominio sin crear setters funcionales para cada campo.
- Mantener use cases legibles con `if`, early returns y variables locales cuando sea más claro.
- Definir contratos entre backends sin importar módulos internos.
- Decidir dónde viven migrations PostgreSQL.
- Detectar señales de código espagueti y acoplamiento.

## Principios de la skill

1. Programación funcional por defecto.
2. Clases solo cuando un framework, SDK o interoperabilidad lo requiera.
3. Bun y pnpm son los únicos package managers soportados.
4. Cada backend posee sus módulos, dominio y migrations.
5. `packages/` comparte herramientas, contratos y kernel genérico, no entidades de negocio internas.
6. Los módulos se comunican por puertos, contratos y eventos.
7. Los aggregates son fronteras de consistencia, no contenedores de colecciones enormes.

## Instalación local

Para usarla como skill local de Codex:

```bash
mkdir -p ~/.codex/skills
cp -R skills/bun-pnpm-ddd-architecture ~/.codex/skills/
```

Si usas otro agente compatible con skills, copia la carpeta `skills/bun-pnpm-ddd-architecture/` al directorio de skills de ese agente.

## Prompts de ejemplo

```txt
Usa la skill bun-pnpm-ddd-architecture para crear la estructura DDD de mi monorepo con Bun.
```

```txt
Usa la skill bun-pnpm-ddd-architecture y genera un backend commerce y un backend payments con DDD funcional.
```

```txt
Revisa mi proyecto con la skill bun-pnpm-ddd-architecture y dime si estoy rompiendo límites entre módulos.
```

```txt
Usa la skill bun-pnpm-ddd-architecture para modelar aggregates sin clases y sin código críptico.
```

```txt
Usa la skill bun-pnpm-ddd-architecture para decidir dónde deben ir mis migrations PostgreSQL.
```

## Scripts

Generar estructura base con Bun:

```bash
node skills/bun-pnpm-ddd-architecture/scripts/generate-structure.mjs \
  --target ./tmp/example-bun \
  --package-manager bun \
  --backends commerce,payments \
  --frontend frontend
```

Generar estructura base con pnpm:

```bash
node skills/bun-pnpm-ddd-architecture/scripts/generate-structure.mjs \
  --target ./tmp/example-pnpm \
  --package-manager pnpm \
  --backends commerce,payments \
  --frontend frontend
```

Validar una estructura existente:

```bash
node skills/bun-pnpm-ddd-architecture/scripts/validate-structure.mjs --target ./tmp/example-bun
```

El validador no reemplaza una revisión humana. Busca señales fuertes: entidades de negocio en `packages/`, imports cruzados entre backends, infraestructura dentro de `domain/`, clases innecesarias, services sospechosos, mutaciones en dominio y aggregates incompletos.

## Desarrollo

Ejecutar una prueba rápida de generación y validación:

```bash
npm run generate:example:bun
npm run validate:example:bun
npm run generate:example:pnpm
npm run validate:example:pnpm
```

Los scripts deben escribir mensajes de estado en stderr y JSON parseable en stdout.

## Mantenimiento

- Mantén `SKILL.md` corto y usa `references/` para ejemplos extensos.
- Actualiza `aggregate-design.md` cuando cambien reglas de aggregates, factories o transitions.
- Mantén ejemplos funcionales, legibles y sin clases salvo justificación explícita.
- No agregues ejemplos de Yarn.
- No pongas `Order`, `Payment`, `Customer`, `Product` ni otras entidades de negocio en `packages/`.

## Licencia

MIT
