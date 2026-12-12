import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildStampCase, dressStampCase, stepLid } from "./stampCase.js";

test("caixa de estampos: falta deixa só a sombra e posição vazia fica sem nada", () => {
  const model = buildStampCase();
  dressStampCase(model, { stamps: [{ id: "1", k: "u4", s: "falta" }, { id: "2", k: null }] });
  const one = model.getObjectByName("slot-1"), two = model.getObjectByName("slot-2");
  assert.equal(one.children.length, 1);
  assert.equal(one.children[0].geometry.type, "PlaneGeometry");
  assert.equal(two.children.length, 0);
  assert.equal(one.userData.slot, "1");
});

test("caixa de estampos: a tampa aberta levanta a frente", () => {
  const lid = dressStampCase(buildStampCase(), {});
  const front = () => lid.localToWorld(new THREE.Vector3(0, 0, 0.17));
  lid.parent.updateMatrixWorld(true);
  const closed = front().y;
  stepLid(lid, true, 1);
  lid.parent.updateMatrixWorld(true);
  assert.ok(front().y > closed + 0.1);
  stepLid(lid, false, 1);
  assert.ok(Math.abs(lid.rotation.x) < 1e-9);
});
