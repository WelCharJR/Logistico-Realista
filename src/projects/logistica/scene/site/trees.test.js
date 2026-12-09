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

test("árvores: modelo escuro demais é clareado por igual (folhas e tronco), sem mexer no material do cache", () => {
  const model = fakeModel();
  const [trunk, crown] = [model.children[0], model.children[1].children[0]];
  trunk.material.color.setRGB(0.016, 0.0066, 0.0007);
  crown.material.color.setRGB(0.01, 0.053, 0.0028);
  const parts = treeParts(model);
  const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const leaves = parts.find((p) => p.material.name === "copa").material.color;
  const bark = parts.find((p) => p.material.name === "tronco").material.color;
  assert.ok(Math.abs(lum(leaves) - 0.12) < 1e-3, String(lum(leaves)));
  assert.ok(Math.abs(bark.r / leaves.g - 0.016 / 0.053) < 1e-3, "mesma proporção entre as cores");
  assert.equal(crown.material.color.g, 0.053, "o original não muda");
  const bright = fakeModel();
  bright.children[1].children[0].material.color.setRGB(0.2, 0.5, 0.1);
  const same = treeParts(bright).find((p) => p.material.name === "copa").material;
  assert.equal(same, bright.children[1].children[0].material, "claro o bastante: usa o material como veio");
});

test("árvores: todas balançam com o vento (inclusive a sombra) e tick avança o relógio", async () => {
  const parent = new THREE.Group();
  const trees = createTrees(parent, { assets: store([fakeModel()]) });
  await trees.ready;
  trees.sync(factory());
  for (const m of trees.meshes()) {
    assert.match(m.material.customProgramCacheKey(), /tree-wind/);
    assert.ok(m.customDepthMaterial?.isMeshDepthMaterial);
  }
  const t0 = trees.wind.uniforms.uTreeTime.value;
  trees.tick(0.1);
  assert.ok(trees.wind.uniforms.uTreeTime.value > t0);
  trees.dispose();
});

test("árvores: com 'detailed', só as de perto usam o modelo; as de longe ficam simples (poucos triângulos)", async () => {
  const parent = new THREE.Group();
  const trees = createTrees(parent, { assets: store([fakeModel()]), detailed: (p) => p.x < 50 });
  await trees.ready;
  trees.sync(factory());
  const near = trees.meshes().filter((m) => m.userData.treeModel === 0);
  const far = trees.meshes().find((m) => m.name === "trees-far");
  assert.equal(near.length, 2);
  assert.ok(far && far.count > 0 && near[0].count > 0);
  const pos = new THREE.Vector3();
  for (let i = 0; i < far.count; i++) {
    far.getMatrixAt(i, new THREE.Matrix4()).decompose(pos, new THREE.Quaternion(), new THREE.Vector3());
    assert.ok(pos.x >= 50);
  }
  trees.dispose();
});

test("árvores: mudar o conteúdo de um prédio (mexer num kanban) não refaz as árvores; mover o prédio refaz", () => {
  const parent = new THREE.Group();
  const trees = createTrees(parent);
  const b = { id: "H-01", type: "hangar", x: 100, z: 40, width: 30, depth: 20, rotation: 0, content: { kanbans: [] } };
  const surfaces = [road];
  trees.sync({ buildings: [b], site: { surfaces } });
  const first = trees.meshes()[0];
  trees.sync({ buildings: [{ ...b, content: { kanbans: [{ id: "K-01" }] } }], site: { surfaces } });
  assert.equal(trees.meshes()[0], first);
  trees.sync({ buildings: [{ ...b, x: 120 }], site: { surfaces } });
  assert.notEqual(trees.meshes()[0], first);
  trees.dispose();
});
