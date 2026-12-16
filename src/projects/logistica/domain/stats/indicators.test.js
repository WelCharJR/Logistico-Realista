import test from "node:test";
import assert from "node:assert/strict";
import { indicators, hoursText } from "./indicators.js";

const H = 3600e3;
const NOW = Date.parse("2026-12-16T12:00:00Z");
const at = (hoursAgo) => new Date(NOW - hoursAgo * H).toISOString();
const co = (takenAgo, returnedAgo, area = "Furação") => ({ taken_at: at(takenAgo), returned_at: returnedAgo == null ? null : at(returnedAgo), area_name: area });
const rep = (createdAgo, status, deliveredAgo = null) => ({ created_at: at(createdAgo), status, delivered_at: deliveredAgo == null ? null : at(deliveredAgo), updated_at: at(deliveredAgo ?? createdAgo) });

test("indicators: ferramentas fora agora, atrasadas e tempo médio fora das devolvidas no período", () => {
  const r = indicators({ checkouts: [co(2, null), co(20, null, "Rebitagem"), co(10, 6), co(30, 20, "Rebitagem"), co(24 * 10, 24 * 9)], now: NOW, days: 7 });
  assert.equal(r.tools.outNow, 2);
  assert.equal(r.tools.overdueNow, 1);
  assert.equal(r.tools.taken, 4, "retiradas feitas no período (a de 10 dias atrás fica fora)");
  assert.equal(r.tools.avgOutHours, 7, "(4 + 10) / 2: só as devolvidas no período");
});

test("indicators: reposição aberta e tempo médio até atender (entregue, senão a última mudança)", () => {
  const r = indicators({ replenish: [rep(5, "aberto"), rep(3, "recolhido"), rep(8, "atendido", 2), rep(10, "atendido", 6), rep(4, "cancelado", 1), rep(24 * 20, "atendido", 24 * 19)], now: NOW, days: 7 });
  assert.equal(r.replenish.openNow, 2);
  assert.equal(r.replenish.done, 2);
  assert.equal(r.replenish.avgHours, 5, "(6 + 4) / 2");
  const sem = indicators({ replenish: [{ created_at: at(9), status: "atendido", delivered_at: null, updated_at: at(1) }], now: NOW, days: 7 });
  assert.equal(sem.replenish.avgHours, 8);
});

test("indicators: turnos fechados no período, quantos com tudo no lugar e o último", () => {
  const closings = [
    { closed_at: at(1), out_count: 0, closed_by_name: "Bia" },
    { closed_at: at(12), out_count: 2, closed_by_name: "Leo" },
    { closed_at: at(24 * 8), out_count: 0, closed_by_name: "Ana" },
  ];
  const r = indicators({ closings, now: NOW, days: 7 });
  assert.equal(r.closings.count, 2);
  assert.equal(r.closings.clean, 1);
  assert.equal(r.closings.last.closed_by_name, "Bia");
});

test("indicators: por área (fora agora, retiradas e tempo médio), as com mais fora primeiro", () => {
  const r = indicators({ checkouts: [co(2, null), co(20, null, "Rebitagem"), co(30, null, "Rebitagem"), co(10, 6), co(5, 1, null)], now: NOW, days: 7 });
  assert.deepEqual(
    r.byArea.map((a) => [a.name, a.outNow, a.overdue, a.taken, a.avgOutHours]),
    [
      ["Rebitagem", 2, 2, 2, null],
      ["Furação", 1, 0, 2, 4],
      ["Sem área", 0, 0, 1, 4],
    ],
  );
});

test("indicators: sem dados nenhum — zeros e médias vazias (null), nada quebra", () => {
  const r = indicators({ now: NOW, days: 30 });
  assert.equal(r.tools.outNow, 0);
  assert.equal(r.tools.avgOutHours, null);
  assert.equal(r.replenish.avgHours, null);
  assert.equal(r.closings.last, null);
  assert.deepEqual(r.byArea, []);
});

test("hoursText: média legível", () => {
  assert.equal(hoursText(null), "—");
  assert.equal(hoursText(0.4), "menos de 1 h");
  assert.equal(hoursText(5.6), "6 h");
  assert.equal(hoursText(50), "2 dias");
});

test("indicators: tempo até repor conta só pedidos (recorrente e baixa do carrinho nascem atendidos) e ignora durações negativas", () => {
  const r = indicators({
    replenish: [
      { ...rep(8, "atendido", 2), source: "pedido" },
      { ...rep(1, "atendido", 3), source: "pedido" }, // entrega calculada antes do registro: negativa
      { ...rep(0, "atendido", 0), source: "recorrente" },
    ],
    now: NOW,
    days: 7,
  });
  assert.equal(r.replenish.done, 3, "atendidas no período: todas");
  assert.equal(r.replenish.avgHours, 6);
});

test("indicators: 12 h exatas ainda não é atrasada (como no painel FOD)", () => {
  assert.equal(indicators({ checkouts: [co(12, null)], now: NOW, days: 7 }).tools.overdueNow, 0);
});

test("indicators: áreas de mesmo nome em hangares diferentes ficam separadas", () => {
  const r = indicators({ checkouts: [{ ...co(2, null, "Estação 1"), building_id: "H-01" }, { ...co(3, null, "Estação 1"), building_id: "H-02" }], now: NOW, days: 7 });
  assert.deepEqual(r.byArea.map((a) => [a.name, a.building]).sort(), [["Estação 1", "H-01"], ["Estação 1", "H-02"]]);
});
