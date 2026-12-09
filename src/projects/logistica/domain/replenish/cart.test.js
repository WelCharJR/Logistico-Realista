import test from "node:test";
import assert from "node:assert/strict";
import { cartDuration, cartOverlaps, cartRounds, cartSummary, canCancelNow, nextDeparture, normalizeCart, readyAt, settleDue } from "./cart.js";

const sp = (s) => new Date(s + "-03:00"); // horário de São Paulo
const cart = normalizeCart({ times: ["14:00", "08:00", "10:30", "10:30", "25:00"] });
const pedido = (o = {}) => ({ key: "r1", kind: "pedido", status: "aberto", targetKind: "kanban", targetId: "K-01", boxId: "A-1", createdAt: "2026-12-08T13:05:00Z", request: { id: "r1", status: "aberto", created_at: "2026-12-08T13:05:00Z", updated_at: "2026-12-08T13:05:00Z" }, ...o });

test("horários: ordenados, sem repetidos nem inválidos; dias úteis por padrão", () => {
  assert.deepEqual(cart, { times: ["08:00", "10:30", "14:00"], days: [1, 2, 3, 4, 5] });
});

test("próxima saída: mesmo dia, próximo dia útil, sem horários", () => {
  assert.equal(nextDeparture(cart, sp("2026-12-08T10:05")).getTime(), sp("2026-12-08T10:30").getTime()); // terça
  assert.equal(nextDeparture(cart, sp("2026-12-08T10:30")).getTime(), sp("2026-12-08T10:30").getTime());
  assert.equal(nextDeparture(cart, sp("2026-12-11T15:00")).getTime(), sp("2026-12-14T08:00").getTime()); // sexta → segunda
  assert.equal(nextDeparture(normalizeCart({}), sp("2026-12-08T10:00")), null);
});

test("pronto para ir: pedido, pescador pronto, recolhido não vai", () => {
  assert.equal(readyAt(pedido()).toISOString(), "2026-12-08T13:05:00.000Z");
  assert.equal(readyAt(pedido({ status: "pronto", request: { id: "r", status: "pronto", created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-08T15:00:00Z" } })).toISOString(), "2026-12-08T15:00:00.000Z");
  assert.equal(readyAt(pedido({ status: "recolhido" })), null);
});

test("voltas: agrupa por saída e termina em saída + caminho/1,5 + 45 s por caixa", () => {
  assert.equal(cartDuration(90, 2), 150);
  const items = [pedido(), pedido({ key: "r2", boxId: "A-2" }), pedido({ key: "r3", createdAt: "2026-12-08T14:00:00Z", request: { id: "r3", status: "aberto", created_at: "2026-12-08T14:00:00Z" } })];
  const rounds = cartRounds(cart, items, sp("2026-12-08T09:00"), (its) => cartDuration(90, its.length));
  assert.deepEqual(rounds.map((r) => [r.departAt.toISOString(), r.items.length]), [["2026-12-08T13:30:00.000Z", 2], ["2026-12-08T17:00:00.000Z", 1]]);
  assert.equal(rounds[0].endAt.getTime() - rounds[0].departAt.getTime(), 150000);
});

test("baixa só de voltas terminadas, com a ação certa", () => {
  const items = [pedido(), pedido({ key: "p1", targetKind: "pescador", boxId: "2" }), pedido({ key: "p2", targetKind: "pescador", boxId: "3", status: "pronto", request: { id: "p2", status: "pronto", created_at: "2026-12-08T13:00:00Z", updated_at: "2026-12-08T13:00:00Z" } })];
  const rounds = cartRounds(cart, items, sp("2026-12-08T09:00"), () => 600);
  assert.deepEqual(settleDue(rounds, sp("2026-12-08T10:35")), []);
  const due = settleDue(rounds, sp("2026-12-08T10:40"));
  assert.deepEqual(due.map((d) => d.action), ["attend", "pickUp", "return"]);
  assert.equal(due[0].deliveredAt, "2026-12-08T13:40:00.000Z");
  assert.equal(due[0].roundAt, "2026-12-08T13:30:00.000Z");
});

test("cancela só antes da saída", () => {
  const it = pedido();
  const rounds = cartRounds(cart, [it], sp("2026-12-08T09:00"), () => 600);
  assert.equal(canCancelNow(it, rounds, sp("2026-12-08T10:29")), true);
  assert.equal(canCancelNow(it, rounds, sp("2026-12-08T10:30")), false);
  assert.equal(canCancelNow(pedido({ key: "fora" }), rounds, sp("2026-12-08T11:00")), true);
});

test("horários atropelados entre hangares", () => {
  const r = (h, m, min) => ({ departAt: sp(`2026-12-08T${h}:${m}`), endAt: new Date(sp(`2026-12-08T${h}:${m}`).getTime() + min * 60000), items: [1] });
  const o = cartOverlaps([{ buildingId: "H-01", rounds: [r("08", "00", 40)] }, { buildingId: "H-02", rounds: [r("08", "20", 10)] }, { buildingId: "H-03", rounds: [r("09", "00", 10)] }]);
  assert.deepEqual(o.map((x) => [x.a, x.b]), [["H-01", "H-02"]]);
});

test("resumo do carrinho", () => {
  const rounds = cartRounds(cart, [pedido(), pedido({ key: "r2" })], sp("2026-12-08T09:00"), () => 600);
  assert.equal(cartSummary(cart, rounds, sp("2026-12-08T09:00")), "Próximo carrinho: 10:30 · 2 caixas");
  assert.equal(cartSummary(cart, rounds, sp("2026-12-08T10:32")), "Carrinho passando · termina 10:40");
  assert.equal(cartSummary(cart, [], sp("2026-12-08T09:00")), "Próximo carrinho: 10:30 · sem pedidos");
  assert.equal(cartSummary(normalizeCart({}), [], sp("2026-12-08T09:00")), "Sem horário de carrinho");
});
