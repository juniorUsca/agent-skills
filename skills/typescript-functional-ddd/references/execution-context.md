# Identidad, contexto de ejecución y observabilidad

Usa este patrón si una operación depende de quién la solicita o del ámbito al que pertenece. Una operación local sin esos requisitos puede recibir solo sus datos. El ejemplo usa una bandeja ficticia con identificadores propios y permisos por organización.

## Identificadores con significado

Una marca distingue valores que comparten representación y que resultaría peligroso intercambiar. Usa, por ejemplo, `OrderId` y `CustomerId` en Pedidos. Mantén la utilidad genérica [Brand](functional-ddd-guidelines.md#valores-válidos-y-errores-esperados) en el núcleo compartido y cada significado en el módulo que lo controla.

En esta bandeja los identificadores internos llevan prefijos. Valida el formato real de cada proyecto. Cuando dos identificadores externos tienen la misma forma, el contrato de origen y la autorización determinan su significado. Una marca desaparece al serializar y no prueba quién tiene acceso a un registro.

`src/modules/inbox/domain/value-objects/identifiers.vo.ts`

```ts
import type { Brand } from "@/shared/core";

export type MessageId = Brand<string, "Inbox.MessageId">;
export type AgentId = Brand<string, "Inbox.AgentId">;
export type OrganizationId = Brand<string, "Inbox.OrganizationId">;

export function isMessageId(value: unknown): value is MessageId {
  return typeof value === "string" && /^msg_[a-z0-9]+$/.test(value);
}

export function isAgentId(value: unknown): value is AgentId {
  return typeof value === "string" && /^agent_[a-z0-9]+$/.test(value);
}

export function isOrganizationId(value: unknown): value is OrganizationId {
  return typeof value === "string" && /^org_[a-z0-9]+$/.test(value);
}
```

## Alcance de cada petición

1. El adaptador autentica la solicitud y comprueba que el actor puede operar en la organización seleccionada. Para una cola o una tarea identifica al emisor autorizado o la identidad del proceso. Rechaza una identidad ausente cuando la operación la requiera.
2. Construye el contexto a partir de esa identidad verificada. Lee del cuerpo solo los datos autorizados para la operación. Evita mezclar campos con `...body`. Un identificador de correlación sirve para seguir el recorrido y nunca concede permisos.
3. Cada ejecución recibe su contexto dentro del objeto de entrada. Mantén fuera las cabeceras, las credenciales, el cliente de datos y el registrador. Los datos necesarios para decidir una regla, como la titularidad, llegan al dominio como valores concretos.
4. El lector restringe la búsqueda por organización, actor e identificador en el origen. Las escrituras deben aplicar también su alcance al cargar y guardar. Una respuesta de ausencia uniforme evita revelar si existe un mensaje ajeno cuando así lo exige el contrato.

`src/modules/inbox/application/ports/readers/message-status.reader.ts`

```ts
import type { AgentId, MessageId, OrganizationId } from "../../../domain/value-objects/identifiers.vo";

type Visibility = Readonly<{
  organizationId: OrganizationId;
  actorId: AgentId;
  messageId: MessageId;
}>;

export type MessageStatusReader = Readonly<{
  findVisible: (scope: Visibility) => Promise<"OPEN" | "HANDLED" | null>;
}>;
```

`src/modules/inbox/application/queries/get-message-status/get-message-status.query.ts`

```ts
import { err, ok, type Result } from "@/shared/core";
import type { AgentId, MessageId, OrganizationId } from "../../../domain/value-objects/identifiers.vo";
import type { MessageStatusReader } from "../../ports/readers/message-status.reader";

type ExecutionContext = Readonly<{
  actorId: AgentId;
  organizationId: OrganizationId;
  correlationId: string;
}>;
type GetMessageStatusInput = Readonly<{ messageId: MessageId; context: ExecutionContext }>;
type Dependencies = Readonly<{ messages: MessageStatusReader }>;
export type GetMessageStatus = (
  input: GetMessageStatusInput,
) => Promise<Result<"OPEN" | "HANDLED", "MESSAGE_NOT_FOUND">>;

export function createGetMessageStatusQuery({ messages }: Dependencies): GetMessageStatus {
  return async ({ context, messageId }) => {
    const { organizationId, actorId } = context;
    const status = await messages.findVisible({ organizationId, actorId, messageId });
    if (status === null) return err("MESSAGE_NOT_FOUND");
    return ok(status);
  };
}
```

Si varias operaciones del módulo comparten exactamente este contexto, extrae su tipo en aplicación. El alcance de una petición nunca debe quedar en una variable global o en una fábrica que se reutiliza entre usuarios.

## Observabilidad de una operación

Instrumenta el límite que conoce el resultado. Este adaptador de entrada envuelve la consulta ya creada. La función `emit` representa la entrega local a un registrador del proyecto. El envío remoto y sus reintentos quedan fuera de la ruta crítica.

`src/modules/inbox/infrastructure/inbound/http/get-message-status/observe-message-status.ts`

```ts
import type { GetMessageStatus } from "../../../../application/queries/get-message-status/get-message-status.query";

type Outcome = "success" | "not_found" | "failure";
type Observation = Readonly<{
  operation: "get_message_status";
  correlationId: string;
  outcome: Outcome;
  durationMs: number;
}>;
type Dependencies = Readonly<{
  getMessageStatus: GetMessageStatus;
  nowMs: () => number;
  emit: (observation: Observation) => Promise<void>;
}>;

export function observeMessageStatus({ getMessageStatus, nowMs, emit }: Dependencies): GetMessageStatus {
  return async input => {
    const { correlationId } = input.context;
    let start: number;
    try {
      start = nowMs();
    } catch {
      return getMessageStatus(input);
    }
    let outcome: Outcome = "failure";
    try {
      const result = await getMessageStatus(input);
      outcome = result.ok ? "success" : "not_found";
      return result;
    } finally {
      try {
        await emit({
          operation: "get_message_status", correlationId, outcome, durationMs: nowMs() - start,
        });
      } catch {
        // Optional telemetry must preserve the original outcome.
      }
    }
  };
}
```

- **Registros.** Define una lista de campos permitidos. Usa correlación y causalidad para enlazar procesos. Omite cuerpos, mensajes privados, tokens y errores sin depurar. Registra la causa técnica una sola vez en el límite responsable.
- **Métricas.** Cuenta resultados por operación y categoría acotada. Usa histogramas para duración y mide la antigüedad del pendiente más antiguo. Mantén identificadores de usuarios, intentos y trazas fuera de las etiquetas.
- **Trazas.** Propaga el contexto mediante el mecanismo del proyecto. Usa un reloj monotónico para duraciones. Conserva identidades de evento, intento y traza separadas.
- **Fallos.** Configura límites de tiempo y capacidad en la entrega de telemetría. Detecta pérdidas en el propio exportador. Cuando un registro de auditoría sea obligatorio, persístelo con el cambio o con una garantía de entrega acordada. Un registro opcional no satisface esa obligación.

## Pruebas de aislamiento

`src/modules/inbox/infrastructure/inbound/http/get-message-status/observe-message-status.test.ts`

```ts
import { deepEqual, rejects } from "node:assert/strict";
import { test } from "node:test";
import { isAgentId, isMessageId, isOrganizationId } from "../../../../domain/value-objects/identifiers.vo";
import { createGetMessageStatusQuery } from "../../../../application/queries/get-message-status/get-message-status.query";
import { observeMessageStatus } from "./observe-message-status";

function requestFor(organizationId: string, correlationId: string) {
  const actorId = "agent_1";
  const messageId = "msg_1";
  if (!isAgentId(actorId) || !isMessageId(messageId) || !isOrganizationId(organizationId)) {
    throw new Error("Invalid fixture");
  }
  return { messageId, context: { actorId, organizationId, correlationId } };
}

test("concurrent requests keep distinct scopes and emit only public diagnostics", async () => {
  const observations: Record<string, unknown> = {};
  const query = createGetMessageStatusQuery({
    messages: {
      findVisible: async scope => {
        if (scope.organizationId !== "org_a" || scope.actorId !== "agent_1") return null;
        return "OPEN";
      },
    },
  });
  const read = observeMessageStatus({
    getMessageStatus: query, nowMs: () => 10,
    emit: async entry => { observations[entry.correlationId] = entry; },
  });
  const first = requestFor("org_a", "c1");
  const second = requestFor("org_b", "c2");
  deepEqual(await Promise.all([read(first), read(second)]), [
    { ok: true, value: "OPEN" }, { ok: false, error: "MESSAGE_NOT_FOUND" },
  ]);
  deepEqual(observations, {
    c1: { operation: "get_message_status", correlationId: "c1", outcome: "success", durationMs: 0 },
    c2: { operation: "get_message_status", correlationId: "c2", outcome: "not_found", durationMs: 0 },
  });
});

test("optional clock or exporter failures do not interrupt a successful read", async () => {
  for (const nowMs of [() => 10, () => { throw new Error("Clock unavailable"); }]) {
    const read = observeMessageStatus({
      getMessageStatus: async () => ({ ok: true, value: "HANDLED" }),
      nowMs,
      emit: async () => { throw new Error("Exporter unavailable"); },
    });
    deepEqual(await read(requestFor("org_a", "c1")), { ok: true, value: "HANDLED" });
  }
});

test("telemetry failure preserves the original exception", async () => {
  const failure = new Error("Read failed");
  const read = observeMessageStatus({
    getMessageStatus: async () => { throw failure; },
    nowMs: () => 10,
    emit: async () => { throw new Error("Exporter unavailable"); },
  });
  await rejects(read(requestFor("org_a", "c1")), error => error === failure);
});
```

El doble comprueba que el alcance llega separado en cada llamada. Con almacenamiento real, intenta consultar y modificar el mismo identificador desde otra organización y desde un actor sin permiso. Verifica también que el cuerpo de la petición no pueda sustituir al actor autenticado.
