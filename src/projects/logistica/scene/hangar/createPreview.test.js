import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createPreview } from "./createPreview.js";

test("prévia do caminho: ao redesenhar, descarta também as peças de dentro do grupo da faixa", () => {
  const group = new THREE.Group();
  const preview = createPreview(group, { current: "path" }, { current: "pedestrian" });
  preview.refresh([{ x: 0, z: 0 }, { x: 4, z: 0 }], { x: 4, z: 3 });
  const made = [];
  group.traverse((o) => {
    if (o.geometry) made.push(o.geometry);
    (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => made.push(m));
  });
  assert.ok(made.length > 6, "faixa, bordas, linha central e marcadores");
  const disposed = new Set();
  made.forEach((r) => r.addEventListener("dispose", () => disposed.add(r)));
  preview.refresh([{ x: 0, z: 0 }, { x: 4, z: 0 }], { x: 5, z: 3 });
  assert.equal(made.filter((r) => !disposed.has(r)).length, 0);
});
