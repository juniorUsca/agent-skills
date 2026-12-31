import { deepEqual, equal, rejects } from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";

const load = createRequire(resolve("out/roundtrip.cjs"));
const { toPaymentApprovedMessage } = load("./v1.js");
const { toPaymentApprovedV2 } = load("./v2.js");
const { createPaymentApprovedConsumer } = load("./consumer.js");

const approved = {
  type: "PAYMENT_APPROVED",
  eventId: "e1",
  orderId: "o1",
  paymentId: "p1",
  occurredAt: "2026-01-10T12:00:00.000Z",
  internalNote: "private",
};

for (const version of ["v1", "v2"]) {
  test("the deployed reader accepts " + version + " over the wire", async () => {
    const encode = version === "v1" ? toPaymentApprovedMessage : toPaymentApprovedV2;
    const body = JSON.parse(JSON.stringify(encode(approved)));
    deepEqual(Object.keys(body).includes("internalNote"), false);
    const actions = [];
    const consume = createPaymentApprovedConsumer({
      recordPaymentApproval: async (input) => {
        actions.push(input);
        return { ok: true, value: "RECORDED" };
      },
    });
    await consume({
      body,
      ack: async () => {
        actions.push("ACK");
      },
      quarantine: async (reason) => {
        actions.push(reason);
      },
      retry: async () => {
        actions.push("RETRY");
      },
    });
    deepEqual(actions, [
      { sourceEventId: "e1", orderId: "o1", paymentId: "p1", approvedAt: approved.occurredAt },
      "ACK",
    ]);
  });
}

const { createPaymentEventsPublisher } = load("./publisher.js");
const { createDispatchPaymentEvents } = load("./dispatch.js");
const event = {
  type: "PAYMENT_APPROVED",
  eventId: "e1",
  paymentId: "p1",
  orderId: "o1",
  occurredAt: "2026-01-10T12:00:00.000Z",
};
test("crash after transport acceptance replays the original payment with a single consumer effect", async () => {
  const queue = [],
    receipts = [],
    effects = [],
    recorded = new Set();
  const publisher = createPaymentEventsPublisher({
    send: async (body) => {
      queue.push(JSON.stringify(body));
    },
  });
  let calls = 0,
    accepted = false;
  const store = {
    claimNext: async () => (accepted ? null : { claimId: "c" + ++calls, event }),
    markAccepted: async (id, claim) => {
      equal(id, event.eventId);
      if (claim === "c1") throw Error("Interrupted after sending");
      equal(claim, "c2");
      accepted = true;
    },
  };
  await rejects(
    createDispatchPaymentEvents({ outbox: store, publisher })({ workerId: "w1" }),
    /Interrupted after sending/,
  );
  equal(accepted, false);
  const resume = createDispatchPaymentEvents({ outbox: store, publisher });
  equal(await resume({ workerId: "w2" }), "ACCEPTED");
  equal(await resume({ workerId: "w2" }), "IDLE");
  deepEqual(
    queue.map((msg) => JSON.parse(msg)),
    [event, event],
  );
  const receive = createPaymentApprovedConsumer({
    recordPaymentApproval: async (input) => {
      if (recorded.has(input.sourceEventId)) return { ok: true, value: "ALREADY_RECORDED" };
      recorded.add(input.sourceEventId);
      effects.push([input.orderId, input.paymentId, input.approvedAt]);
      return { ok: true, value: "RECORDED" };
    },
  });
  for (const msg of queue) {
    await receive({
      body: JSON.parse(msg),
      ack: async () => {
        receipts.push("ACK");
      },
      retry: async () => {
        throw Error("retry");
      },
      quarantine: async () => {
        throw Error("unexpected quarantine");
      },
    });
  }
  deepEqual(effects, [["o1", "p1", event.occurredAt]]);
  deepEqual(receipts, ["ACK", "ACK"]);
});
test("no outbox receipt before acceptance and no mark when the transport fails", async () => {
  let resume,
    marks = 0;
  const barrier = new Promise((resolve) => {
    resume = resolve;
  });
  const store = {
    claimNext: async () => ({ claimId: "c1", event }),
    markAccepted: async () => {
      marks++;
    },
  };
  const failed = createPaymentEventsPublisher({
    send: async () => {
      throw Error("Offline");
    },
  });
  await rejects(
    createDispatchPaymentEvents({ outbox: store, publisher: failed })({ workerId: "w1" }),
    /Offline/,
  );
  equal(marks, 0);
  const task = createDispatchPaymentEvents({
    outbox: store,
    publisher: createPaymentEventsPublisher({
      send: async () => {
        await barrier;
      },
    }),
  })({ workerId: "w2" });
  await new Promise((resolve) => setImmediate(resolve));
  equal(marks, 0);
  resume();
  equal(await task, "ACCEPTED");
  equal(marks, 1);
});
