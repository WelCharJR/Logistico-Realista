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
  const layout = { kanbans: [], cabinets: [], pescadores: [{ ...{ id: "PE-01", name: "Pescador A", x: 10, z: 10, rotation: 0, boxes: Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1), sides: 2, perSide: 5, cells: [] })) }, rotation: 90 }], areas: [], paths: [] };
  const v = focusView(layout, "PE-01");
  assert.deepEqual([v.x, v.z, v.radius], [10, 10, 5]);
  assert.ok(Math.abs(v.angle - Math.PI / 2) < 1e-9);
});
