# agent-skills

[![skills.sh](https://skills.sh/b/juniorUsca/agent-skills)](https://skills.sh/juniorUsca/agent-skills)

## Skills disponibles

| Skill | Cuándo usarla |
| --- | --- |
| [junior-mode](skills/junior-mode/SKILL.md) | Para discutir una idea, delimitar una funcionalidad o verificar un cambio con el modo de trabajo de Junior. |
| [bun-pnpm-ddd-architecture](skills/bun-pnpm-ddd-architecture/SKILL.md) | Para crear, revisar y refactorizar monorepos TypeScript con Bun o pnpm, DDD funcional y arquitectura hexagonal. |

## Junior Mode

Instala solo esta skill para Codex y Claude Code con Bun o pnpm. Elige uno de los dos comandos.

```bash
bunx skills add juniorUsca/agent-skills --skill junior-mode -g -a codex claude-code --symlink
```

```bash
pnpm dlx skills add juniorUsca/agent-skills --skill junior-mode -g -a codex claude-code --symlink
```

Para explorar una idea en Codex, prueba este mensaje.

```txt
$junior-mode Quiero evitar pedidos duplicados. Ayúdame a decidir qué cuenta como reintento y cómo probarlo. Solo discutamos el diseño.
```

En Claude Code usa `/junior-mode` con el mismo mensaje. La [coordinación en Orca](skills/junior-mode/references/orca.md) requiere una asignación explícita.

Junior Mode elige la ayuda según la tarea. Su [guía de uso](skills/junior-mode/SKILL.md) contempla 7 habilidades de Matt Pocock y 28 habilidades funcionales de pstack, con [24 principios de ingeniería](skills/junior-mode/references/principles.md) para decisiones concretas. Estas colecciones son opcionales y se instalan por separado. En esta selección, `tdd` pertenece a Matt y las habilidades de pstack para pruebas de regresión y explicaciones se llaman `poteto-tdd` y `poteto-teach`.

## Bun/pnpm DDD Architecture

```txt
skills/
  bun-pnpm-ddd-architecture/
    SKILL.md
    agents/
      openai.yaml
    references/
      aggregate-design.md
      architecture-principles.md
      functional-ddd-guidelines.md
      persistence-options.md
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
- Decidir dónde viven migrations SQL, cambios de schema o definiciones de tablas/infra.
- Usar Postgres por defecto sin bloquear SQL Server, DynamoDB u otra persistencia.
- Detectar señales de código espagueti y acoplamiento.

## Principios de la skill

1. Programación funcional por defecto.
2. Clases solo cuando un framework, SDK o interoperabilidad lo requiera.
3. Bun y pnpm son los únicos package managers soportados.
4. Cada backend posee sus módulos, dominio y cambios de persistencia.
5. `packages/` comparte herramientas, contratos y kernel genérico, no entidades de negocio internas.
6. Los módulos se comunican por puertos, contratos y eventos.
7. Los aggregates son fronteras de consistencia, no contenedores de colecciones enormes.

## Instalación con skills.sh

Instala la skill desde GitHub con el CLI de skills.sh:

```bash
bunx skills add juniorUsca/agent-skills --skill bun-pnpm-ddd-architecture
```

```bash
pnpm dlx skills add juniorUsca/agent-skills --skill bun-pnpm-ddd-architecture
```

Para instalarla globalmente:

```bash
bunx skills add juniorUsca/agent-skills --skill bun-pnpm-ddd-architecture --global
```

```bash
pnpm dlx skills add juniorUsca/agent-skills --skill bun-pnpm-ddd-architecture --global
```

Para instalarla explícitamente en Codex:

```bash
bunx skills add juniorUsca/agent-skills --skill bun-pnpm-ddd-architecture --agent codex
```

```bash
pnpm dlx skills add juniorUsca/agent-skills --skill bun-pnpm-ddd-architecture --agent codex
```

Para ver las skills disponibles en este repositorio sin instalar:

```bash
bunx skills add juniorUsca/agent-skills --list --full-depth
```

```bash
pnpm dlx skills add juniorUsca/agent-skills --list --full-depth
```

Después de instalar, puedes invocarla por nombre:

```txt
Usa la skill bun-pnpm-ddd-architecture para revisar mi monorepo.
```

## Instalación manual

Si no quieres usar el CLI, copia la skill localmente:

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

```txt
Usa la skill bun-pnpm-ddd-architecture para crear un monorepo pnpm con backend-commerce y backend-payments usando Microsoft SQL Server. Mantén DDD funcional, repository ports y adapters en infrastructure/persistence/sqlserver.
```

```txt
Usa la skill bun-pnpm-ddd-architecture para revisar mi backend con SQL Server. Verifica que ningún use case importe mssql directamente y que las migraciones vivan en el backend dueño de los datos.
```

## Scripts

Generar estructura base con Bun:

```bash
node skills/bun-pnpm-ddd-architecture/scripts/generate-structure.mjs \
  --target ./tmp/example-bun \
  --package-manager bun \
  --database postgres \
  --backends commerce,payments \
  --frontend frontend
```

Generar estructura base con pnpm:

```bash
node skills/bun-pnpm-ddd-architecture/scripts/generate-structure.mjs \
  --target ./tmp/example-pnpm \
  --package-manager pnpm \
  --database sqlserver \
  --backends commerce,payments \
  --frontend frontend
```

Los scripts son helpers opcionales. Para proyectos reales, deja que el agente aplique la skill y adapte carpetas/archivos al contexto del proyecto.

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
npm run generate:example:sqlserver
npm run validate:example:sqlserver
```

Los scripts deben escribir mensajes de estado en stderr y JSON parseable en stdout.

## Mantenimiento

- Mantén `SKILL.md` corto y usa `references/` para ejemplos extensos.
- Actualiza `aggregate-design.md` cuando cambien reglas de aggregates, factories o transitions.
- Actualiza `persistence-options.md` cuando cambien reglas para Postgres, SQL Server, DynamoDB u otra persistencia.
- Mantén ejemplos funcionales, legibles y sin clases salvo justificación explícita.
- No agregues ejemplos de Yarn.
- No pongas `Order`, `Payment`, `Customer`, `Product` ni otras entidades de negocio en `packages/`.

## Licencia

MIT
