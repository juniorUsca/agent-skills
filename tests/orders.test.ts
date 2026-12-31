import { deepEqual, equal, throws, rejects } from "node:assert/strict";
import { test } from "node:test";
import { readOrder } from "./infrastructure/outbound/persistence/order/order-record.mapper";
import { removeOrderItem } from "./domain/aggregates/order/remove-order-item.transition";
import { isUtcTimestamp } from "./domain/aggregates/order/order.aggregate";
import { confirmOrder } from "./domain/aggregates/order/order.transitions";
import { createConfirmOrderCommand } from "./application/commands/confirm-order/confirm-order.command";
import { createInMemoryOrderStore } from "./infrastructure/outbound/persistence/order/in-memory-order.repository.adapter";
import * as ordersApi from "@/modules/orders";
import { createOrdersModule } from "@/modules/orders";
import { registerOrderRoutes, type HttpHandler } from "./infrastructure/inbound/http/order.routes";
import { createConfirmOrderController } from "./infrastructure/inbound/http/confirm-order/confirm-order.controller";
import {
  createPaymentApprovedConsumer,
  type Delivery,
} from "./infrastructure/inbound/consumers/payment-approved/payment-approved.consumer";
import { createPaymentGateway } from "./infrastructure/outbound/gateways/payment/payment.gateway.adapter";
import { createGetOrderStatusQuery } from "./application/queries/get-order-status/get-order-status.query";
import { firstOrderId, buildOrderFilters } from "./application/queries/list-orders/order-filters";

const draft = { id: "1", status: "DRAFT", items: [{ id: "A", quantity: 1 }] };
const iso = "2026-08-01T11:00:00.000Z";
test("the persistence mapper rejects malformed records and broken invariants", () => {
  for (const value of [
    null,
    3,
    [],
    true,
    { id: "1" },
    { ...draft, status: "other" },
    { ...draft, confirmedAt: iso },
    { ...draft, status: "CONFIRMED" },
    { ...draft, items: new Array(2) },
    { ...draft, items: [{ id: "a", quantity: "2" }] },
    { ...draft, items: [{ id: "a", quantity: 0 }] },
    { ...draft, id: " " },
    { ...draft, items: [{ id: "", quantity: 3 }] },
    { ...draft, items: [...draft.items, ...draft.items] },
    { ...draft, status: "CONFIRMED", confirmedAt: "yesterday" },
  ])
    throws(() => readOrder(value));
});

test("removing the last line preserves the original and prevents confirmation", () => {
  const now = iso;
  if (!isUtcTimestamp(now)) throw Error();
  const p = readOrder(draft);
  const change = removeOrderItem(p, "A");
  if (!change.ok) throw Error();
  deepEqual(confirmOrder(change.value, now), { ok: false, error: "EMPTY_ORDER" });
  equal(p.items.length, 1);
  deepEqual(removeOrderItem(p, "B"), { ok: false, error: "ITEM_NOT_FOUND" });
});

test("a restored confirmation forbids line changes", () => {
  const data = { ...draft, status: "CONFIRMED", confirmedAt: iso };
  const p = readOrder(data);
  deepEqual(p, data);
  deepEqual(removeOrderItem(p, "A"), { ok: false, error: "ORDER_CLOSED" });
});

test("a stale version cannot save a confirmation", async () => {
  const p = readOrder(draft);
  if (!isUtcTimestamp(iso)) throw Error();
  const c = confirmOrder(p, iso);
  if (!c.ok) throw Error();
  const { orderRepository, events } = createInMemoryOrderStore({ initialRecords: [p] });
  deepEqual(await orderRepository.saveConfirmation(c.value, 0), { ok: false, error: "CONFLICT" });
  equal((await orderRepository.findById(p.id))?.version, 1);
  deepEqual(events(), []);
});

test("an invalid clock prevents writes", async () => {
  const { orderRepository, events } = createInMemoryOrderStore({ initialRecords: [readOrder(draft)] });
  await rejects(
    createConfirmOrderCommand({ orderRepository, now: () => "today" })({ orderId: "1" }),
    /clock/,
  );
  deepEqual(events(), []);
});

test("the registered endpoint executes the injected command and exposes its result through the query", async () => {
  const handlers = new Map<string, HttpHandler>();
  const orders = createOrdersModule({ initialRecords: [draft], now: () => iso });
  let calls = 0;
  const confirmOrderHandler = createConfirmOrderController({
    confirmOrder: (input) => {
      calls++;
      deepEqual(input, { orderId: "1" });
      return orders.commands.confirmOrder(input);
    },
  });
  registerOrderRoutes({
    router: {
      post(path, handler) {
        equal(handlers.has(path), false);
        handlers.set(path, handler);
      },
    },
    confirmOrder: confirmOrderHandler,
  });
  equal(calls, 0);
  const handler = handlers.get("/orders/:orderId/confirm");
  if (!handler) throw Error("Missing route");
  deepEqual(await handler({}), { status: 400, body: { error: "INVALID_ID" } });
  equal(calls, 0);
  deepEqual(await handler({ orderId: "1" }), { status: 200, body: { id: "1", confirmedAt: iso } });
  equal(calls, 1);
  deepEqual(await orders.queries.getOrderStatus({ orderId: "1" }), {
    ok: true,
    value: { id: "1", status: "CONFIRMED", confirmedAt: iso },
  });
  deepEqual(await handler({ orderId: "1" }), { status: 409, body: { error: "ALREADY_CONFIRMED" } });
  equal(calls, 2);
});

const approval = {
  type: "PAYMENT_APPROVED",
  eventId: "e10",
  orderId: "o2",
  paymentId: "p8",
  occurredAt: iso,
};
const observedDelivery = (log: string[]): Delivery => ({
  body: approval,
  ack: async () => {
    log.push("ACK");
  },
  retry: async () => {
    log.push("RETRY");
  },
  quarantine: async (reason) => {
    log.push(reason);
  },
});

test("a pending command cannot be acknowledged until commit", async () => {
  const actions: string[] = [];
  let finish!: () => void;
  const barrier = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const consume = createPaymentApprovedConsumer({
    recordPaymentApproval: async (input) => {
      equal(input.sourceEventId, approval.eventId);
      actions.push("STARTED");
      await barrier;
      actions.push("COMMITTED");
      return { ok: true, value: "RECORDED" };
    },
  });
  const work = consume(observedDelivery(actions));
  await new Promise<void>((resolve) => setImmediate(resolve));
  deepEqual(actions, ["STARTED"]);
  finish();
  await work;
  deepEqual(actions, ["STARTED", "COMMITTED", "ACK"]);
});

test("failed quarantine or retry propagates without acknowledging the original", async () => {
  const log: string[] = [];
  const broken = async () => {
    throw Error("Transport failure");
  };
  const consume = createPaymentApprovedConsumer({
    recordPaymentApproval: async () => ({ ok: false, error: "ORDER_NOT_READY" }),
  });
  await rejects(consume({ ...observedDelivery(log), body: null, quarantine: broken }), /Transport failure/);
  await rejects(consume({ ...observedDelivery(log), retry: broken }), /Transport failure/);
  deepEqual(log, []);
});

test("wrong event types and malformed IDs never trigger a payment update", async () => {
  const log: string[] = [];
  const consume = createPaymentApprovedConsumer({
    recordPaymentApproval: async () => {
      throw Error("Command invoked");
    },
  });
  for (const body of [
    { ...approval, type: "PAYMENT_REJECTED" },
    { ...approval, orderId: 0 },
    { ...approval, paymentId: "" },
    { ...approval, occurredAt: "2026-02-31T00:00:00.000Z" },
  ]) {
    await consume({ ...observedDelivery(log), body });
  }
  deepEqual(log, Array(4).fill("INVALID_EVENT"));
});

test("an unrelated exception with identical text is not mistaken for a lost response", async () => {
  const expectedLoss = new Error("Lost");
  const unexpected = new Error("Lost");
  const gateway = createPaymentGateway({
    client: {
      postCharge: async () => {
        throw unexpected;
      },
      isResponseLost: (cause) => cause === expectedLoss,
    },
  });
  await rejects(
    gateway.requestCharge({ orderId: "o2", attemptId: "a2", amountInCents: 100, currency: "PEN" }),
    (cause) => cause === unexpected,
  );
});

test("both operations accept a frozen input and keep it intact", async () => {
  const store = createInMemoryOrderStore({ initialRecords: [draft] });
  const input = Object.freeze({ orderId: "1" });
  const command = createConfirmOrderCommand({ orderRepository: store.orderRepository, now: () => iso });
  const query = createGetOrderStatusQuery({ orderStatusReader: store.orderStatusReader });
  deepEqual(await query(input), { ok: true, value: { id: "1", status: "DRAFT" } });
  equal((await command(input)).ok, true);
  deepEqual(await query(input), { ok: true, value: { id: "1", status: "CONFIRMED", confirmedAt: iso } });
  deepEqual(input, { orderId: "1" });
});

test("HTTP maps only the validated order ID", async () => {
  const controller = createConfirmOrderController({
    confirmOrder: async (input) => {
      deepEqual(input, { orderId: "o1" });
      return { ok: false, error: "ORDER_NOT_FOUND" };
    },
  });
  equal((await controller({ orderId: "o1", actorId: "untrusted", internal: true })).status, 404);
});

test("factories support frozen dependencies and isolate concurrent readers", async () => {
  const orders = createInMemoryOrderStore(Object.freeze({ initialRecords: [draft] }));
  const readDeps = Object.freeze({ orderStatusReader: orders.orderStatusReader });
  const writeDeps = Object.freeze({ orderRepository: orders.orderRepository, now: () => iso });
  const read = createGetOrderStatusQuery(readDeps);
  const write = createConfirmOrderCommand(writeDeps);
  const readOther = createGetOrderStatusQuery(
    Object.freeze({ orderStatusReader: { findStatus: async () => null } }),
  );
  const input = Object.freeze({ orderId: "1" });
  equal((await write(input)).ok, true);
  deepEqual(await Promise.all([read(input), readOther(input)]), [
    { ok: true, value: { id: "1", status: "CONFIRMED", confirmedAt: iso } },
    { ok: false, error: "ORDER_NOT_FOUND" },
  ]);
});

test("omitted limits stay absent and zero is preserved", () => {
  deepEqual(buildOrderFilters(undefined), {});
  deepEqual(buildOrderFilters(0), { limit: 0 });
});

test("an empty list has no first order ID", () => {
  equal(firstOrderId([]), undefined);
  equal(firstOrderId(["o1", "o2"]), "o1");
});

test("the public factory keeps its adapters private", async () => {
  deepEqual(Object.keys(ordersApi), ["createOrdersModule"]);
  const module = createOrdersModule({ initialRecords: [draft], now: () => iso });
  deepEqual(Object.keys(module).sort(), ["commands", "queries"]);
});

test("an injected public query does not need a command or clock", async () => {
  const orders = createOrdersModule({
    initialRecords: [draft],
    now: () => {
      throw Error("Unexpected clock access");
    },
  });
  const read = orders.queries.getOrderStatus;
  deepEqual(await read({ orderId: "1" }), { ok: true, value: { id: "1", status: "DRAFT" } });
});

test("100 interleaved attempts retain the original IDs and exact wire shape", async () => {
  const unique = new Set<string>();
  const lost = new Error("lost");
  const gateway = createPaymentGateway({
    client: {
      isResponseLost: (error) => error === lost,
      postCharge: async (body) => {
        await Promise.resolve();
        deepEqual(Object.keys(body).sort(), ["amountInCents", "attemptId", "currency", "orderId"]);
        unique.add(body.attemptId);
        throw lost;
      },
    },
  });
  const input = { orderId: "o", attemptId: "a", amountInCents: 1, currency: "PEN" as const, note: "private" };
  const pending = Array.from({ length: 100 }, (_, i) => {
    input.attemptId = "a" + i;
    return gateway.requestCharge(input);
  });
  const answers = await Promise.all(pending);
  equal(unique.size, 100);
  answers.forEach((r, i) =>
    deepEqual(r, { ok: false, error: { code: "PAYMENT_OUTCOME_UNKNOWN", attemptId: "a" + i } }),
  );
});

test("a read result stays independent after the reader mutates its row", async () => {
  const row = { id: "p1", status: "CONFIRMED" as const, confirmedAt: iso, items: ["private"], version: 1 };
  const read = createGetOrderStatusQuery({ orderStatusReader: { findStatus: async () => row } });
  const status = await read({ orderId: "p1" });
  row.id = "p2";
  row.confirmedAt = "modified";
  deepEqual(status, { ok: true, value: { id: "p1", status: "CONFIRMED", confirmedAt: iso } });
});

test("invalid version types and unknown versions never reach the command", async () => {
  const { occurredAt, ...identity } = approval;
  const log: string[] = [];
  const consume = createPaymentApprovedConsumer({
    recordPaymentApproval: async () => {
      throw Error("Unexpected write");
    },
  });
  for (const version of [null, undefined, "2", 3, {}, true]) {
    await consume({ ...observedDelivery(log), body: { ...identity, version, approvedAt: occurredAt } });
  }
  deepEqual(log, Array(6).fill("INVALID_EVENT"));
});
