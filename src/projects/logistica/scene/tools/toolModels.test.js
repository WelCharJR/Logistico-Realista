import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { countTriangles } from "../models/loadModel.js";
import { createToolModels } from "./toolModels.js";

test("ferramentas: falha do GLB usa o modelo de código e tenta uma vez por tipo", async () => {
  const calls = [];
  const models = createToolModels({ base: "/r/", loadGltf: (url) => { calls.push(url); return Promise.reject(new Error("404")); } });
  const a = await models.get("furadeira");
  const b = await models.get("furadeira");
  const c = await models.get("furadeira");
  assert.equal(calls.length, 1);
  assert.deepEqual(calls, ["/r/furadeira.glb"]);
  assert.notEqual(a, b);
  assert.notEqual(b, c);
  assert.ok(countTriangles(a) > 0);
  models.dispose();
});

test("ferramentas: GLB acima de 4000 triângulos usa o modelo de código", async () => {
  const heavy = new THREE.Group();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(10000 * 3 * 3), 3));
  heavy.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial()));
  const models = createToolModels({ loadGltf: async () => heavy });
  const result = await models.get("torquimetro");
  assert.ok(countTriangles(result) < 4000);
  assert.notEqual(result, heavy);
  models.dispose();
});

// Revisão final: as peças dos modelos-base são compartilhadas pelas cópias; limpar a cena (disposeTree,
// por exemplo ao remover um gaveteiro com a gaveta aberta) não pode liberá-las.
test("cópias marcam geometria e material como compartilhados", async () => {
  const { disposeTree } = await import("../core/theme.js");
  const models = createToolModels({ loadGltf: async () => { throw new Error("sem arquivo"); }, warn: () => {} });
  const copy = await models.get("furadeira");
  let disposed = 0;
  copy.traverse((o) => {
    if (!o.isMesh) return;
    assert.equal(o.geometry.userData.shared, true);
    assert.equal(o.material.userData.shared, true);
    o.geometry.addEventListener("dispose", () => disposed++);
  });
  disposeTree(copy);
  assert.equal(disposed, 0);
});
