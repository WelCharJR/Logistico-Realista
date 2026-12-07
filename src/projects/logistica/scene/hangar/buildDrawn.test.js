import test from "node:test";
import assert from "node:assert/strict";
import { buildPathMesh } from "./buildDrawn.js";

test("estrada: as duas linhas brancas ficam uma de cada lado", () => {
  const g = buildPathMesh([{ x: -5, z: 0 }, { x: 5, z: 0 }], 4, "#333333", true);
  const zs = [];
  g.traverse((o) => o.isLine && zs.push(o.geometry.attributes.position.getZ(0)));
  assert.ok(zs.some((z) => z > 0.5) && zs.some((z) => z < -0.5), `bordas todas no mesmo lado: ${zs}`);
});
