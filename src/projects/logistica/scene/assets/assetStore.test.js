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
  assert.deepEqual(assetPaths("arvore-2", "/r/"), { glb: "/r/arvore-2/arvore.glb", gltf: "/r/arvore-2/arvore.gltf" });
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

test("recursos: árvore pesada demais nem é baixada (o pátio tem ~1500 árvores instanciadas)", async () => {
  const { treeTriangles, MAX_TREE_TRIS } = await import("./assetStore.js");
  const heavy = { accessors: [{ count: 3 * (MAX_TREE_TRIS + 1) }], meshes: [{ primitives: [{ indices: 0, attributes: { POSITION: 0 } }] }] };
  const light = { accessors: [{ count: 300 }, { count: 90 }], meshes: [{ primitives: [{ attributes: { POSITION: 1 } }, { indices: 0, attributes: { POSITION: 1 } }] }] };
  assert.equal(treeTriangles(light), 130);
  const warned = [];
  const calls = [];
  const store = createAssetStore({
    base: "/r/",
    loadTexture: () => Promise.reject(new Error("x")),
    loadHdr: () => Promise.reject(new Error("x")),
    loadGltf: (url) => (calls.push(url), url.includes("arvore-3") || url.endsWith(".glb") ? Promise.reject(new Error("404")) : Promise.resolve(new THREE.Group())),
    loadJson: (url) => Promise.resolve(url.includes("arvore-1") ? heavy : url.includes("arvore-2") ? light : {}),
    warn: (m) => warned.push(m),
  });
  const trees = await store.trees();
  assert.equal(trees.length, 1);
  assert.ok(!calls.includes("/r/arvore-1/arvore.gltf"), "a pesada não é carregada");
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(warned.some((m) => /arvore-1/.test(m) && /tri/.test(m)), warned.join(" | "));
});

const meshOf = (tris) => new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(tris * 9), 3)));

test("recursos: árvore em .glb (pacotes low-poly baixados à mão) vem antes do .gltf", async () => {
  const calls = [];
  const store = createAssetStore({
    base: "/r/",
    loadTexture: () => Promise.reject(new Error("x")),
    loadHdr: () => Promise.reject(new Error("x")),
    loadGltf: (url) => {
      calls.push(url);
      if (url === "/r/arvore-1/arvore.glb") return Promise.resolve(new THREE.Group().add(meshOf(500)));
      if (url === "/r/arvore-2/arvore.gltf") return Promise.resolve(new THREE.Group().add(meshOf(800)));
      return Promise.reject(new Error("404"));
    },
    loadJson: () => Promise.resolve({}),
    warn: () => {},
  });
  const trees = await store.trees();
  assert.equal(trees.length, 2);
  assert.ok(!calls.includes("/r/arvore-1/arvore.gltf"), "com o .glb, o .gltf nem é pedido");
});

test("recursos: .glb pesado demais é descartado depois de carregar", async () => {
  const { MAX_TREE_TRIS } = await import("./assetStore.js");
  const warned = [];
  const store = createAssetStore({
    base: "/r/",
    loadTexture: () => Promise.reject(new Error("x")),
    loadHdr: () => Promise.reject(new Error("x")),
    loadGltf: (url) => (url === "/r/arvore-1/arvore.glb" ? Promise.resolve(new THREE.Group().add(meshOf(MAX_TREE_TRIS + 1))) : Promise.reject(new Error("404"))),
    loadJson: () => Promise.resolve({}),
    warn: (m) => warned.push(m),
  });
  assert.deepEqual(await store.trees(), []);
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(warned.some((m) => /arvore-1/.test(m)), warned.join(" | "));
});

test("recursos: sem a lista recursos-instalados.json (site publicado), não pede textura, céu nem árvore", async () => {
  const f = fakeLoaders(new Set());
  const store = createAssetStore({ base: "/r/", ...f, loadJson: (url) => (url.endsWith("recursos-instalados.json") ? Promise.resolve(null) : Promise.resolve({})), warn: () => {} });
  assert.equal(await store.texture("grama"), null);
  assert.equal(await store.sky(), null);
  assert.deepEqual(await store.trees(), []);
  assert.deepEqual(f.calls, [], "nenhum pedido que só daria erro");
  assert.ok(store.missing().includes("grama"));
});
