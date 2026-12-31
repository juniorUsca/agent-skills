import type { OrdersModule } from "@/modules/orders";
import type { AgentId, MessageId, OrganizationId } from "./modules/inbox/domain/value-objects/identifiers.vo";
import type { createGetOrderStatusQuery } from "./modules/orders/application/queries/get-order-status/get-order-status.query";

type MessageKey<T extends MessageId> = T;
// @ts-expect-error An agent ID cannot identify a message.
type WrongActor = MessageKey<AgentId>;
// @ts-expect-error An organization ID cannot identify a message.
type WrongScope = MessageKey<OrganizationId>;
// @ts-expect-error A raw string has not been validated.
type UncheckedId = MessageKey<string>;
// @ts-expect-error The public module must keep the repository private.
type Repository = OrdersModule["orderRepository"];

declare const orders: OrdersModule;
declare const dependencies: Parameters<typeof createGetOrderStatusQuery>[0];
declare const buildQuery: typeof createGetOrderStatusQuery;
declare const input: Parameters<OrdersModule["commands"]["confirmOrder"]>[0];

orders.commands.confirmOrder(input);
orders.queries.getOrderStatus({ orderId: "p1" });
buildQuery(dependencies);
// @ts-expect-error Prefer named fields even for one parameter.
orders.commands.confirmOrder("p1");
// @ts-expect-error Operation inputs are immutable.
input.orderId = "p2";
// @ts-expect-error Dependencies are immutable.
dependencies.orderStatusReader = dependencies.orderStatusReader;
// @ts-expect-error A positional dependency must be rejected.
buildQuery(dependencies.orderStatusReader);
// @ts-expect-error A reader is required.
buildQuery({});
// @ts-expect-error An incompatible public return type must fail.
const wrongResult: OrdersModule["queries"]["getOrderStatus"] = async () => "DRAFT";
// @ts-expect-error A list may be empty.
const first: string = ([] as string[])[0];
// @ts-expect-error Explicit undefined is different from an omitted optional field.
const filters: { limit?: number } = { limit: undefined };
