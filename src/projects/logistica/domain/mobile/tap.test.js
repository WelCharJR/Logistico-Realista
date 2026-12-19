import test from "node:test";
import assert from "node:assert/strict";
import { routeTap } from "./tap.js";

const ctx = { selected: "A-1", contentId: "A-1", openCabinetId: null };
test("com a folha aberta, tocar noutro objeto fecha a folha e seleciona o novo", () => {
  assert.deepEqual(routeTap({ id: "A-2", kind: "area" }, ctx), { type: "select", id: "A-2", closeContent: true });
});
test("tocar no mesmo objeto da folha não fecha a folha", () => {
  assert.deepEqual(routeTap({ id: "A-1", kind: "area" }, ctx), { type: "select", id: "A-1", closeContent: false });
});
test("chão: tira a seleção e fecha a folha", () => {
  assert.deepEqual(routeTap({ floor: { x: 0, z: 0 } }, ctx), { type: "deselect", closeContent: true });
  assert.deepEqual(routeTap(null, ctx), { type: "deselect", closeContent: true });
});
test("caixa do kanban selecionado abre a caixa; gaveta do gaveteiro aberto abre a gaveta", () => {
  assert.deepEqual(routeTap({ id: "K-1", kind: "kanban", slotId: "A-1" }, { selected: "K-1", contentId: null }), { type: "openBox", id: "K-1", slotId: "A-1", closeContent: false });
  assert.deepEqual(routeTap({ id: "G-1", kind: "cabinet", drawerId: "3", toolId: "T-1" }, { selected: "G-1", contentId: "G-1", openCabinetId: "G-1" }), { type: "openDrawer", id: "G-1", drawerId: "3", toolId: "T-1" });
});

test("caixa de um kanban não selecionado: seleciona o kanban e já mostra a caixa (como no PC)", () => {
  assert.deepEqual(routeTap({ id: "K-2", kind: "kanban", slotId: "B-3" }, { selected: "A-1", contentId: "A-1" }), { type: "openBox", id: "K-2", slotId: "B-3", closeContent: true });
});

test("pescador: com ele selecionado, tocar numa caixa abre; sem, só seleciona", () => {
  const hit = { id: "PE-01", kind: "pescador", drawerId: "3", toolId: "A2" };
  assert.deepEqual(routeTap(hit, { selected: "PE-01", openPescadorId: "PE-01" }), { type: "openDrawer", id: "PE-01", drawerId: "3", toolId: "A2" });
  assert.equal(routeTap(hit, { selected: null, openPescadorId: null }).type, "select");
  assert.equal(routeTap(hit, { selected: "G-01", openCabinetId: "PE-01" }).type, "select"); // o gaveteiro aberto não abre caixa de pescador
});

test("caixa de ferramentas aberta: a gaveta de qualquer gaveteiro abre no primeiro toque", () => {
  const hit = { kind: "cabinet", id: "G-02", drawerId: "1", toolId: "1-01" };
  assert.equal(routeTap(hit, { openCabinetId: "G-01" }).type, "select");
  assert.deepEqual(routeTap(hit, { openCabinetId: "G-01", boxOpen: true }), { type: "openDrawer", id: "G-02", drawerId: "1", toolId: "1-01" });
  assert.equal(routeTap({ kind: "cabinet", id: "G-02" }, { boxOpen: true }).type, "select");
});
