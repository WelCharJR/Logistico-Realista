import test from "node:test";
import assert from "node:assert/strict";
import { isDue, periodKey } from "./period.js";
import { dueRecurring, normalizeRecurring } from "./recurring.js";
import { buildQueue, openCount, queueRows } from "./queue.js";
import { fillKanbanBox, pescadorOut } from "./effects.js";
import { can } from "./permissions.js";
import { AREA_TYPES, hasModel } from "../hangar/stationLayout.js";

const d = (s) => new Date(s + "T12:00:00");
const slot = (id, o = {}) => ({ id, code: "", name: "", qty: 0, unit: "un", ...o });
const kanban = (o = {}) => ({ id: "K-03", name: "Ferramentas", x: 0, z: 0, slots: [slot("A-1", { code: "MS21042", name: "Porca", qty: 2, capacity: 10, checkedAt: "2026-12-07T10:00:00Z" }), slot("A-2", { code: "NAS1097", name: "Rebite", qty: 9, capacity: 10, checkedAt: "2026-12-07T10:00:00Z" }), slot("A-3")], ...o });
const pescador = (o = {}) => ({ id: "PE-01", name: "Pescador 1", x: 5, z: 0, rotation: 0, boxes: [{ id: "1", perSide: 5, cells: [] }, { id: "2", perSide: 5, cells: [] }], ...o });
const factory = (content) => ({ buildings: [{ id: "H-01", type: "hangar", name: "Montagem", content: { kanbans: [], pescadores: [], areas: [], paths: [], rooms: [], ...content } }] });
const req = (o) => ({ id: "r1", building_id: "H-01", target_kind: "kanban", target_id: "K-03", box_id: "A-2", source: "pedido", period: null, status: "aberto", requested_by: "ana", requester: "u-ana", created_at: "2026-12-08T09:00:00Z", label: "NAS1097 · Rebite", ...o });

test("período: semana ISO e mês", () => {
  assert.equal(periodKey("week", d("2026-12-27")), "2026-W52");
  assert.equal(periodKey("week", d("2026-12-28")), "2026-W53");
  assert.equal(periodKey("week", d("2027-01-04")), "2027-W01");
  assert.equal(periodKey("month", d("2026-12-09")), "2026-12");
});

test("vence no dia do combinado dentro do período", () => {
  assert.equal(isDue({ every: "week", day: 1 }, d("2026-12-08")), true); // terça, combinado de segunda
  assert.equal(isDue({ every: "week", day: 3 }, d("2026-12-08")), false); // quarta ainda não chegou
  assert.equal(isDue({ every: "week", day: 7 }, d("2026-12-13")), true); // domingo
  assert.equal(isDue({ every: "month", day: 10 }, d("2026-12-09")), false);
  assert.equal(isDue({ every: "month", day: 9 }, d("2026-12-09")), true);
});

test("combinados inválidos saem; caixas repetidas também", () => {
  assert.deepEqual(normalizeRecurring([{ id: "c1", boxes: ["A-1", "A-1", 3], every: "week", day: 9 }, { every: "ano" }, null]), [{ id: "c1", boxes: ["A-1"], every: "week", day: 7 }]);
});

test("recorrente vencido aparece até ser atendido ou cancelado no período; volta no seguinte", () => {
  const f = factory({ kanbans: [kanban({ recurring: [{ id: "c1", boxes: ["A-1", "A-2"], every: "week", day: 1 }] })] });
  const tue = d("2026-12-08");
  assert.deepEqual(dueRecurring(f, [], tue).map((r) => r.boxId), ["A-1", "A-2"]);
  const done = [req({ box_id: "A-1", source: "recorrente", period: "2026-W50", status: "atendido" }), req({ id: "r2", box_id: "A-2", source: "recorrente", period: "2026-W50", status: "cancelado" })];
  assert.deepEqual(dueRecurring(f, done, tue), []);
  assert.equal(dueRecurring(f, done, d("2026-12-14")).length, 2);
  assert.equal(dueRecurring(f, [], d("2026-12-08"))[0].period, "2026-W50");
});

test("fila: pedidos, recorrentes, sugestões; sem duplicar caixa; conta abertos", () => {
  const f = factory({ kanbans: [kanban({ recurring: [{ id: "c1", boxes: ["A-3"], every: "week", day: 1 }] })] });
  const q = buildQueue(f, [req(), req({ id: "r9", status: "atendido" })], d("2026-12-08"));
  assert.deepEqual(q.map((i) => [i.kind, i.boxId]), [["pedido", "A-2"], ["recorrente", "A-3"], ["sugestao", "A-1"]]);
  assert.equal(openCount(q), 2);
  // A-2 não vira sugestão (já tem pedido); A-1 está acabando (2 de 10)
  const withReq = buildQueue(f, [req({ box_id: "A-1" })], d("2026-12-08"));
  assert.ok(!withReq.some((i) => i.kind === "sugestao" && i.boxId === "A-1"));
});

test("pedido de kanban apagado continua na fila com o rótulo gravado", () => {
  const q = buildQueue(factory({}), [req({ target_id: "K-99" })], d("2026-12-08"));
  assert.equal(q.length, 1);
  assert.equal(q[0].label, "NAS1097 · Rebite");
});

test("linhas do painel: filtro por hangar", () => {
  const f = { buildings: [...factory({}).buildings, { id: "H-02", type: "hangar", name: "Asa", content: { kanbans: [], pescadores: [], areas: [], paths: [], rooms: [] } }] };
  const q = buildQueue(f, [req(), req({ id: "r2", building_id: "H-02" })], d("2026-12-08"));
  assert.equal(queueRows(q, { buildingId: "H-02" }).length, 1);
  assert.equal(queueRows(q, {}).length, 2);
  assert.equal(queueRows(q, {})[0].hangar, "Montagem");
});

test("atender kanban: caixa cheia e conferida agora", () => {
  const l = { kanbans: [kanban()] };
  const k = fillKanbanBox(l, "K-03", "A-1", "2026-12-09T10:00:00.000Z").kanbans[0];
  assert.deepEqual([k.slots[0].qty, k.slots[0].checkedAt], [10, "2026-12-09T10:00:00.000Z"]);
  assert.equal(fillKanbanBox(l, "K-99", "A-1", "x"), l);
});

test("caixas de pescador fora do lugar", () => {
  const m = pescadorOut([req({ target_kind: "pescador", target_id: "PE-01", box_id: "2" }), req({ id: "r2", target_kind: "pescador", target_id: "PE-01", box_id: "1", status: "recolhido" }), req({ id: "r3", target_kind: "pescador", target_id: "PE-01", box_id: "3", status: "atendido" })], "H-01");
  assert.deepEqual([...m.entries()], [["PE-01:2", "aberto"], ["PE-01:1", "recolhido"]]);
});

test("quem pode o quê", () => {
  const mine = req({ requester: "u-ana" });
  assert.equal(can("editor", "attend", mine, "u-x"), true);
  assert.equal(can("admin", "attend", mine, "u-x"), true, "administrador atende como editor");
  assert.equal(can("pending", "request"), false, "pendente não pede");
  assert.equal(can("local", "combos"), true);
  assert.equal(can("not-editor", "request"), true);
  assert.equal(can("not-editor", "cancel", mine, "u-ana"), true);
  assert.equal(can("not-editor", "cancel", mine, "u-bob"), false);
  assert.equal(can("not-editor", "cancel", { ...mine, status: "recolhido" }, "u-ana"), false);
  assert.equal(can("not-editor", "attend", mine, "u-ana"), false);
  assert.equal(can("viewer", "request"), false);
});

test("área ponto de recolha, sem estação", () => {
  assert.equal(AREA_TYPES.pickup.label, "Ponto de recolha");
  assert.equal(hasModel("pickup"), false);
});

test("layout salvo: combinados normalizados no kanban e no pescador", async () => {
  const { normalizeLayout } = await import("../hangar/layout.js");
  const l = normalizeLayout({ kanbans: [kanban({ recurring: [{ id: "c1", boxes: ["A-1"], every: "month", day: 40 }, { every: "x" }] })], pescadores: [pescador({ recurring: [{ id: "p", boxes: ["2"], every: "week", day: 2 }] })] });
  assert.deepEqual(l.kanbans[0].recurring, [{ id: "c1", boxes: ["A-1"], every: "month", day: 28 }]);
  assert.deepEqual(l.pescadores[0].recurring, [{ id: "p", boxes: ["2"], every: "week", day: 2 }]);
  assert.equal("recurring" in normalizeLayout({ kanbans: [kanban()] }).kanbans[0], false);
});

test("ações: pedido existente vira update; recorrente calculado vira registro com período", async () => {
  const { actionFor, newRequest } = await import("./actions.js");
  const f = factory({ kanbans: [kanban({ recurring: [{ id: "c1", boxes: ["A-3"], every: "month", day: 1 }] })], pescadores: [pescador()] });
  const [ped, rec] = buildQueue(f, [req()], d("2026-12-08"));
  assert.deepEqual(actionFor(ped, "attend"), { update: { id: "r1", patch: { status: "atendido" } }, effect: "fill" });
  const a = actionFor(rec, "cancel");
  assert.deepEqual([a.insert.source, a.insert.status, a.insert.period, a.effect], ["recorrente", "cancelado", "2026-12", null]);
  assert.equal(actionFor({ ...ped, targetKind: "pescador" }, "attend").effect, "return");
  assert.deepEqual(newRequest({ buildingId: "H-01", targetKind: "pescador", targetId: "PE-01", boxId: "2" }, "Caixa 2").status, "aberto");
});

test("combinado por caixa: liga, troca e desliga sem mexer nas outras", async () => {
  const { boxRecurring, setBoxRecurring } = await import("./recurring.js");
  let r = setBoxRecurring([], "A-1", "week", 1);
  r = setBoxRecurring(r, "A-2", "week", 1);
  assert.deepEqual(r.map((c) => c.boxes), [["A-1", "A-2"]]);
  r = setBoxRecurring(r, "A-2", "month", 5);
  assert.deepEqual(boxRecurring(r, "A-2"), { every: "month", day: 5 });
  assert.deepEqual(boxRecurring(r, "A-1"), { every: "week", day: 1 });
  r = setBoxRecurring(setBoxRecurring(r, "A-1", null), "A-2", null);
  assert.deepEqual(r, []);
  assert.equal(boxRecurring(undefined, "A-1"), null);
});

test("pedido aberto mostra o material gravado, mesmo se a caixa mudou de material", () => {
  const f = factory({ kanbans: [kanban()] }); // A-2 hoje é NAS1097 · Rebite
  const q = buildQueue(f, [req({ label: "MS21042 · Porca — Ferramentas · caixa A-2" })], d("2026-12-08"));
  assert.deepEqual([q[0].label, q[0].sub], ["MS21042 · Porca", "Ferramentas · caixa A-2"]);
});

test("recorrente vencido sabe quando venceu; pronto conta como aberto e fora do armário", async () => {
  const f = factory({ kanbans: [kanban({ recurring: [{ id: "c1", boxes: ["A-1"], every: "week", day: 1 }] })] });
  assert.equal(new Date(dueRecurring(f, [], d("2026-12-09")).at(0).dueAt).getDate(), 7); // segunda 07/12
  const m = pescadorOut([req({ target_kind: "pescador", target_id: "PE-01", box_id: "2", status: "pronto" })], "H-01");
  assert.equal(m.get("PE-01:2"), "pronto");
  assert.equal(buildQueue(factory({}), [req({ status: "pronto" })], d("2026-12-08")).length, 1);
});

test("combinado novo não conta o período que já passou: pronto desde quando foi salvo", async () => {
  const { setBoxRecurring } = await import("./recurring.js");
  const r = setBoxRecurring([], "A-1", "week", 1, "2026-12-09T15:00:00.000Z");
  assert.equal(r[0].since, "2026-12-09T15:00:00.000Z");
  const f = factory({ kanbans: [kanban({ recurring: r })] });
  assert.equal(dueRecurring(f, [], d("2026-12-09"))[0].dueAt, "2026-12-09T15:00:00.000Z");
});
