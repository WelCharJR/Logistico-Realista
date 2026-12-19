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

test("caixa de ferramentas cobriu parte da tela: a vista aproximada é refeita para caber, e volta ao fechar", () => {
  const { rig, focusRef } = makeRig();
  focusRef.current(4, 5, 3, 1, 0.5);
  rig.refit(440);
  const { radiusGoal, targetGoal, angleGoal } = rig.controls;
  assert.ok(radiusGoal > 3.5, "afastou: " + radiusGoal);
  assert.deepEqual([targetGoal.x, targetGoal.y, targetGoal.z, angleGoal], [4, 0.5, 5, 1]);
  rig.refit(0);
  assert.equal(rig.controls.radiusGoal, 3);
});

test("quem mexeu na câmera depois, ou está na vista do galpão, não é puxado de volta", () => {
  const { rig, focusRef, zoomRef } = makeRig();
  rig.refit(440);
  assert.equal(rig.controls.radiusGoal, 60);
  focusRef.current(4, 5, 12, 1, 0.5);
  rig.controls.flight = null;
  zoomRef.current(2);
  const before = rig.controls.radiusGoal;
  rig.refit(440);
  assert.equal(rig.controls.radiusGoal, before);
});

// onde um ponto do mundo cai na tela (px, da esquerda), pela câmera de verdade
function screenX(rig, stage, point) {
  Object.assign(rig.controls, { angle: rig.controls.angleGoal, radius: rig.controls.radiusGoal, target: rig.controls.targetGoal.clone() });
  rig.update();
  stage.camera.updateMatrixWorld();
  return ((point.clone().project(stage.camera).x + 1) / 2) * 1280;
}

test("caixa de ferramentas ao lado: o quadro aberto vai inteiro para o vão à esquerda dela, e volta ao fechar", () => {
  const { rig, focusRef, stage } = makeRig();
  const board = new THREE.Vector3(4, 0.5, 5);
  const a = 0.7, aside = 0.45;
  const at = { x: 4 + Math.cos(a) * aside, z: 5 - Math.sin(a) * aside };
  focusRef.current(at.x, at.z, 2.9, a, 0.5, { aside });
  const spot = { x: 290, w: 530 };
  rig.refit(0, spot);
  assert.ok(Math.abs(screenX(rig, stage, board) - 290) < 2, "no meio do vão: " + screenX(rig, stage, board));
  assert.ok(rig.controls.radiusGoal > 2.9, "afastou para caber no vão");
  focusRef.current(at.x, at.z, 2, a, 0.5, { aside }); // outra gaveta com a caixa já aberta
  assert.ok(Math.abs(screenX(rig, stage, board) - 290) < 2);
  rig.refit(0, null);
  assert.deepEqual([rig.controls.radiusGoal, rig.controls.targetGoal.x], [2, at.x]);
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
