import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { FOOTPRINT } from "../../../domain/hangar/stationLayout.js";
import { leadingEdgeStation } from "./leadingEdge.js";
import { M } from "./kit.js";
import { BUILDERS } from "./stations.js";

const ETAPAS = ["skeleton", "skin", "complete"];
const AERONAVES = ["kc390", "tucano"];

// Comprimento total (em X) das malhas de revestimento (alu = fixando, paint = pronta).
function revestimento(g) {
  let total = 0;
  g.traverse((o) => {
    if (o.isMesh && (o.material === M.alu || o.material === M.paint)) {
      o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox;
      total += b.max.x - b.min.x;
    }
  });
  return total;
}

test("BUILDERS.leading está registrado", () => {
  assert.equal(typeof BUILDERS.leading, "function");
});

for (const aircraft of AERONAVES) {
  const [fx, fz] = FOOTPRINT[aircraft].leading;
  for (const stage of ETAPAS) {
    test(`bordo de ataque ${aircraft}/${stage} cabe no footprint`, () => {
      const g = new THREE.Group();
      leadingEdgeStation(g, aircraft, stage);
      assert.ok(g.children.length > 0);
      const b = new THREE.Box3().setFromObject(g);
      assert.ok(b.min.x >= -fx / 2 && b.max.x <= fx / 2, `x ${b.min.x}..${b.max.x}`);
      assert.ok(b.min.z >= -fz / 2 && b.max.z <= fz / 2, `z ${b.min.z}..${b.max.z}`);
    });
  }
  test(`bordo de ataque ${aircraft}: revestimento cresce com a etapa`, () => {
    const r = Object.fromEntries(
      ETAPAS.map((s) => {
        const g = new THREE.Group();
        leadingEdgeStation(g, aircraft, s);
        return [s, revestimento(g)];
      }),
    );
    assert.equal(r.skeleton, 0);
    assert.ok(r.skin > 0 && r.complete > r.skin);
  });
}
