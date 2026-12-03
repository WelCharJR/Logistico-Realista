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
