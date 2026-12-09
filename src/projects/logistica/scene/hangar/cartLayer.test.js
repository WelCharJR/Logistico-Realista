import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createCartLayer } from "./cartLayer.js";

const plan = { points: [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 0 }], length: 10 + 10 + Math.hypot(10, 10), order: ["K-1", "K-2"], stopsAt: [{ id: "K-1", at: 10, boxes: 1 }, { id: "K-2", at: 20, boxes: 2 }] };

test("mostra a rota com um número por parada e o carrinho andando", () => {
  const scene = new THREE.Scene();
  const layer = createCartLayer(scene);
  layer.sync({ key: "a", plan, departAt: 0, mode: "route" }, 0);
  const root = scene.getObjectByName("cart-layer");
  assert.equal(root.getObjectByName("cart-stops").children.length, 2);
  assert.ok(root.getObjectByName("cart-route"));
  const cart = root.getObjectsByProperty("name", "cart-vehicle")[0];
  layer.sync({ key: "a", plan, departAt: 0, mode: "live" }, 3000); // 3 s a 1,5 m/s
  assert.ok(Math.abs(cart.position.x - 4.5) < 1e-6);
});

test("no meio da parada a pessoa está fora do carrinho", () => {
  const scene = new THREE.Scene();
  const layer = createCartLayer(scene);
  const arrive = (10 / 1.5) * 1000;
  layer.sync({ key: "a", plan, departAt: 0, mode: "live" }, arrive + 20000);
  const cart = scene.getObjectsByProperty("name", "cart-vehicle")[0];
  scene.updateMatrixWorld(true);
  const person = cart.userData.person;
  const local = cart.worldToLocal(person.getWorldPosition(new THREE.Vector3()));
  assert.ok(Math.abs(local.x) > 0.6);
});

test("sem volta ou depois do fim, nada; hide/dispose liberam", () => {
  const scene = new THREE.Scene();
  const layer = createCartLayer(scene);
  layer.sync(null, 0);
  assert.equal(scene.getObjectByName("cart-layer").children.length, 0);
  layer.sync({ key: "a", plan, departAt: 0, mode: "live" }, 1e9);
  assert.equal(scene.getObjectsByProperty("name", "cart-vehicle")[0]?.visible ?? false, false);
  layer.dispose();
  assert.equal(scene.getObjectByName("cart-layer"), undefined);
});
