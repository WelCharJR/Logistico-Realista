import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { shadowKey } from "./shadowGate.js";

const setup = () => {
  const scene = new THREE.Scene();
  const shell = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  shell.castShadow = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshStandardMaterial());
  scene.add(shell, ground);
  const sun = new THREE.DirectionalLight();
  sun.position.set(10, 20, 5);
  scene.updateMatrixWorld();
  return { scene, shell, ground, sun };
};

test("shadowKey: igual com tudo parado; muda quando quem faz sombra mexe, some ou fica transparente", () => {
  const { scene, shell, ground, sun } = setup();
  const k0 = shadowKey(scene, sun);
  assert.equal(shadowKey(scene, sun), k0);
  ground.position.x = 9; // não faz sombra: não conta
  scene.updateMatrixWorld();
  assert.equal(shadowKey(scene, sun), k0);
  shell.position.y = 6; // o telhado subindo
  scene.updateMatrixWorld();
  const k1 = shadowKey(scene, sun);
  assert.notEqual(k1, k0);
  shell.material.opacity = 0.5;
  const k2 = shadowKey(scene, sun);
  assert.notEqual(k2, k1);
  shell.visible = false;
  assert.notEqual(shadowKey(scene, sun), k2);
  shell.visible = true;
  sun.position.x = 11; // enquadrou outra parte do pátio
  assert.notEqual(shadowKey(scene, sun), k2);
});

test("shadowKey: casca refeita no mesmo lugar (outra altura, outras docas) muda a chave", () => {
  const { scene, shell, sun } = setup();
  const k0 = shadowKey(scene, sun);
  scene.remove(shell);
  const rebuilt = new THREE.Mesh(new THREE.BoxGeometry(1, 3, 1), shell.material);
  rebuilt.castShadow = true;
  scene.add(rebuilt);
  scene.updateMatrixWorld();
  assert.notEqual(shadowKey(scene, sun), k0);
});
