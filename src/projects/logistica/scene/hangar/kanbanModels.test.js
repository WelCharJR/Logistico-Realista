import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildKanban, binMaterials } from "./buildKanban.js";
import { applyKanbanModels, loadKanbanModels, resetKanbanModels } from "./kanbanModels.js";

const binModel = () => {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.4, 0.6), new THREE.MeshStandardMaterial({ name: "plastico" }));
  mesh.name = "caixa";
  root.add(mesh);
  return root;
};
const frameModel = () => {
  const root = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ name: "coluna" });
  for (const x of [-2.6, 2.6]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.72, 0.12), steel);
    post.position.set(x, 1.86, 0);
    root.add(post);
  }
  root.add(new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.16, 1.55), new THREE.MeshStandardMaterial({ name: "base" })));
  return root;
};
const load = (url) => Promise.resolve(url.endsWith("caixa-bin.glb") ? binModel() : frameModel());

test("kanban do Blender: estante já montada troca a estrutura, e as caixas ganham a geometria nova sem perder a cor nem os dados", async () => {
  resetKanbanModels();
  const rack = buildKanban({ id: "K-1", x: 0, z: 0, slots: [{ id: "A-1", code: "NAS1149" }] });
  const bin = rack.userData.bins.children.find((b) => b.userData.slotId === "A-1");
  const crate = bin.userData.crate;
  const geometry = crate.geometry;
  const codeFrame = rack.children.filter((o) => o.userData.frame);
  assert.ok(codeFrame.length > 0);

  await loadKanbanModels({ load });
  applyKanbanModels(rack);

  assert.equal(crate.geometry, geometry); // o mesmo objeto (seleção e hover continuam apontando para ele)
  assert.equal(geometry.index, null);
  assert.equal(geometry.getAttribute("position").count, 36); // a caixa do modelo (cubo sem índice)
  assert.ok(Math.abs(geometry.boundingBox.max.z - 0.3) < 1e-6);
  assert.equal(crate.material, binMaterials.filled); // a cor continua sendo o material do código
  assert.equal(bin.userData.kanbanId, "K-1");

  const frame = rack.children.filter((o) => o.userData.frame);
  assert.equal(frame.length, 2); // uma malha por material do modelo
  assert.ok(codeFrame.every((m) => !rack.children.includes(m)));
  assert.equal(rack.userData.farDirty, true);

  applyKanbanModels(rack); // de novo não duplica
  assert.equal(rack.children.filter((o) => o.userData.frame).length, 2);

  const next = buildKanban({ id: "K-2", x: 5, z: 0 }); // estante nova já sai com o modelo
  assert.equal(next.children.filter((o) => o.userData.frame).length, 2);
  assert.equal(next.userData.frameModel, true);
  Object.assign(next.userData, { farDirty: false, fadeDirty: false }); // como depois do primeiro quadro
  applyKanbanModels(next); // já nasceu com o modelo: nada a trocar nem a fundir de novo
  assert.equal(next.userData.farDirty, false);
  assert.equal(next.userData.fadeDirty, false);
  resetKanbanModels();
});

test("caixa não projeta sombra (a prateleira já faz; ~1.400 desenhos a menos no mapa de sombra)", () => {
  const rack = buildKanban({ id: "K-1", x: 0, z: 0, slots: [] });
  const crates = rack.userData.bins.children.map((b) => b.userData.crate);
  assert.ok(crates.length > 0);
  assert.ok(crates.every((c) => c.castShadow === false && c.receiveShadow === true));
});

test("estante que nasceu com a estrutura do Blender antes de a caixa chegar: refaz a versão de longe quando a caixa chega", async () => {
  resetKanbanModels();
  let releaseBin;
  const binLate = new Promise((r) => (releaseBin = r));
  const slowLoad = (url) => (url.endsWith("caixa-bin.glb") ? binLate.then(binModel) : Promise.resolve(frameModel()));
  const loading = loadKanbanModels({ load: slowLoad });
  await new Promise((r) => setTimeout(r, 0)); // a estrutura chegou; a caixa ainda não
  const rack = buildKanban({ id: "K-1", x: 0, z: 0, slots: [] });
  assert.equal(rack.userData.frameModel, true);
  Object.assign(rack.userData, { farDirty: false, fadeDirty: false });
  releaseBin();
  await loading;
  applyKanbanModels(rack);
  assert.equal(rack.userData.farDirty, true, "a versão de longe juntou a caixa antiga");
  resetKanbanModels();
});
