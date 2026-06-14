# agent-skill-bun-pnpm-ddd

Skill para agentes de IA que deben crear, revisar o refactorizar proyectos TypeScript en monorepo usando Bun o pnpm, con DDD, arquitectura hexagonal, PostgreSQL y un estilo funcional.

## Nombre sugerido del repositorio

`agent-skill-bun-pnpm-ddd`

Otros nombres posibles:

- `functional-ddd-monorepo-skill`
- `bun-pnpm-ddd-architecture-skill`
- `ts-functional-ddd-skill`

## Qué contiene

```txt
skills/
  bun-pnpm-ddd-architecture/
    SKILL.md
    references/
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

## Cómo instalar esta skill

### Opción 1: si publicas este repositorio en GitHub

Después de subirlo a GitHub, instala la skill con:

```bash
npx skills add TU_USUARIO/agent-skill-bun-pnpm-ddd --skill bun-pnpm-ddd-architecture
```

Ejemplo:

```bash
npx skills add rosario/agent-skill-bun-pnpm-ddd --skill bun-pnpm-ddd-architecture
```

### Opción 2: instalación manual en Claude Code

```bash
mkdir -p ~/.claude/skills
cp -r skills/bun-pnpm-ddd-architecture ~/.claude/skills/
```

### Opción 3: usarla en Cursor, Copilot Chat u otro agente

Copia el contenido de:

```txt
skills/bun-pnpm-ddd-architecture/SKILL.md
```

y adjunta también, cuando sea necesario, los archivos dentro de:

```txt
skills/bun-pnpm-ddd-architecture/references/
```

## Cómo pedirle al agente que use la skill

Ejemplos de prompts:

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
Usa la skill bun-pnpm-ddd-architecture para decirme dónde deben ir los migrations si uso PostgreSQL con Bun SQL.
```

```txt
Convierte este módulo con servicios gigantes a DDD funcional usando la skill bun-pnpm-ddd-architecture.
```

## Scripts incluidos

### Generar estructura base

```bash
node skills/bun-pnpm-ddd-architecture/scripts/generate-structure.mjs \
  --target ./my-platform \
  --package-manager bun \
  --backends commerce,payments \
  --frontend frontend
```

Con pnpm:

```bash
node skills/bun-pnpm-ddd-architecture/scripts/generate-structure.mjs \
  --target ./my-platform \
  --package-manager pnpm \
  --backends commerce,payments \
  --frontend frontend
```

### Validar una estructura existente

```bash
node skills/bun-pnpm-ddd-architecture/scripts/validate-structure.mjs --target ./my-platform
```

El validador no reemplaza una revisión humana. Busca señales fuertes de mala arquitectura: entidades compartidas en `packages/`, imports cruzados entre backends, uso de infraestructura dentro del dominio, carpetas de migrations en lugares sospechosos y estructura incompleta por módulo.

## Principios obligatorios de esta skill

1. El estilo por defecto es programación funcional en TypeScript.
2. No usar clases salvo que sea absolutamente necesario.
3. Usar Bun o pnpm. No proponer Yarn.
4. Cada backend debe ser dueño de su dominio, módulos y migrations.
5. `packages/` comparte herramientas, contratos y kernel genérico, no entidades de negocio internas.
6. Los módulos se comunican por puertos, contratos y eventos, no por imports internos directos.
7. La estructura debe asumir proyectos grandes y complejos, no una versión “simple” reducida.

## Licencia

MIT
