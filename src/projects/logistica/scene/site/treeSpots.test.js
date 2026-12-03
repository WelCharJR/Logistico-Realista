import test from "node:test";
import assert from "node:assert/strict";
import { treeSpots, TREES } from "./treeSpots.js";
import { surfaceAt } from "../../domain/factory/siteSurfaces.js";
import { gaviaoPeixotoFactory } from "../../domain/demo/gaviaoPeixoto.js";

const road = { id: "S-01", kind: "road", width: 8, closed: false, points: [[0, 0], [200, 0]] };

test("árvores: fileira dos dois lados da rua, fora da pista", () => {
  const f = { buildings: [], site: { surfaces: [road] } };
  const spots = treeSpots(f);
  assert.ok(spots.length >= 28);
  assert.ok(spots.some((p) => p.z > 0) && spots.some((p) => p.z < 0));
  for (const p of spots) assert.equal(surfaceAt(f, p), null);
});

test("árvores: nada perto de prédio", () => {
  const b = { id: "P-01", type: "predio", x: 100, z: 12, width: 40, depth: 10, rotation: 0 };
  const spots = treeSpots({ buildings: [b], site: { surfaces: [road] } });
  for (const p of spots) {
    const inside = Math.abs(p.x - 100) <= 20 + TREES.clear - 1 && Math.abs(p.z - 12) <= 5 + TREES.clear - 1;
    assert.equal(inside, false);
  }
});

test("árvores: a planta tem fileiras e respeita o teto", () => {
  const spots = treeSpots(gaviaoPeixotoFactory());
  assert.ok(spots.length > 200 && spots.length <= TREES.max);
});

test("árvores: fileira fechada como nas fotos (copas quase encostando)", () => {
  const f = { buildings: [], site: { surfaces: [road] } };
  const side = treeSpots(f, 5, { scatter: false }).filter((p) => p.z > 0).sort((a, b) => a.x - b.x);
  assert.ok(side.length >= 26, String(side.length)); // 200 m a cada ~7 m
  assert.ok(side.every((p) => p.scale >= 1.1 && p.scale <= 1.6));
});

test("árvores: também espalhadas pelo gramado entre os prédios, sem amontoar", () => {
  const b = { id: "P-01", type: "predio", x: 0, z: 0, width: 40, depth: 40, rotation: 0 };
  const far = { id: "P-02", type: "predio", x: 300, z: 300, width: 20, depth: 20, rotation: 0 };
  const f = { buildings: [b, far], site: { surfaces: [] } };
  const spots = treeSpots(f);
  assert.ok(spots.length >= 15, String(spots.length));
  for (let i = 0; i < spots.length; i++)
    for (let j = i + 1; j < spots.length; j++) assert.ok(Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z) >= TREES.scatterGap - 2.01);
  assert.deepEqual(treeSpots(f), spots, "mesma semente, mesmas árvores");
});

test("árvores: calçada não ganha fileira de árvores", () => {
  const walk = { id: "c", kind: "road", style: "calcada", width: 3, points: [[0, 0], [200, 0]], closed: false };
  assert.equal(treeSpots({ buildings: [], site: { surfaces: [walk] } }, 5, { scatter: false }).length, 0);
});
