import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildCorridor } from "./buildCorridor.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 });

test("laje do tamanho da passarela, na altura do andar, com as colunas dadas", () => {
  const c = { wall: "back", minX: -21.5, maxX: 12, depth: 6 };
  const cols = [-21.35, -10, 1.3, 11.85].map((x) => ({ ownerId: "SL-02", rect: { minX: x - 0.15, maxX: x + 0.15, minZ: -15.1, maxZ: -14.8 } }));
  const g = buildCorridor(c, cols, B);
  const slab = g.getObjectByName("corridor-slab");
  g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(slab);
  assert.ok(Math.abs(b.max.x - b.min.x - 33.5) < 0.05);
  assert.ok(Math.abs(b.max.z - b.min.z - 1.2) < 0.05);
  assert.ok(Math.abs(b.max.y - 3.5) < 0.05);
  assert.ok(Math.abs(b.min.z - (-22 + 6)) < 0.05);
  let n = 0;
  g.traverse((o) => o.name === "corridor-column" && n++);
  assert.equal(n, 4);
});
