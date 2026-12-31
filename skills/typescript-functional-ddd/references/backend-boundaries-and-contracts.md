# Contratos entre módulos y backends

## Sigue la necesidad del consumidor

Pedidos necesita conocer el resultado de un cobro. Pagos controla la comunicación con el proveedor y decide cómo traducir sus estados. El acuerdo público debe contener solo los datos que Pedidos necesita.

- Dentro de un backend, usa la API pública del módulo o un evento de integración. Mantén las dependencias internas detrás de la entrada pública.
- Entre backends, implementa el puerto del consumidor con un cliente o un intercambio de mensajes. Evita importar archivos internos y escribir en el almacenamiento de otro backend.

## Intención, hecho y contrato

| Mensaje | Significado | Responsabilidad |
| --- | --- | --- |
| Comando `ConfirmOrder` | Una intención que puede ser rechazada | Un caso de uso recibe la petición y evalúa la regla |
| Evento de dominio `OrderConfirmed` | Un hecho relevante dentro del modelo | La transición lo devuelve junto con el estado. Los efectos dependen de que se confirme la escritura |
| Evento de integración `PaymentApproved` | Un hecho que Pagos decide comunicar a sus consumidores | Pagos traduce al contrato público y cada consumidor decide cómo reaccionar |

Nombra los hechos en pasado y registra el momento del negocio. Separa el instante de ocurrencia de la hora de entrega. Incluye la identidad de la operación o del agregado cuando los consumidores la necesiten. Evita publicar la entidad completa, secretos o datos personales innecesarios. Si ninguna regla o integración necesita reaccionar, una transición puede devolver solo su resultado.

## Cuándo esperar una respuesta

Si la siguiente acción necesita una respuesta inmediata, como la dirección para continuar un pago, usa una solicitud con respuesta. Si puede esperar, como enviar el recibo cuando se apruebe el pago, consume un evento.

```txt
Pedidos → puerto de cobro → adaptador de pago → cliente HTTP → Pagos
Pagos → evento de pago aprobado → consumidor de Pedidos → transición del pedido
```

Pedidos declara la operación de cobro en `orders/application/ports/gateways/payment.gateway.ts`. Dentro de `orders/infrastructure/outbound/gateways/payment/`, `payment.gateway.adapter.ts` implementa ese puerto y `payment.client.ts` realiza la llamada HTTP. La [carpeta de la integración](infrastructure-adapters.md#pasarelas-por-integración) reúne los archivos que dependen de ese contrato. Si los módulos comparten proceso, el adaptador puede llamar a la API pública local.

Por ejemplo, si Notificaciones solo necesita saber el estado de un pedido, define la consulta necesaria en `notifications/application/ports/gateways/orders.gateway.ts`. Al componer las dependencias, pásale `orders.queries.getOrderStatus` directamente si la firma coincide. Si cambian los términos o el formato, traduce la entrada y la respuesta en `notifications/infrastructure/outbound/gateways/orders/orders.gateway.adapter.ts`. Así, Notificaciones carece de acceso a los comandos de Pedidos y puede probarse con una función de lectura.

Pagos entrega el evento mediante `payments/infrastructure/outbound/publishers/payment-events/payment-events.publisher.adapter.ts`. Pedidos lo recibe en `orders/infrastructure/inbound/consumers/payment-approved/payment-approved.consumer.ts`. El [consumidor del evento](event-consumers.md) valida el mensaje e invoca el comando que registra la aprobación. La aplicación coordina la deduplicación y el efecto local en la misma escritura atómica.

## Contrato de ejemplo

Define los datos que cruzan el límite. En un backend independiente, expón las operaciones locales desde la API del módulo. Para los mensajes de integración de estos ejemplos se usa `src/contracts/index.ts`, accesible mediante `@/contracts`. Si el otro backend vive en un repositorio distinto, respeta el mecanismo de intercambio acordado entre ambos. Dentro de un monorepo puedes publicar contratos de integración en `packages/contracts/`. Cada backend conserva su propia representación interna.

`src/contracts/index.ts`

```ts
export type ChargeRequest = Readonly<{
  orderId: string;
  attemptId: string;
  amountInCents: number;
  currency: "PEN" | "USD";
}>;

export type ChargeResponse =
  | Readonly<{ paymentId: string; status: "PENDING"; paymentUrl: string }>
  | Readonly<{ paymentId: string; status: "APPROVED" }>
  | Readonly<{ paymentId: string; status: "REJECTED"; reason: string }>;

export type PaymentApproved = Readonly<{
  type: "PAYMENT_APPROVED";
  eventId: string;
  paymentId: string;
  orderId: string;
  occurredAt: string;
}>;

export type PaymentApprovedV2 = Readonly<{
  type: "PAYMENT_APPROVED";
  version: 2;
  eventId: string;
  paymentId: string;
  orderId: string;
  approvedAt: string;
}>;

export type PaymentRejected = Readonly<{
  type: "PAYMENT_REJECTED";
  eventId: string;
  paymentId: string;
  orderId: string;
  occurredAt: string;
  reasonCode: string;
}>;
```

En la [migración del evento de aprobación](event-consumers.md#evolución-de-contratos), `PaymentApproved` conserva el formato original y `PaymentApprovedV2` es una alternativa de transporte. En ambos, el instante representa el mismo hecho. Evita hacer opcionales ambos campos en un tipo común.

Calcula el importe a partir del pedido confirmado. Si se reintenta el mismo cobro, conserva el identificador del intento de acuerdo con el contrato del proveedor. Una respuesta perdida no demuestra que se haya rechazado la operación.

## Pasarela y publicador

Importa los tipos del contrato anterior desde la entrada pública acordada en el proyecto. Cada módulo conserva su propio puerto. El contrato de transporte distingue los estados que comunica Pagos. El puerto de Pedidos usa `Result` para separar las respuestas aceptadas de los errores que cambian el curso de la operación.

Pedidos dirige una solicitud a Pagos y espera conocer el resultado. Define la operación que necesita en `orders/application/ports/gateways/payment.gateway.ts`. En los fragmentos, `@/contracts` apunta a la entrada pública local de los contratos anteriores. Si el proyecto los comparte mediante un paquete, importa su nombre público. El puerto los vuelve a exportar para que el adaptador dependa de una sola entrada del consumidor.

`application/ports/gateways/payment.gateway.ts`

```ts
import type { ChargeRequest, ChargeResponse } from "@/contracts";
import type { Result } from "@/shared/core";

export type { ChargeRequest, ChargeResponse };

type AcceptedCharge = Extract<ChargeResponse, { status: "APPROVED" | "PENDING" }>;
type ChargeError =
  | Readonly<{ code: "PAYMENT_REJECTED"; paymentId: string }>
  | Readonly<{ code: "PAYMENT_OUTCOME_UNKNOWN"; attemptId: string }>;

export type PaymentGateway = Readonly<{
  requestCharge: (request: ChargeRequest) => Promise<Result<AcceptedCharge, ChargeError>>;
}>;
```

Una respuesta `PENDING` confirma que Pagos conoce el intento y requiere otro paso. `PAYMENT_OUTCOME_UNKNOWN` indica que Pedidos aún no puede saber si Pagos recibió o ejecutó la solicitud. Conserva el `attemptId` para conciliar el resultado sin iniciar un segundo cobro. El rechazo confirmado se identifica con `PAYMENT_REJECTED`. El texto interno del proveedor queda fuera del error público.

Pagos comunica aprobaciones y rechazos mediante `payments/application/ports/publishers/payment-events.publisher.ts`. Ambos mensajes usan el mismo destino y la misma garantía de entrega en este ejemplo. El contrato de rechazo incluye solo un código público. Importa los tipos del contrato anterior.

`src/modules/payments/application/ports/publishers/payment-events.publisher.ts`

```ts
import type { PaymentApproved, PaymentRejected } from "@/contracts";

export type PaymentEventsPublisher = Readonly<{
  publishPaymentApproved: (event: PaymentApproved) => Promise<void>;
  publishPaymentRejected: (event: PaymentRejected) => Promise<void>;
}>;
```

Acuerda qué garantiza la resolución de la promesa. Por ejemplo, el adaptador puede confirmar que el transporte aceptó el evento. La recepción y el procesamiento por cada consumidor requieren sus propias garantías. El [ejemplo de publicación por familia](event-publishers.md) muestra cómo enviar los mensajes confirmados de una bandeja de salida y recuperarse de un envío interrumpido.

## Pasarela remota de cobro

En este ejemplo, Pedidos usa un cliente HTTP para llamar a Pagos. El cliente se encarga de enviar la solicitud y comprobar el código de respuesta del transporte. La composición de Pedidos lo inyecta en el adaptador. El cuerpo recibido sigue siendo desconocido hasta validarlo. Las rutas parten del módulo de Pedidos.

`infrastructure/outbound/gateways/payment/payment.client.ts`

```ts
import type { ChargeRequest } from "../../../../application/ports/gateways/payment.gateway";

export type PaymentClient = Readonly<{
  postCharge: (request: ChargeRequest) => Promise<unknown>;
  isResponseLost: (cause: unknown) => boolean;
}>;
```

El cliente reconoce con `isResponseLost` las señales documentadas de su transporte que indican que se pudo enviar el cobro sin recibir respuesta. Usa tipos o códigos estables del cliente y conserva el diagnóstico técnico. Evita clasificar toda excepción como una respuesta perdida.

Si el proyecto ya valida este contrato en el cliente, reutiliza esa garantía. Aquí se comprueba a mano la forma del mensaje y se devuelven solo los campos del contrato. La respuesta coincide con el vocabulario del consumidor, por lo que se puede omitir `payment.mapper.ts`.

`infrastructure/outbound/gateways/payment/payment.schema.ts`

```ts
import type { ChargeResponse } from "../../../../application/ports/gateways/payment.gateway";

export function parseChargeResponse(body: unknown): ChargeResponse {
  if (!body || typeof body !== "object" || !("paymentId" in body) || !("status" in body)) {
    throw new Error("Invalid charge response");
  }
  const { paymentId, status } = body;
  if (typeof paymentId !== "string" || !paymentId.trim()) {
    throw new Error("Invalid payment ID");
  }
  if (status === "APPROVED") return { paymentId, status };
  if (status === "REJECTED" && "reason" in body && typeof body.reason === "string") {
    return { paymentId, status, reason: body.reason };
  }
  if (status === "PENDING" && "paymentUrl" in body && typeof body.paymentUrl === "string") {
    return { paymentId, status, paymentUrl: body.paymentUrl };
  }
  throw new Error("Invalid charge response");
}
```

`infrastructure/outbound/gateways/payment/payment.gateway.adapter.ts`

```ts
import { err, ok } from "@/shared/core";
import type { PaymentGateway } from "../../../../application/ports/gateways/payment.gateway";
import type { PaymentClient } from "./payment.client";
import { parseChargeResponse } from "./payment.schema";

type PaymentGatewayDependencies = Readonly<{ client: PaymentClient }>;

export function createPaymentGateway({ client }: PaymentGatewayDependencies): PaymentGateway {
  return {
    async requestCharge({ orderId, attemptId, amountInCents, currency }) {
      let body: unknown;
      try {
        body = await client.postCharge({ orderId, attemptId, amountInCents, currency });
      } catch (cause: unknown) {
        if (!client.isResponseLost(cause)) throw cause;
        return err({ code: "PAYMENT_OUTCOME_UNKNOWN", attemptId });
      }

      const response = parseChargeResponse(body);
      switch (response.status) {
        case "APPROVED":
        case "PENDING":
          return ok(response);
        case "REJECTED":
          return err({ code: "PAYMENT_REJECTED", paymentId: response.paymentId });
        default: {
          const unexpected: never = response;
          throw new Error("Unexpected charge status", { cause: unexpected });
        }
      }
    },
  };
}
```

La pasarela captura los cuatro valores primitivos antes de suspender la ejecución. El cliente recibe un objeto nuevo con los campos públicos. Si el consumidor reutiliza su objeto mientras el envío está en curso, la conciliación conserva el `attemptId` enviado. Para datos anidados, reconstruye también las partes mutables que deban sobrevivir a un `await`.

El bloque `try` cubre solo la llamada de transporte. Una respuesta que viola el contrato produce una excepción. Si el envío pudo llegar a Pagos, conserva el intento para investigarlo antes de repetir la operación, incluso ante un fallo inesperado.

`infrastructure/outbound/gateways/payment/payment.gateway.test.ts`

```ts
import { deepEqual, rejects } from "node:assert/strict";
import { test } from "node:test";
import type { ChargeRequest } from "../../../../application/ports/gateways/payment.gateway";
import { createPaymentGateway } from "./payment.gateway.adapter";

const request: ChargeRequest = {
  orderId: "o1", attemptId: "a1", amountInCents: 2500, currency: "PEN",
};

test("an approval is a successful charge result", async () => {
  const gateway = createPaymentGateway({
    client: {
      isResponseLost: () => false,
      postCharge: async () => ({ status: "APPROVED", paymentId: "p1", trace: "internal" }),
    },
  });
  deepEqual(await gateway.requestCharge(request), {
    ok: true, value: { status: "APPROVED", paymentId: "p1" },
  });
});

test("pending means that the provider acknowledged the attempt", async () => {
  const response = { paymentId: "p1", status: "PENDING", paymentUrl: "/pay/p1" };
  const gateway = createPaymentGateway({
    client: {
      isResponseLost: () => false,
      postCharge: async () => response,
    },
  });
  deepEqual(await gateway.requestCharge(request), { ok: true, value: response });
});

test("preserves the attempt ID and returns the business rejection", async () => {
  const gateway = createPaymentGateway({
    client: {
      isResponseLost: () => false,
      async postCharge(input) {
        deepEqual(input, request);
        return { paymentId: "p1", status: "REJECTED", reason: "DECLINED", trace: "internal" };
      },
    },
  });
  deepEqual(await gateway.requestCharge(request), {
    ok: false, error: { code: "PAYMENT_REJECTED", paymentId: "p1" },
  });
});

test("malformed responses and unexpected failures propagate as exceptions", async () => {
  const malformed = createPaymentGateway({
    client: {
      isResponseLost: () => false,
      postCharge: async () => ({ paymentId: "p1", status: "PENDING" }),
    },
  });
  await rejects(malformed.requestCharge(request), /Invalid charge response/);

  const failure = new Error("Unexpected client failure");
  const broken = createPaymentGateway({
    client: {
      isResponseLost: () => false,
      postCharge: async () => { throw failure; },
    },
  });
  await rejects(broken.requestCharge(request), cause => cause === failure);
});

test("sends only the four public charge fields to the client", async () => {
  const input = { ...request, internalNote: "private" };
  const gateway = createPaymentGateway({
    client: {
      isResponseLost: () => false,
      postCharge: async body => {
        deepEqual(body, request);
        return { status: "APPROVED", paymentId: "p1" };
      },
    },
  });
  await gateway.requestCharge(input);
});

test("keeps the sent attempt when the caller reuses the input during a lost response", async () => {
  const input = { ...request };
  const lost = new Error("Lost response");
  const gateway = createPaymentGateway({
    client: {
      isResponseLost: cause => cause === lost,
      postCharge: async body => {
        deepEqual(body, request);
        throw lost;
      },
    },
  });
  const pending = gateway.requestCharge(input);
  input.attemptId = "a2";
  deepEqual(await pending, {
    ok: false, error: { code: "PAYMENT_OUTCOME_UNKNOWN", attemptId: "a1" },
  });
});

test("a lost response returns the original attempt for reconciliation", async () => {
  const attempts: string[] = [];
  const responseLost = new Error("Response lost");
  const lost = createPaymentGateway({
    client: {
      isResponseLost: cause => cause === responseLost,
      async postCharge(input) {
        attempts.push(input.attemptId);
        throw responseLost;
      },
    },
  });
  deepEqual(await lost.requestCharge(request), {
    ok: false, error: { code: "PAYMENT_OUTCOME_UNKNOWN", attemptId: "a1" },
  });
  deepEqual(attempts, ["a1"]);
});
```

La prueba sustituye el cliente. Comprueba la serialización, los tiempos de espera y las respuestas reales con las pruebas de integración del transporte del proyecto.

## Contratos de salida explícitos

Delimita los datos al salir hacia otra aplicación, el cliente HTTP o el consumidor de una consulta. Construye la respuesta por variante a partir de una lista de campos permitidos. Selecciona también los campos de cada objeto anidado. El tipado estructural admite valores con propiedades adicionales y `Readonly` no congela el objeto en ejecución.

- **Comando remoto.** Captura la identidad del intento antes de la llamada. Usa los mismos valores para enviar, conciliar y registrar el resultado.
- **Consulta pública.** Entrega una proyección mínima. Si cambias de lector, añade a la prueba un dato privado y compara la respuesta completa.
- **Evento de integración.** Usa un mapeador por contrato cuando el evento interno contenga más datos. Comprueba el mensaje serializado que recibe el transporte.

Si el propio límite ya construye una salida exacta, reutilízala. Evita copiar un objeto entero con `{ ...record }` o confiar en una conversión de tipos para quitar campos.

## Traducción y publicación

1. Valida el formato de los datos externos al recibirlos. Una anotación TypeScript no valida el JSON.
2. Traduce los códigos del proveedor al vocabulario del módulo en el adaptador. Un código desconocido requiere tratamiento explícito.
3. Aplica la transición del agregado. El evento de dominio describe un hecho interno y puede contener información privada.
4. Construye el evento de integración con los datos acordados. Coordina la persistencia y la entrega según las garantías del proyecto. Si una caída tras guardar pudiera perder el evento, considera registrar el mensaje pendiente en la misma transacción.
5. Comprueba el comportamiento ante una segunda entrega y ante mensajes fuera de orden. Un pedido ya pagado no debe generar un segundo cobro.

Al cambiar una API de solicitud y respuesta, enumera los consumidores y las versiones que coexistirán. Añadir un valor a un catálogo cerrado puede romper un consumidor exhaustivo. Para reemplazar un campo, ofrece primero una representación compatible o una versión paralela. Migra lectores, después escritores, y conserva una ruta de reversión. Si llegan ambos campos con valores incompatibles, rechaza la ambigüedad. Retira la versión antigua cuando hayan migrado sus consumidores y vencido el plazo acordado. Comprueba también los contratos de error, la semántica y las unidades.

Para eventos, prueba además la reproducción de mensajes históricos y la [migración de un mismo hecho entre dos formatos](event-consumers.md#evolución-de-contratos).

## Qué hacer cuando algo falla

- **Solicitud repetida.** Distingue el identificador del intento de cobro del pedido y del identificador de cada mensaje. Reserva la clave de idempotencia dentro de su ámbito. Acepta la repetición con los mismos datos según el contrato y rechaza la reutilización con una intención distinta. Resuelve también dos intentos concurrentes con la misma clave.
- **Se guardó el cambio y falló la publicación.** Cuando la entrega sea necesaria, guarda el mensaje pendiente junto con el cambio en la misma unidad atómica (bandeja de salida). Un proceso lo entrega y registra el avance. Si se cae después del envío, puede enviarlo otra vez.
- **El consumidor recibe un duplicado.** Comprueba y registra la identidad del evento junto con el efecto local en la misma escritura. Para un efecto remoto usa una clave estable aceptada por el proveedor o un mecanismo de conciliación. Marcar el evento como procesado antes de asegurar el efecto puede perder trabajo.
- **Los mensajes llegan desordenados.** Si el orden es importante, define su ámbito y una secuencia por entidad o flujo. Trata duplicados, huecos y mensajes atrasados según el contrato. La hora del servidor por sí sola no garantiza ese orden.
- **La respuesta se pierde.** Consulta el estado del intento o reintenta con la misma clave si está permitido. Distingue los fallos transitorios de los rechazos definitivos y acota los reintentos.

## Procesos que cruzan límites

Si una compra reserva existencias y después intenta cobrar, decide qué hacer ante un rechazo definitivo, una demora y una aprobación tardía. Cuando el flujo deba sobrevivir a reinicios, conserva su estado, la correlación de mensajes y la próxima acción pendiente. Una política simple puede reaccionar a un evento. Para varios pasos dependientes con plazos y compensaciones, considera un coordinador de proceso.

Por ejemplo, tras un rechazo definitivo se puede solicitar liberar la reserva si esa es la política acordada. Liberar es otra operación de negocio, puede fallar y debe tolerar repeticiones. Si el cobro sigue incierto, concilia su estado antes de iniciar una compensación incompatible. Determina quién resuelve un caso que agota los reintentos.
