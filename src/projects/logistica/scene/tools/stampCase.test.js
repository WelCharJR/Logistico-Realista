import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildStampCase, dressStampCase, markStampSlot, stepLid } from "./stampCase.js";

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

test("posição escolhida no cartão: a marca fica nela (da esquerda para a direita), segue ao refazer e sai com null", () => {
  const model = buildStampCase();
  const x = (n) => model.getObjectByName("slot-" + n).position.x;
  assert.ok(x(1) < x(4) && x(4) < x(7)); // a 1 é a da esquerda, como no cartão
  const root = new THREE.Group().add(model);
  markStampSlot(root, "3");
  assert.equal(model.getObjectByName("stamp-mark").parent.name, "slot-3");
  dressStampCase(model, { stamps: [{ id: "3", k: "u2" }] }); // refazer a posição tira a marca dela...
  assert.equal(model.getObjectByName("stamp-mark"), undefined);
  markStampSlot(root, "3"); // ...e o laço de quadro a põe de volta
  assert.equal(model.getObjectByName("stamp-mark").parent.name, "slot-3");
  markStampSlot(root, "4"); // posição vazia também recebe a marca
  assert.equal(model.getObjectByName("stamp-mark").parent.name, "slot-4");
  markStampSlot(root, null);
  assert.equal(model.getObjectByName("stamp-mark"), undefined);
});
