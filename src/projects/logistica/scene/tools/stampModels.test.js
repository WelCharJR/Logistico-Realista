import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { loadStampModels, resetStampModels, stampModel } from "./stampModels.js";
import { buildStampCase, dressStampCase } from "./stampCase.js";

test("estampos do Blender: o que carrega entra na caixa (o quebrado enferrujado); o que falhou fica em código", async () => {
  resetStampModels();
  const urls = [];
  const load = (url) => {
    urls.push(url);
    if (!url.endsWith("/estampos/u4.glb")) return Promise.reject(new Error("404"));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.089), new THREE.MeshStandardMaterial());
    mesh.name = "blender-u4";
    return Promise.resolve(new THREE.Group().add(mesh));
  };
  await loadStampModels({ load, base: "/m/" });
  assert.ok(urls.includes("/m/estampos/plano.glb"));
  assert.ok(urls.includes("/m/sets-squeezer/sq4.glb"), "os sets do squeezer vêm da pasta deles");
  assert.equal(stampModel("u2"), null);
  const copy = stampModel("u4");
  assert.ok(copy.getObjectByName("blender-u4").geometry.userData.shared, "geometria compartilhada entre as cópias");

  const model = buildStampCase();
  dressStampCase(model, { stamps: [{ id: "1", k: "u4", s: null }, { id: "2", k: "u4", s: "quebrado" }, { id: "3", k: "u2", s: null }] });
  assert.ok(model.getObjectByName("slot-1").getObjectByName("blender-u4"));
  const rusty = model.getObjectByName("slot-2").getObjectByName("blender-u4");
  assert.notEqual(rusty.material, copy.getObjectByName("blender-u4").material, "quebrado troca o material");
  assert.equal(model.getObjectByName("slot-3").getObjectByName("blender-u4"), undefined);
  resetStampModels();
});
