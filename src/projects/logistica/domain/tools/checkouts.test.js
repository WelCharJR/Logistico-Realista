import test from "node:test";
import assert from "node:assert/strict";
import { OVERDUE_HOURS, WAIT_PROBLEM, cabinetWithCheckouts, historyByTool, mergeRows, ownConflict, canGiveBack, checkoutMode, durationText, fodByArea, fodSummary, fromRow, legacyCheckouts, openCheckouts, outInfo, removalProblem, takeProblem, toolKey, withCheckouts } from "./checkouts.js";

const HOUR = 3600e3;
const NOW = Date.parse("2026-12-15T20:00:00Z");
const ago = (h) => new Date(NOW - h * HOUR).toISOString();
const sq = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
const tool = (id, extra = {}) => ({ id, type: "torquimetro", code: "TQ-" + id, name: "Torquímetro", out: null, calibratedAt: null, calibrationDays: null, ...extra });
const layout = {
  areas: [
    { id: "A-1", name: "Asa KC-390", type: "wing", points: sq(0, 0, 10, 10) },
    { id: "A-2", name: "Cauda ST", type: "tail", points: sq(20, 0, 30, 10) },
  ],
  kanbans: [],
  cabinets: [
    { id: "G-01", name: "Gaveteiro", x: 5, z: 5, drawers: [{ id: "1", tools: [tool("1-01"), tool("1-02", { out: { who: "Ana", since: ago(3) } })] }] },
    { id: "G-02", name: "Fora", x: 50, z: 50, drawers: [{ id: "1", tools: [tool("1-01")] }] },
  ],
};
const row = (extra = {}) => ({ id: "r1", building_id: "H-02", cabinet_id: "G-01", tool_id: "1-01", tool_label: "TQ-1-01 Torquímetro", area_id: "A-1", area_name: "Asa KC-390", taken_by: "u1", taken_by_name: "Wel", taken_at: ago(2), returned_at: null, returned_by_name: null, ...extra });

test("chave e linha da tabela", () => {
  assert.equal(toolKey("H-02", "G-01", "1-03"), "H-02|G-01|1-03");
  const c = fromRow(row());
  assert.equal(c.key, "H-02|G-01|1-01");
  assert.equal(c.takenByName, "Wel");
  assert.equal(c.areaId, "A-1");
  assert.equal(c.legacy, false);
});

test("marcação antiga vira retirada com a área do gaveteiro", () => {
  const [c] = legacyCheckouts(layout, "H-02");
  assert.equal(c.key, "H-02|G-01|1-02");
  assert.equal(c.legacy, true);
  assert.equal(c.takenByName, "Ana");
  assert.equal(c.areaId, "A-1");
  assert.equal(c.areaName, "Asa KC-390");
});

test("abertas: nuvem vence a marcação antiga da mesma ferramenta; devolvidas e outros prédios ficam fora", () => {
  const rows = [row(), row({ id: "r2", tool_id: "1-02", taken_by_name: "Bia" }), row({ id: "r3", tool_id: "1-01", cabinet_id: "G-02", returned_at: ago(1) }), row({ id: "r4", building_id: "H-01" })];
  const open = openCheckouts(layout, "H-02", rows);
  assert.deepEqual([...open.keys()].sort(), ["H-02|G-01|1-01", "H-02|G-01|1-02"]);
  assert.equal(open.get("H-02|G-01|1-02").takenByName, "Bia");
  assert.equal(open.get("H-02|G-01|1-02").legacy, false);
});

test("atrasada passa de 12 horas", () => {
  assert.equal(OVERDUE_HOURS, 12);
  assert.equal(outInfo(fromRow(row({ taken_at: ago(13) })), NOW).overdue, true);
  const ok = outInfo(fromRow(row({ taken_at: ago(11) })), NOW);
  assert.equal(ok.overdue, false);
  assert.equal(ok.hours, 11);
  assert.equal(ok.who, "Wel");
});

test("pode retirar: já fora e calibração vencida impedem", () => {
  const open = openCheckouts(layout, "H-02", [row()]);
  assert.equal(takeProblem(tool("1-01"), open, "H-02|G-01|1-01", NOW), "Já retirada por Wel.");
  const vencida = tool("1-05", { calibratedAt: ago(400 * 24), calibrationDays: 180 });
  assert.equal(takeProblem(vencida, open, "H-02|G-01|1-05", NOW), "Calibração vencida — não retire.");
  assert.equal(takeProblem(tool("1-05"), open, "H-02|G-01|1-05", NOW), null);
});

test("quem pode devolver", () => {
  const mine = fromRow(row());
  assert.equal(canGiveBack(mine, { role: "not-editor", uid: "u1" }), true);
  assert.equal(canGiveBack(mine, { role: "not-editor", uid: "u2" }), false);
  assert.equal(canGiveBack(mine, { role: "editor", uid: "u2" }), true);
  assert.equal(canGiveBack(mine, { role: "admin", uid: "u2" }), true);
  const [old] = legacyCheckouts(layout, "H-02");
  assert.equal(canGiveBack(old, { role: "not-editor", uid: "u1" }), false);
  assert.equal(canGiveBack(old, { role: "local", uid: "local" }), true);
});

test("não remove ferramenta fora nem gaveteiro com ferramenta fora", () => {
  const open = openCheckouts(layout, "H-02", [row()]);
  const msg = "Devolva as ferramentas antes de remover.";
  assert.equal(removalProblem(layout, "H-02", open, { cabinetId: "G-01", toolId: "1-01" }), msg);
  assert.equal(removalProblem(layout, "H-02", open, { cabinetId: "G-01" }), msg);
  assert.equal(removalProblem(layout, "H-02", open, { cabinetId: "G-02" }), null);
  assert.equal(removalProblem(layout, "H-02", new Map(), { cabinetId: "G-01", toolId: "1-01" }), null);
});

test("conferência por área: áreas vazias, sem área, área removida e ferramenta removida", () => {
  const rows = [
    row({ taken_at: ago(13) }),
    row({ id: "r5", cabinet_id: "G-02", tool_id: "1-01", area_id: null, area_name: null }),
    row({ id: "r6", cabinet_id: "G-09", tool_id: "9-01", tool_label: "TQ-9 sumiu", area_id: "A-7", area_name: "Bordo antigo" }),
  ];
  const groups = fodByArea(layout, "H-02", openCheckouts(layout, "H-02", rows), NOW);
  assert.deepEqual(groups.map((g) => g.name), ["Asa KC-390", "Cauda ST", "Bordo antigo", "Sem área"]);
  const [asa, cauda, antiga, sem] = groups;
  assert.equal(asa.items.length, 2); // a da nuvem + a marcação antiga da Ana
  assert.equal(asa.overdue, 1);
  assert.equal(cauda.items.length, 0);
  assert.equal(antiga.removedArea, true);
  assert.equal(antiga.items[0].removed, true);
  assert.equal(antiga.items[0].checkout.toolLabel, "TQ-9 sumiu");
  assert.equal(sem.areaId, null);
  assert.equal(sem.items[0].tool.id, "1-01");
  assert.deepEqual(fodSummary(groups), { out: 4, overdue: 1 });
});

test("cena: ferramenta fora ganha a marca Falta sem mudar o layout salvo", () => {
  const open = openCheckouts(layout, "H-02", [row()]);
  const shown = withCheckouts(layout, "H-02", open);
  assert.equal(shown.cabinets[0].drawers[0].tools[0].out.who, "Wel");
  assert.equal(layout.cabinets[0].drawers[0].tools[0].out, null);
  assert.equal(withCheckouts(layout, "H-02", new Map()), layout);
});

test("tempo fora em texto curto", () => {
  assert.equal(durationText(0), "menos de 1 h");
  assert.equal(durationText(5), "5 h");
  assert.equal(durationText(47), "47 h");
  assert.equal(durationText(50), "2 dias");
});

test("modo: só sem nuvem ou sem a tabela volta ao 'Quem pegou?'; carregando ou sem rede espera", () => {
  assert.equal(checkoutMode(false, "loading"), "local");
  assert.equal(checkoutMode(true, "missing"), "local");
  assert.equal(checkoutMode(true, "ready"), "cloud");
  assert.equal(checkoutMode(true, "loading"), "wait");
  assert.equal(checkoutMode(true, "error"), "wait");
});

test("sem a lista de retiradas não remove nada do gaveteiro", () => {
  assert.equal(removalProblem(layout, "H-02", new Map(), { cabinetId: "G-02" }, { waiting: true }), WAIT_PROBLEM);
  assert.equal(removalProblem(layout, "H-02", new Map(), { cabinetId: "G-02" }, { waiting: false }), null);
});

test("cena e card: o gaveteiro ganha a marca de quem está com a ferramenta", () => {
  const open = openCheckouts(layout, "H-02", [row()]);
  assert.equal(cabinetWithCheckouts(layout.cabinets[0], "H-02", open).drawers[0].tools[0].out.who, "Wel");
  assert.equal(cabinetWithCheckouts(layout.cabinets[1], "H-02", open), layout.cabinets[1]);
});

test("cena e card: a retirada da nuvem vence a marcação antiga na mesma ferramenta", () => {
  const open = openCheckouts(layout, "H-02", [row({ tool_id: "1-02", taken_by_name: "Bia" })]);
  assert.equal(cabinetWithCheckouts(layout.cabinets[0], "H-02", open).drawers[0].tools[1].out.who, "Bia");
  assert.equal(withCheckouts(layout, "H-02", open).cabinets[0].drawers[0].tools[1].out.who, "Bia");
  // só a marcação antiga: fica como está
  assert.equal(cabinetWithCheckouts(layout.cabinets[0], "H-02", openCheckouts(layout, "H-02", [])), layout.cabinets[0]);
});

test("lista que chega depois de uma mudança não apaga a mudança; devolvida nunca volta a aberta", () => {
  const list = [row({ id: "a" }), row({ id: "b", returned_at: ago(1) })];
  const merged = mergeRows(list, [row({ id: "c" }), row({ id: "a", returned_at: ago(0) }), row({ id: "b" })]);
  assert.deepEqual(merged.map((r) => r.id).sort(), ["a", "b", "c"]);
  assert.ok(merged.find((r) => r.id === "a").returned_at);
  assert.ok(merged.find((r) => r.id === "b").returned_at);
});

test("conflito causado pela própria pessoa (resposta perdida na rede) conta como feito", () => {
  const key = "H-02|G-01|1-01";
  assert.equal(ownConflict([row({ taken_by: "u1" })], "u1", { key }), true);
  assert.equal(ownConflict([row({ taken_by: "u2" })], "u1", { key }), false);
  assert.equal(ownConflict([row({ id: "r1", returned_at: ago(0), returned_by: "u1" })], "u1", { id: "r1" }), true);
  assert.equal(ownConflict([row({ id: "r1", returned_at: ago(0), returned_by: "u2" })], "u1", { id: "r1" }), false);
  assert.equal(ownConflict([], "u1", { key }), false);
});

test("histórico por ferramenta: a mais nova primeiro", () => {
  const h = historyByTool([row({ id: "x", taken_at: ago(30) }), row({ id: "y", taken_at: ago(2) }), row({ id: "z", tool_id: "1-09" })]);
  assert.deepEqual(h.get("H-02|G-01|1-01").map((c) => c.id), ["y", "x"]);
  assert.equal(h.get("H-02|G-01|1-09").length, 1);
});
