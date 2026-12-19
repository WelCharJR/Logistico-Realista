import test from "node:test";
import assert from "node:assert/strict";
import { kanbanMaterials, stockText, STOCK, checkedText, countStatus, daysSince, demoStock, groupResults, kanbanStock, minOf, slotStatus, stockAlerts, alertBadge, stockAlertsCached } from "./stock.js";

const NOW = Date.parse("2026-11-26T12:00:00Z");
const ago = (days) => new Date(NOW - days * 86400000).toISOString();
const box = (qty, days, extra = {}) => ({ id: "A-1", code: "MS21042", name: "Porca", unit: "un", qty, checkedAt: days === null ? undefined : ago(days), ...extra });

test("situação da caixa, mínimo/capacidade e dias desde a conferência", () => {
  // situação da caixa
  {
    assert.equal(slotStatus({ code: "" }, NOW).status, "empty");
    assert.equal(slotStatus(box(10, 2), NOW).status, "full");
    assert.equal(slotStatus(box(7, 2), NOW).status, "ok");
    assert.equal(slotStatus(box(3, 2), NOW).status, "low"); // mínimo padrão = 3 (30% de 10)
    assert.equal(slotStatus(box(0, 2), NOW).status, "out");
    assert.equal(slotStatus(box(8, null), NOW).status, "unknown"); // nunca conferida
    assert.equal(slotStatus(box(8, STOCK.staleDays + 1), NOW).status, "unknown"); // conferência velha
    assert.equal(slotStatus(box(8, STOCK.staleDays), NOW).status, "ok"); // no limite ainda vale
  }
  // mínimo e capacidade configuráveis
  {
    assert.equal(minOf({}), 3);
    assert.equal(minOf({ capacity: 50 }), 15);
    assert.equal(minOf({ min: 0 }), 0);
    assert.equal(slotStatus(box(5, 1, { min: 5 }), NOW).status, "low");
    assert.equal(slotStatus(box(20, 1, { capacity: 20 }), NOW).status, "full");
  }
  // dias desde a conferência
  {
    assert.equal(daysSince(undefined, NOW), null);
    assert.equal(daysSince(ago(3), NOW), 3);
    assert.equal(checkedText(null), "nunca conferida");
    assert.equal(checkedText(0), "conferida hoje");
    assert.equal(checkedText(45), "conferida há 45 dias");
  }
});

test("kanban soma só as caixas conferidas; busca agrupa e escolhe caixa com material", () => {
  // kanban soma só as caixas conferidas
  {
    const k = kanbanStock([box(10, 1), box(10, 1), box(10, 90)], NOW);
    assert.equal(k.status, "full");
    assert.equal(k.qty, 20);
    assert.equal(k.staleBoxes, 1);
    assert.equal(kanbanStock([box(0, 1), box(0, 4)], NOW).status, "out");
    assert.equal(kanbanStock([box(2, 1), box(1, 1)], NOW).status, "low");
    const unknown = kanbanStock([box(10, 60), box(10, null)], NOW);
    assert.equal(unknown.status, "unknown");
    assert.equal(unknown.lastDays, 60);
  }
  // busca: um item por kanban, com estoque primeiro e 'acabou' por último
  {
    const k = (id) => ({ id, name: id });
    const results = [
      { kanban: k("K-02"), slot: box(0, 1, { id: "A-1" }) },
      { kanban: k("K-03"), slot: box(9, 80, { id: "B-2" }) },
      { kanban: k("K-01"), slot: box(10, 1, { id: "A-1" }) },
      { kanban: k("K-01"), slot: box(10, 2, { id: "A-2" }) },
    ];
    const groups = groupResults(results, NOW);
    assert.deepEqual(groups.map((g) => [g.kanban.id, g.stock.status]), [["K-01", "full"], ["K-03", "unknown"], ["K-02", "out"]]);
    assert.equal(groups[0].slots.length, 2);
    assert.deepEqual(countStatus(groups), { full: 1, ok: 0, low: 0, out: 1, unknown: 1 });
  }
  // caixa escolhida para abrir é uma com material
  {
    const k = { id: "K-01", name: "" };
    const [g] = groupResults([{ kanban: k, slot: box(0, 1, { id: "A-1" }) }, { kanban: k, slot: box(6, 1, { id: "A-2" }) }], NOW);
    assert.equal(g.slot.id, "A-2");
  }
});

test("alertas do hangar e estoque de exemplo", () => {
  // alertas do hangar contam por caixa
  {
    const kanbans = [{ slots: [box(0, 1), box(2, 1), box(9, 1), box(9, null), { id: "B-1", code: "" }] }];
    assert.deepEqual(stockAlerts(kanbans, NOW), { full: 0, ok: 1, low: 1, out: 1, unknown: 1 });
  }
  // exemplo de demonstração: variado, repetível e não mexe em caixas vazias
  {
    const slots = Array.from({ length: 60 }, (_, i) => ({ id: "S" + i, code: "P" + (i % 5), qty: 10, unit: "un" }));
    slots.push({ id: "X", code: "", qty: 0 });
    const kanbans = [{ id: "K-01", slots }];
    const a = demoStock(kanbans, NOW),
      b = demoStock(kanbans, NOW);
    assert.deepEqual(a, b);
    const counts = stockAlerts(a, NOW);
    for (const status of ["full", "low", "out", "unknown"]) assert.ok(counts[status] + (status === "full" ? counts.ok : 0) > 0, status);
    assert.deepEqual(a[0].slots.at(-1), { id: "X", code: "", qty: 0 });
  }
});

test("selo de alertas da barra: cor pela pior situação, texto curto", () => {
  const red = { n: 76, label: "acabaram", tone: "red" };
  const amber = { n: 51, label: "acabando", tone: "amber" };
  assert.deepEqual(alertBadge({ low: 51, out: 76, unknown: 3 }), { label: "76 acabaram", tone: "red", parts: [red, amber] });
  assert.equal(alertBadge({ low: 0, out: 1 }).label, "1 acabou");
  assert.deepEqual(alertBadge({ low: 51 }), { label: "51 acabando", tone: "amber", parts: [amber] });
  assert.deepEqual(alertBadge({ low: 0, out: 0, unknown: 2 }), { label: "2 sem conferência", tone: "gray", parts: [{ n: 2, label: "sem conferência", tone: "gray" }] });
  for (const none of [{ low: 0, out: 0, unknown: 0 }, {}]) assert.deepEqual(alertBadge(none), { label: "Estoque ok", tone: "ok", parts: [] });
});

test("alertas com memória por kanban: mesmo resultado, e só o kanban alterado é recalculado", () => {
  const now = Date.parse("2026-11-01T12:00:00Z");
  const day = 86400000;
  const k1 = { id: "K-1", slots: [{ id: "A-1", code: "X1", qty: 0, checkedAt: new Date(now - day).toISOString() }] };
  const k2 = { id: "K-2", slots: [{ id: "A-1", code: "X2", qty: 10, checkedAt: new Date(now - day).toISOString() }] };
  assert.deepEqual(stockAlertsCached([k1, k2], now), stockAlerts([k1, k2], now));
  // kanban editado vira outro objeto: o total acompanha
  const k1b = { ...k1, slots: [{ ...k1.slots[0], qty: 10 }] };
  assert.deepEqual(stockAlertsCached([k1b, k2], now), stockAlerts([k1b, k2], now));
  // depois de muito tempo, "sem informação" aparece mesmo sem editar
  const later = now + 40 * day;
  assert.deepEqual(stockAlertsCached([k1b, k2], later), stockAlerts([k1b, k2], later));
});

test("cartão do kanban e busca dizem o mesmo número: só as caixas conferidas somam, as outras são avisadas", () => {
  const now = Date.parse("2026-12-19T12:00:00Z");
  const box = (id, code, qty, checkedAt, name = "") => ({ id, code, name, qty, unit: "un", capacity: 10, checkedAt });
  const fresh = "2026-12-18T12:00:00Z";
  const kanban = { id: "K-01", slots: [box("A-1", "AN3", 8, fresh, "Parafuso"), box("A-2", "MS20615", 10, fresh), box("A-3", "MS20615", 10, fresh, "Rebite de monel"), box("A-4", "MS20615", 20, null), { id: "A-5", code: "" }] };
  const list = kanbanMaterials(kanban, null, now);
  assert.deepEqual(list.map((m) => [m.code, m.name]), [["MS20615", "Rebite de monel"], ["AN3", "Parafuso"]], "mais caixas primeiro; nome de qualquer caixa que tenha");
  assert.equal(stockText(list[0]), "20 un em 2 caixas · 1 caixa sem conferência");
  assert.equal(kanbanMaterials(kanban, "AN3", now)[0].code, "AN3", "o material achado vem primeiro");
  assert.equal(stockText(kanbanMaterials({ id: "K", slots: [box("A-1", "X", 5, null)] }, null, now)[0]), "nunca conferida · pode não ter mais");
});
