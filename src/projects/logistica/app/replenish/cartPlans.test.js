import test from "node:test";
import assert from "node:assert/strict";
import { cartPlans, stopsOf } from "./cartPlans.js";

const sq = (x, z) => [{ x: x - 1, z: z - 1 }, { x: x + 1, z: z - 1 }, { x: x + 1, z: z + 1 }, { x: x - 1, z: z + 1 }];
const content = { kanbans: [{ id: "K-01", x: 0, z: 0, rotation: 0, slots: [] }], pescadores: [{ id: "PE-01", x: 10, z: 5, boxes: [] }], areas: [{ id: "A-9", type: "pickup", points: sq(12, 8) }], paths: [], rooms: [], cart: { times: ["10:30"] } };
const factory = { buildings: [{ id: "H-01", type: "hangar", name: "H", width: 60, depth: 44, height: 8.5, gates: { start: true, end: true }, docks: 2, content }] };
const item = (o) => ({ key: o.key, kind: "pedido", status: "aberto", buildingId: "H-01", targetKind: "kanban", targetId: "K-01", boxId: "A-1", createdAt: "2026-12-08T12:00:00Z", request: { id: o.key, status: "aberto", created_at: "2026-12-08T12:00:00Z" }, ...o });

test("paradas: um por kanban com as caixas dele; pescador vai ao ponto de recolha", () => {
  const s = stopsOf(content, [item({ key: "a" }), item({ key: "b", boxId: "A-2" }), item({ key: "c", targetKind: "pescador", targetId: "PE-01", boxId: "1" })]);
  assert.deepEqual(s.map((x) => [x.id, x.boxes]), [["K-01", 2], ["A-9", 1]]);
});

test("voltas com rota e duração pelo caminho", () => {
  const m = cartPlans(factory, [item({ key: "a" }), item({ key: "s", kind: "sugestao" })], new Date("2026-12-08T12:00:00Z"));
  const { rounds, planOf } = m.get("H-01");
  assert.equal(rounds.length, 1);
  assert.equal(rounds[0].items.length, 1);
  const plan = planOf(rounds[0]);
  assert.ok(plan.length > 40);
  assert.equal(rounds[0].endAt - rounds[0].departAt, Math.round((plan.length / 1.5 + 45) * 1000));
  assert.equal(cartPlans({ buildings: [{ ...factory.buildings[0], content: { ...content, cart: undefined } }] }, [], new Date()).size, 0);
});
