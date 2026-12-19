import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { flightPose, screenPose } from "./boxFlight.js";

const pose = (x, y, z, angle = 0, scale = 1) => ({ position: new THREE.Vector3(x, y, z), quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle), scale });
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test("começa em from, termina em to e passa acima da reta no meio", () => {
  const a = pose(0, 0, 0, 0, 1), b = pose(1, 0, -1, 1, 3);
  const p0 = flightPose(a, b, 0, 0.4), p1 = flightPose(a, b, 1, 0.4), mid = flightPose(a, b, 0.5, 0.4);
  assert.ok(p0.position.distanceTo(a.position) < 1e-9 && p1.position.distanceTo(b.position) < 1e-9);
  near(p1.quaternion.angleTo(b.quaternion), 0, 1e-3);
  near(p0.scale, 1);
  near(p1.scale, 3);
  assert.ok(mid.position.y > 0.3, "arco");
  assert.ok(mid.scale > 1 && mid.scale < 3);
});

test("não mexe nas poses dadas", () => {
  const a = pose(0, 0, 0), b = pose(1, 1, 1);
  flightPose(a, b, 0.5, 0.2).position.set(9, 9, 9);
  assert.deepEqual([a.position.x, b.position.x], [0, 1]);
});

test("screenPose: na câmera da caixa, a ferramenta fica no mesmo ponto da tela e com o mesmo tamanho", () => {
  const main = new THREE.PerspectiveCamera(30, 1.6, 0.5, 400);
  main.position.set(3, 4, 5);
  main.lookAt(0, 0.8, 0);
  main.setViewOffset(1280, 800, 0, 150, 1280, 800); // folha ou barra por cima da cena
  main.updateProjectionMatrix();
  main.updateMatrixWorld();
  const box = new THREE.PerspectiveCamera(30, 1.6, 0.1, 50);
  box.setViewOffset(1280, 800, 190, 0, 1280, 800); // caixa deslocada para o lado
  box.updateMatrixWorld();
  const world = { position: new THREE.Vector3(0.4, 0.9, 0.2), quaternion: new THREE.Quaternion(), scale: 1 };
  const p = screenPose(world, main, box, 4);
  const a = world.position.clone().project(main), b = p.position.clone().project(box);
  near(a.x, b.x);
  near(a.y, b.y);
  near(p.position.z, -4);
  near(p.scale, 4 / -world.position.clone().applyMatrix4(main.matrixWorldInverse).z, 1e-3);
});

test("screenPose: atrás da câmera não vira número estranho (sai de baixo da tela)", () => {
  const main = new THREE.PerspectiveCamera(30, 1.6, 0.5, 400);
  main.updateMatrixWorld();
  const box = new THREE.PerspectiveCamera(30, 1.6, 0.1, 50);
  const p = screenPose({ position: new THREE.Vector3(0, 0, 3), quaternion: new THREE.Quaternion(), scale: 1 }, main, box, 4);
  assert.ok(Number.isFinite(p.position.x) && p.position.y < 0 && p.scale > 0);
});
