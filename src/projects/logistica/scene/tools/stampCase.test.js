import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { STAMP_LIFT, buildStampCase, dressStampCase, markStampSlot, stepLid } from "./stampCase.js";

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

test("posição escolhida: o estampo dela sobe da espuma e volta a deitar ao trocar", () => {
  const model = buildStampCase();
  const root = new THREE.Group().add(model);
  const y = (n) => model.getObjectByName("slot-" + n).getObjectByName("stamp").position.y;
  for (let i = 0; i < 30; i++) markStampSlot(root, "2", 1 / 60);
  assert.ok(Math.abs(y(2) - STAMP_LIFT / 1000) < 1e-9);
  assert.equal(y(1), 0);
  for (let i = 0; i < 30; i++) markStampSlot(root, "5", 1 / 60);
  assert.equal(y(2), 0);
  assert.ok(y(5) > 0);
  markStampSlot(root, null, 0, true); // movimento reduzido: deita de uma vez
  assert.equal(y(5), 0);
});

test("caixa de sets do squeezer: menor, 8 posições, e a marca/subida usam as medidas dela", () => {
  const box = (o) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  const model = buildStampCase("caixa-squeezer");
  const size = box(model);
  assert.ok(Math.abs(size.x - 0.17) < 0.002 && Math.abs(size.z - 0.09) < 0.004, `${size.x} × ${size.z}`);
  assert.ok(model.getObjectByName("slot-8") && !model.getObjectByName("slot-9"));
  markStampSlot(model, "8", 0, true);
  const lift = model.getObjectByName("slot-8").getObjectByName("stamp");
  assert.ok(Math.abs(lift.position.y - 0.012) < 1e-9, "sobe 12 mm");
  assert.ok(model.getObjectByName("slot-8").getObjectByName("stamp-mark"));
});
