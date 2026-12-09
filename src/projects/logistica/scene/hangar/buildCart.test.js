import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildCart } from "./buildCart.js";
import { disposeTree, mat } from "../core/theme.js";

const worldX = (o) => o.getWorldPosition(new THREE.Vector3()).x;

test("carrinho tem rebocador, reboque e pessoa", () => {
  const { group, person } = buildCart();
  assert.equal(group.userData.cart, true);
  assert.equal(group.userData.decor, true);
  let found = false;
  group.traverse((o) => o === person && (found = true));
  assert.ok(found);
  group.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
  assert.ok(size.z > 3 && size.z < 4.5, `comprimento ${size.z}`);
  assert.ok(size.y < 2, `altura ${size.y}`);
  let meshes = 0;
  group.traverse((o) => o.isMesh && meshes++);
  assert.ok(meshes < 60);
});

test("na parada a pessoa está fora do carrinho", () => {
  const { group, person, setPhase } = buildCart();
  setPhase("fill", 0.5);
  group.updateMatrixWorld(true);
  assert.ok(worldX(person) > 0.6);
  setPhase("drive");
  group.updateMatrixWorld(true);
  assert.ok(Math.abs(worldX(person)) < 0.5);
  setPhase("down", 1);
  const down = person.position.clone();
  setPhase("fill", 0);
  assert.ok(down.distanceTo(person.position) < 1e-9);
  setPhase("up", 1);
  assert.ok(Math.abs(person.position.x) < 1e-9);
});

test("disposeTree não libera materiais compartilhados", () => {
  const { group } = buildCart();
  assert.doesNotThrow(() => disposeTree(group));
  assert.equal(mat("#3c4a45", { roughness: 0.7 }).userData.shared, true);
  group.traverse((o) => o.material && assert.equal(o.material.userData.shared, true));
});
