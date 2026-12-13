import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { loadPropModels, resetPropModels } from "./propModels.js";
import { buildForklift } from "./buildProps.js";
import { drawPersonDoor } from "./personDoor.js";

const fakeModel = (withBeacon) => {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));
  if (withBeacon) {
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial());
    beacon.name = "beacon";
    root.add(beacon);
  }
  return root;
};

test("adereços: sem modelo fica o desenho em código", async () => {
  resetPropModels();
  await loadPropModels({ load: () => Promise.reject(new Error("404")) });
  const lift = buildForklift();
  assert.ok(lift.getObjectByName("codigo"));
  assert.equal(lift.getObjectByName("modelo"), undefined);
  assert.ok(lift.userData.beacon.isMesh);
});

test("adereços: empilhadeira troca o código pelo modelo, mantém o palete e aponta a luz para o nó beacon", async () => {
  resetPropModels();
  await loadPropModels({ load: (url) => Promise.resolve(fakeModel(url.endsWith("empilhadeira.glb"))) });
  const lift = buildForklift({ load: true });
  assert.equal(lift.getObjectByName("codigo"), undefined);
  assert.ok(lift.getObjectByName("modelo"));
  assert.equal(lift.children.length, 2); // modelo + palete
  assert.equal(lift.userData.beacon.name, "beacon");
  assert.ok(lift.getObjectByName("modelo").getObjectById(lift.userData.beacon.id));
  resetPropModels();
});

test("adereços: a porta montada antes do modelo chegar é trocada na chegada, no mesmo lugar e virada", async () => {
  resetPropModels();
  let finish;
  const gate = new Promise((resolve) => (finish = resolve));
  const loading = loadPropModels({ load: () => gate.then(() => fakeModel(false)) });
  const wall = new THREE.Group();
  const door = drawPersonDoor(wall, 3, -0.45, -1, "door-outside");
  assert.ok(door.getObjectByName("codigo"));
  finish();
  await loading;
  await Promise.resolve();
  const model = door.getObjectByName("modelo");
  assert.ok(model);
  assert.equal(door.getObjectByName("codigo"), undefined);
  assert.deepEqual(model.position.toArray(), [3, 0, -0.45]);
  assert.ok(new THREE.Vector3(0, 0, 1).applyQuaternion(model.quaternion).z < -0.99); // olha para −z
  resetPropModels();
});

const kit = () => {
  const root = new THREE.Group();
  for (const name of ["tronco", "capacete", "braco", "coxa", "canela", "rebitadeira", "caixa"]) {
    const material = new THREE.MeshStandardMaterial({ color: "#ffffff" });
    material.name = name === "tronco" ? "colete" : name === "capacete" ? "capacete" : "outro";
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), material);
    mesh.name = name;
    mesh.position.set(1, 2, 3); // a peça entra na junta, não onde estava no arquivo
    root.add(mesh);
  }
  return root;
};

test("operador: o da estação troca as malhas pelas peças do Blender, com a cor do colete e os mesmos pivôs", async () => {
  resetPropModels();
  await loadPropModels({ load: (url) => (url.endsWith("operador.glb") ? Promise.resolve(kit()) : Promise.reject(new Error("404"))) });
  const { buildWorker, applyPose, workerPose } = await import("./buildWorkers.js");
  const worker = buildWorker(1);
  const w = worker.userData.worker;
  assert.equal(w.armR.children.filter((c) => c.name === "braco").length, 1);
  assert.ok(w.armR.getObjectByName("rebitadeira"));
  assert.ok(w.armR.children.includes(w.spark));
  assert.equal(worker.children.filter((c) => c.name === "coxa").length, 2);
  const vest = w.body.getObjectByName("tronco").material;
  assert.equal("#" + vest.color.getHexString(), "#2f55e4"); // segundo colete (azul)
  assert.deepEqual(w.body.getObjectByName("tronco").position.toArray(), [0, 0, 0]);
  applyPose(worker, workerPose("work", 1, 1));
  resetPropModels();
});

test("operador: o do carrinho troca a caixa carregada e a pose continua mostrando/escondendo ela", async () => {
  resetPropModels();
  await loadPropModels({ load: (url) => (url.endsWith("operador.glb") ? Promise.resolve(kit()) : Promise.reject(new Error("404"))) });
  const { buildCart } = await import("./buildCart.js");
  const cart = buildCart();
  const held = cart.person.userData.parts.held;
  assert.equal(held.name, "caixa");
  assert.equal(held.visible, false);
  cart.setPhase("fill", 0.5);
  assert.equal(cart.person.userData.parts.held.visible, true);
  resetPropModels();
});
