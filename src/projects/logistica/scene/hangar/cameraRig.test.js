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
  return { rig: createCameraRig(stage, { viewRef: { current: null }, zoomRef, focusRef }), focusRef, zoomRef };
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
