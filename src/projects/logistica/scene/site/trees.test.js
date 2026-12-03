import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { treeParts, createTrees } from "./trees.js";

function fakeModel(height = 3) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.4, height / 3, 0.4).translate(0, height / 6, 0), new THREE.MeshStandardMaterial({ name: "tronco" }));
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ name: "copa" }));
  crown.position.y = height - 1;
  const inner = new THREE.Group();
  inner.add(crown);
  g.add(trunk, inner);
  return g;
}
const road = { id: "S-01", kind: "road", width: 8, closed: false, points: [[0, 0], [200, 0]] };
const factory = () => ({ buildings: [], site: { surfaces: [road] } });
const store = (models) => ({ trees: () => Promise.resolve(models) });
const flush = () => new Promise((r) => setTimeout(r, 0));

test("árvores: partes por material, altura normalizada para 7,5 m com a base no chão", () => {
  const parts = treeParts(fakeModel(3));
  assert.equal(parts.length, 2);
  const box = new THREE.Box3();
  for (const p of parts) {
    p.geometry.computeBoundingBox();
    box.union(p.geometry.boundingBox);
  }
  assert.ok(Math.abs(box.max.y - 7.5) < 1e-6, String(box.max.y));
  assert.ok(Math.abs(box.min.y) < 1e-6, String(box.min.y));
});

test("árvores: com dois modelos, os pontos se dividem entre eles", async () => {
  const parent = new THREE.Group();
  const trees = createTrees(parent, { assets: store([fakeModel(), fakeModel(4)]) });
  await trees.ready;
  trees.sync(factory());
  const meshes = trees.meshes();
  assert.equal(meshes.length, 4, "2 modelos × 2 partes");
  const total = meshes.filter((m) => m.userData.treeModel === 0)[0].count + meshes.filter((m) => m.userData.treeModel === 1)[0].count;
  assert.ok(total >= 28);
  const a = meshes.find((m) => m.userData.treeModel === 0).count;
  const b = meshes.find((m) => m.userData.treeModel === 1).count;
  assert.ok(Math.abs(a - b) <= 1);
  trees.dispose();
  assert.equal(parent.children.length, 0);
});

test("árvores: modelo que chega depois do primeiro sync refaz com os mesmos pontos", async () => {
  const parent = new THREE.Group();
  const trees = createTrees(parent, { assets: store([fakeModel()]) });
  trees.sync(factory());
  assert.equal(trees.meshes().length, 1, "árvore simples enquanto o modelo não chega");
  const n = trees.meshes()[0].count;
  await trees.ready;
  await flush();
  assert.equal(trees.meshes().length, 2);
  assert.equal(trees.meshes()[0].count, n);
});

test("árvores: sem modelos fica a árvore simples; sombra só quando pedida", () => {
  const trees = createTrees(new THREE.Group());
  trees.sync(factory());
  assert.equal(trees.meshes().length, 1);
  assert.equal(trees.meshes()[0].name, "trees");
  assert.equal(trees.meshes()[0].castShadow, false);
  trees.setShadows(true);
  assert.equal(trees.meshes()[0].castShadow, true);
  trees.sync({ ...factory(), buildings: [] }); // refeita: mantém a escolha
  assert.equal(trees.meshes()[0].castShadow, true);
  trees.dispose();
});

test("árvores: modelo com cor por vértice não fica preto (a cor por vértice é descartada numa cópia do material)", () => {
  const model = fakeModel();
  const original = model.children[0].material;
  original.vertexColors = true;
  const parts = treeParts(model);
  const trunk = parts.find((p) => p.material.name === "tronco");
  assert.equal(trunk.material.vertexColors, false);
  assert.equal(original.vertexColors, true, "o material do cache não é alterado");
});
