import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createTerrainLayer } from "./terrainLayer.js";

const fakeStore = (have) => ({
  texture: (id) => Promise.resolve(have.includes(id) ? { map: new THREE.Texture(), normalMap: null, roughnessMap: null, aoMap: null } : null),
});

test("terreno: promove o material quando as texturas chegam", async () => {
  const layer = createTerrainLayer(new THREE.Group(), { assets: fakeStore(["asfalto", "concreto"]) });
  await layer.ready;
  assert.equal(typeof layer.mesh.material.onBeforeCompile, "function");
  assert.match(layer.mesh.material.customProgramCacheKey(), /ground:1100/);
});

test("terreno: sem recursos (ou sem store), o material fica como era", async () => {
  const none = createTerrainLayer(new THREE.Group(), { assets: fakeStore([]) });
  await none.ready;
  assert.equal(none.mesh.material.customProgramCacheKey(), new THREE.MeshStandardMaterial().customProgramCacheKey());
  const bare = createTerrainLayer(new THREE.Group());
  await bare.ready;
});
