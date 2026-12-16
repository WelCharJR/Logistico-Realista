import test from "node:test";
import assert from "node:assert/strict";
import { furnitureMeshes } from "./furnitureMeshes.js";

test("furnitureMeshes: gaveteiros, brocários, pescadores e salas (o toque do celular também acha a sala)", () => {
  const m = (id) => ({ userData: { id } });
  const stage = {
    cabinetMeshes: new Map([["G-01", m("G-01")]]),
    brocarioMeshes: new Map([["B-01", m("B-01")]]),
    pescadorMeshes: new Map([["P-01", m("P-01")]]),
    roomMeshes: new Map([["SL-01", m("SL-01")]]),
  };
  assert.deepEqual(furnitureMeshes(stage).map((o) => o.userData.id), ["G-01", "B-01", "P-01", "SL-01"]);
  assert.deepEqual(furnitureMeshes({ cabinetMeshes: new Map(), pescadorMeshes: new Map() }), []);
});
