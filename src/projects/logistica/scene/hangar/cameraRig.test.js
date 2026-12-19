import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { arrivalTarget, createCameraRig } from "./cameraRig.js";

const overview = { x: 1, z: -7, radius: 52, angle: 0.63 };

test("chegada pelo teto: desce até a vista padrão mantendo o ângulo de quem chega (sem meia-volta)", () => {
  assert.deepEqual(arrivalTarget(overview, 60, { x: 1, z: -7, radius: 65, angle: -2.5 }), { x: 1, z: -7, radius: 60, angle: -2.5 });
});

test("chegada sem vista de partida: vista padrão inteira", () => {
  assert.deepEqual(arrivalTarget(overview, 60, {}), { x: 1, z: -7, radius: 60, angle: 0.63 });
});

function makeRig() {
  const stage = { host: { clientWidth: 1280, clientHeight: 800 }, camera: new THREE.PerspectiveCamera(30, 1.6, 0.5, 400), overviewView: { x: 0, z: 0, radius: 60, angle: 0.63 }, maxRadius: 200, reducedMotion: true, state: {} };
  const focusRef = { current: null };
  const zoomRef = { current: null };
  return { stage, rig: createCameraRig(stage, { viewRef: { current: null }, zoomRef, focusRef }), focusRef, zoomRef };
}

test("quem mexeu na câmera depois, ou está na vista do galpão, não é puxado de volta", () => {
  const { rig, focusRef, zoomRef } = makeRig();
  focusRef.current(4, 5, 12, 1, 0.5);
  rig.controls.flight = null;
  zoomRef.current(2);
  const before = rig.controls.radiusGoal;
  rig.refit({ angle: 1, pair: { x: 4.5, z: 5, w: 2 }, near: null });
  assert.equal(rig.controls.radiusGoal, before);
});

// onde um ponto do mundo cai na tela (px, da esquerda), pela câmera de verdade
function screenX(rig, stage, point) {
  Object.assign(rig.controls, { angle: rig.controls.angleGoal, radius: rig.controls.radiusGoal, target: rig.controls.targetGoal.clone() });
  rig.update();
  stage.camera.updateMatrixWorld();
  return ((point.clone().project(stage.camera).x + 1) / 2) * 1280;
}

const PAIR = { angle: 0, pair: { x: 4.6, z: 5, w: 2.2 }, near: null };
const BOX = { ...PAIR, near: { x: 5.3, z: 5.2, y: 0.7, w: 0.74 } };

test("carrinho da caixa: o quadro e ele cabem à esquerda do cartão; perto da caixa e de volta; fechou, a vista de antes", () => {
  const { rig, focusRef, stage } = makeRig();
  focusRef.current(4.45, 5, 2.9, 0, 0.8);
  const { x } = rig.controls.targetGoal;
  rig.refit(PAIR);
  const at = (px) => screenX(rig, stage, new THREE.Vector3(px, 0.8, 5));
  assert.ok(at(3.5) > 0 && at(5.7) < 1280 - 372, `${at(3.5)} a ${at(5.7)}`);
  rig.refit(BOX);
  assert.ok(rig.controls.radiusGoal < 2);
  assert.ok(Math.abs(screenX(rig, stage, new THREE.Vector3(5.3, 0.7, 5.2)) - 454) < 2, "caixa no meio da parte livre");
  rig.refit(PAIR);
  assert.ok(at(3.5) > 0 && at(5.7) < 1280 - 372);
  rig.refit(null);
  assert.deepEqual([rig.controls.radiusGoal, rig.controls.targetGoal.x], [2.9, x]);
});

test("caixa aberta de longe: a câmera vai até ela e, fechada, volta para onde estava", () => {
  for (const open of [PAIR, BOX]) {
    const { rig, stage } = makeRig();
    rig.refit(open);
    assert.ok(rig.controls.radiusGoal < 5);
    assert.equal(stage.state.closeUp, true, "zoom de perto liberado");
    rig.refit(null);
    assert.deepEqual([rig.controls.radiusGoal, rig.controls.targetGoal.x, stage.state.closeUp], [60, 0, false]);
  }
});

test("celular em pé: pegando, a câmera fica no quadro; aberta, chega perto da caixa inteira", () => {
  const { rig, focusRef, stage } = makeRig();
  Object.assign(stage.host, { clientWidth: 375, clientHeight: 812 });
  focusRef.current(4, 5, 2.9, 0, 0.8);
  const { x } = rig.controls.targetGoal;
  rig.refit(PAIR);
  assert.equal(rig.controls.targetGoal.x, x);
  rig.refit(BOX);
  assert.equal(rig.controls.targetGoal.x, 5.3);
  rig.refit(PAIR);
  assert.equal(rig.controls.targetGoal.x, x);
});

test("caixas achadas pela busca: todas à esquerda do cartão na tela larga; na estreita, mira na escolhida", () => {
  const { rig, focusRef, stage } = makeRig();
  const row = { from: -0.5, to: 4, y: 1.2 }; // as outras caixas com o material, em metros a partir da escolhida
  focusRef.current(0, 0, 5.5, 0, 1, { row });
  const left = screenX(rig, stage, new THREE.Vector3(-0.75, 1.2, 0)), right = screenX(rig, stage, new THREE.Vector3(4.25, 1.2, 0));
  assert.ok(left > 0 && right < 1280 - 372, `de ${left} a ${right}`);
  stage.host.clientWidth = 375;
  focusRef.current(0, 0, 5.5, 0, 1, { row });
  assert.deepEqual([rig.controls.targetGoal.x, rig.controls.targetGoal.y], [0, 1]);
});
