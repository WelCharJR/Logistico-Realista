import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createAssetStore, assetPaths, TEXTURE_IDS } from "./assetStore.js";

// Carregadores falsos: `have` é o conjunto de urls que "existem"; cada chamada fica registrada.
function fakeLoaders(have, { json = {} } = {}) {
  const calls = [];
  const load = (url) => {
    calls.push(url);
    return have.has(url) ? Promise.resolve({ url }) : Promise.reject(new Error(`404 ${url}`));
  };
  return {
    calls,
    loadTexture: load,
    loadHdr: load,
    loadGltf: (url) => load(url).then(() => new THREE.Group()),
    loadJson: () => Promise.resolve(json),
  };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test("recursos: caminhos seguem o contrato da pasta", () => {
  assert.deepEqual(assetPaths("grama", "/r/"), { cor: "/r/grama/cor.jpg", normal: "/r/grama/normal.jpg", aspereza: "/r/grama/aspereza.jpg", ao: "/r/grama/ao.jpg" });
  assert.deepEqual(assetPaths("ceu", "/r/"), { hdr: "/r/ceu/ceu.hdr" });
  assert.deepEqual(assetPaths("arvore-2", "/r/"), { gltf: "/r/arvore-2/arvore.gltf" });
  assert.equal(TEXTURE_IDS.length, 8);
});

test("recursos: a mesma textura é carregada uma vez só", async () => {
  const p = assetPaths("grama", "/r/");
  const f = fakeLoaders(new Set([p.cor, p.normal, p.aspereza]));
  const store = createAssetStore({ base: "/r/", ...f, warn: () => {} });
  const a = store.texture("grama");
  assert.equal(store.texture("grama"), a);
  const set = await a;
  assert.equal(f.calls.length, 3, "ao.jpg não é pedido (o AO vem do GTAO)");
  assert.equal(set.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(set.normalMap.wrapS, THREE.RepeatWrapping);
});

test("recursos: sem normal, usa o que existe", async () => {
  const p = assetPaths("grama", "/r/");
  const store = createAssetStore({ base: "/r/", ...fakeLoaders(new Set([p.cor])), warn: () => {} });
  const set = await store.texture("grama");
  assert.ok(set.map);
  assert.equal(set.normalMap, null);
  assert.equal(set.roughnessMap, null);
  assert.equal(set.aoMap, null);
});

test("recursos: sem cor, a textura é nula e entra em missing()", async () => {
  const store = createAssetStore({ base: "/r/", ...fakeLoaders(new Set()), warn: () => {} });
  assert.equal(await store.texture("grama"), null);
  assert.ok(store.missing().includes("grama"));
});

test("recursos: céu e árvores ausentes ou parciais", async () => {
  const empty = createAssetStore({ base: "/r/", ...fakeLoaders(new Set()), warn: () => {} });
  assert.equal(await empty.sky(), null);
  assert.deepEqual(await empty.trees(), []);
  const one = createAssetStore({
    base: "/r/",
    ...fakeLoaders(new Set(["/r/arvore-1/arvore.gltf", "/r/ceu/ceu.hdr"]), { json: { ceu: { sunAzimuthDeg: 40 } } }),
    warn: () => {},
  });
  assert.equal((await one.trees()).length, 1);
  const sky = await one.sky();
  assert.equal(sky.sunAzimuthDeg, 40);
  assert.ok(sky.texture);
});

test("recursos: várias faltas geram um único aviso", async () => {
  const warned = [];
  const store = createAssetStore({ base: "/r/", ...fakeLoaders(new Set()), warn: (m) => warned.push(m) });
  await Promise.all([store.texture("grama"), store.texture("asfalto"), store.sky(), store.trees()]);
  await tick();
  assert.equal(warned.length, 1);
  assert.match(warned[0], /grama/);
  assert.match(warned[0], /asfalto/);
  assert.match(warned[0], /ceu/);
});
