import test from "node:test";
import assert from "node:assert/strict";
import { focusView } from "./focus.js";

const layout = {
  kanbans: [{ id: "K-1", x: 4, z: -2, rotation: 90 }],
  cabinets: [{ id: "G-01", x: -3, z: 6, rotation: 180 }],
  areas: [{ id: "A-1", points: [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 10 }, { x: 0, z: 10 }] }],
  paths: [{ id: "P-1", points: [{ x: 0, z: 0 }, { x: 5, z: 0 }] }],
};

test("Ir até / duplo toque: a mesma vista aproximada do duplo clique do PC", () => {
  assert.deepEqual(focusView(layout, "K-1"), { x: 4, z: -2, radius: 11, angle: Math.PI / 2 });
  assert.deepEqual(focusView(layout, "G-01"), { x: -3, z: 6, radius: 5, angle: Math.PI });
});

test("área: enquadra a estação inteira; caminho e desconhecido: nada", () => {
  const a = focusView(layout, "A-1");
  assert.deepEqual([a.x, a.z, a.radius, a.angle], [10, 5, 26, 0.63]);
  assert.equal(focusView(layout, "P-1"), null);
  assert.equal(focusView(layout, "X"), null);
});

test("pescador: bem de perto, de frente para ele", () => {
  const layout = { kanbans: [], cabinets: [], pescadores: [{ ...{ id: "PE-01", name: "Pescador A", x: 10, z: 10, rotation: 0, boxes: Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1), perSide: 5, cells: [] })) }, rotation: 90 }], areas: [], paths: [] };
  const v = focusView(layout, "PE-01");
  assert.deepEqual([v.x, v.z, v.radius], [10, 10, 5]);
  assert.ok(Math.abs(v.angle - Math.PI / 2) < 1e-9);
});

test("sala: vista de frente para a fachada, longe o bastante para caber inteira", () => {
  const layout = { hall: { width: 60, depth: 44, height: 8.5 }, kanbans: [], areas: [], rooms: [
    { id: "SL-01", type: "copa", name: "Copa", wall: "back", x: 5, length: 6, depth: 4, floor: 0 },
    { id: "SL-02", type: "auditorio", name: "Auditório", wall: "front", x: -5, length: 14, depth: 6, floor: 1 },
  ] };
  assert.deepEqual(focusView(layout, "SL-01"), { x: 5, z: -20, radius: 14, angle: 0 });
  const v = focusView(layout, "SL-02");
  assert.deepEqual([v.x, v.z, v.radius], [-5, 19, 19.6]);
  assert.ok(Math.abs(v.angle - Math.PI) < 1e-9);
});

// Revisão do brocário: o "Ir até" e o duplo clique paravam a 5 m — longe demais para ler as brocas.
test("brocário: bem de perto, mirando as etiquetas; em cima do pescador, na altura do tampo", async () => {
  const { emptyBrocario, BROCARIO_VIEW } = await import("../tools/brocario.js");
  const { pescadorHeight } = await import("../pescador/pescador.js");
  const pe = { id: "PE-01", x: 4, z: 6, rotation: 90, boxes: Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1) })) };
  const floor = { kanbans: [], areas: [], paths: [], pescadores: [pe], brocarios: [emptyBrocario("BRO-01", "B", 1, 2)] };
  const v = focusView(floor, "BRO-01");
  assert.ok(v.radius < 2.5);
  assert.deepEqual([v.x, v.z, v.y], [1, 2, BROCARIO_VIEW.y]);
  const up = { ...floor, brocarios: [{ ...floor.brocarios[0], on: "PE-01" }] };
  const w = focusView(up, "BRO-01");
  assert.deepEqual([w.x, w.z], [4, 6]);
  assert.ok(Math.abs(w.y - (pescadorHeight(10) + BROCARIO_VIEW.y)) < 1e-9);
  assert.ok(Math.abs(w.angle - Math.PI / 2) < 1e-9);
});

test("Ir até a estação: centro dela", async () => {
  const { rectPoints } = await import("../hangar/stationLayout.js");
  const layout = { kanbans: [], areas: [{ id: "A-1", type: "generic", points: rectPoints(0, 0, 40, 20), stations: [{ id: "E-01", type: "wing", aircraft: "tucano", x: 8, z: -3, rotation: 0 }] }] };
  const v = focusView(layout, "E-01");
  assert.equal(v.x, 8);
  assert.equal(v.z, -3);
  assert.ok(v.radius >= 16);
});
