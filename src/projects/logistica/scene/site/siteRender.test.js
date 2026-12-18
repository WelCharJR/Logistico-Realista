import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createSiteRender } from "./siteRender.js";
import { QUALITY_KEY, lastLevel, readQuality } from "./quality.js";

const mem = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
function setup({ stored, dragging = false, maxTex = 16384 } = {}) {
  const sun = new THREE.DirectionalLight();
  const renderer = { ratio: 1, shadowMap: { autoUpdate: true, needsUpdate: false }, capabilities: { maxTextureSize: maxTex }, setPixelRatio(r) { this.ratio = r; }, getSize: (v) => v.set(800, 600) };
  const scene = new THREE.Scene();
  const stage = { renderer, scene, lights: { sun }, resize: () => {} };
  const calls = { level: [], paused: [], render: 0, size: 0, trees: [], grass: [] };
  const post = {
    setLevel: (l) => calls.level.push(l),
    setAoPaused: (v) => calls.paused.push(v),
    render: () => calls.render++,
    setSize: () => calls.size++,
    setPixelRatio: () => {},
    dispose: () => (calls.disposed = true),
  };
  let resolveReady;
  const layer = { isDragging: () => dragging, setTreeShadows: (v) => calls.trees.push(v), setGrassBlades: (v) => calls.grass.push(v), ready: new Promise((r) => (resolveReady = r)) };
  const storage = mem(stored ? { [QUALITY_KEY]: stored } : {});
  const r = createSiteRender(stage, layer, { post, storage, meter: { windowMs: 100, skip: 0 } });
  return { r, stage, calls, storage, renderer, sun, setDrag: (v) => (dragging = v), ready: async () => { resolveReady(); await layer.ready; } };
}

test("render: abre no nível salvo e aplica pixelRatio, sombra e árvores", () => {
  const { stage, calls, renderer, sun } = setup({ stored: JSON.stringify({ level: "ultra", manual: true }) });
  assert.deepEqual(stage.quality, { level: "ultra", manual: true });
  assert.equal(renderer.ratio, 2);
  assert.equal(sun.shadow.mapSize.x, 4096); // ultra: 4096 (8192 derrubava o fps com as árvores)
  assert.deepEqual(calls.trees.at(-1), true);
  assert.deepEqual(calls.grass.at(-1), true, "ultra: folhas de grama ligadas");
  assert.equal(calls.level.at(-1), "ultra");
});

test("render: automático só mede depois dos recursos, sobe para ultra e grava como automático (o hangar segue)", async () => {
  const { r, stage, storage, ready } = setup();
  const seen = [];
  stage.onQuality((q) => seen.push(q.level));
  for (let i = 0; i < 20; i++) r.frame(8);
  assert.equal(stage.quality.level, "alto", "antes dos recursos, nada muda");
  await ready();
  for (let i = 0; i < 20; i++) r.frame(8);
  assert.equal(stage.quality.level, "ultra");
  assert.deepEqual(JSON.parse(storage.getItem(QUALITY_KEY)), { level: "ultra", manual: false }, "gravado como automático");
  assert.deepEqual(readQuality(storage), { level: "alto", manual: false }, "a próxima abertura recomeça do alto");
  assert.equal(lastLevel(storage), "ultra", "o pátio do hangar segue o nível medido");
  assert.deepEqual(seen, ["ultra"]);
});

test("render: depois de descer por lentidão, só volta a subir após a espera (20 s, e dobra a cada descida)", async () => {
  const { r, stage, ready } = setup();
  await ready();
  for (let i = 0; i < 10; i++) r.frame(30);
  assert.equal(stage.quality.level, "padrao");
  for (let i = 0; i < 1000; i++) r.frame(16); // 16 s
  assert.equal(stage.quality.level, "padrao", "ainda na espera");
  for (let i = 0; i < 400; i++) r.frame(16); // passa dos 20 s
  assert.notEqual(stage.quality.level, "padrao", "voltou a subir");
});

test("render: quadro parado (aba escondida, janela minimizada, travada) não conta como lentidão", async () => {
  const { r, stage, ready } = setup();
  await ready();
  for (let i = 0; i < 30; i++) r.frame(500);
  assert.equal(stage.quality.level, "alto");
  for (let i = 0; i < 20; i++) r.frame(8);
  assert.equal(stage.quality.level, "ultra");
});

test("render: pixelRatio respeita a tela; só o ultra faz supersampling", () => {
  globalThis.devicePixelRatio = 1;
  const a = setup({ stored: JSON.stringify({ level: "alto", manual: true }) });
  assert.equal(a.renderer.ratio, 1);
  globalThis.devicePixelRatio = 2;
  const b = setup({ stored: JSON.stringify({ level: "padrao", manual: true }) });
  assert.equal(b.renderer.ratio, 1.5, "o padrão fica abaixo de 2× mesmo em tela retina");
  globalThis.devicePixelRatio = 1;
  const c = setup({ stored: JSON.stringify({ level: "ultra", manual: true }) });
  assert.equal(c.renderer.ratio, 2);
  delete globalThis.devicePixelRatio;
});

test("render: mapa de sombra limitado ao que a placa aceita", () => {
  const { sun } = setup({ stored: JSON.stringify({ level: "ultra", manual: true }), maxTex: 4096 });
  assert.equal(sun.shadow.mapSize.x, 4096);
});

test("render: escolha manual não é trocada pelo automático", async () => {
  const { r, stage, ready } = setup({ stored: JSON.stringify({ level: "padrao", manual: true }) });
  await ready();
  for (let i = 0; i < 20; i++) r.frame(5);
  assert.equal(stage.quality.level, "padrao");
  stage.setQuality("auto");
  assert.equal(stage.quality.manual, false);
  for (let i = 0; i < 20; i++) r.frame(5);
  assert.equal(stage.quality.level, "ultra", "o automático recomeça do alto e sobe");
});

test("render: GTAO pausa enquanto arrasta e volta ao soltar", () => {
  const { r, calls, setDrag } = setup();
  setDrag(true);
  r.frame(16);
  assert.equal(calls.paused.at(-1), true);
  setDrag(false);
  r.frame(16);
  assert.equal(calls.paused.at(-1), false);
  assert.equal(calls.render, 2);
});

test("render: redimensionar ajusta o pós e mede de novo", () => {
  const { r, stage, calls } = setup();
  stage.resize();
  assert.equal(calls.size >= 1, true);
  r.dispose();
  assert.equal(calls.disposed, true);
});

test("render: sem árvores balançando, a sombra só é redesenhada quando algo muda", () => {
  const { r, stage, renderer } = setup({ stored: JSON.stringify({ level: "alto", manual: true }) });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  shell.castShadow = true;
  stage.scene.add(shell);
  stage.scene.updateMatrixWorld();
  r.frame(16);
  assert.equal(renderer.shadowMap.autoUpdate, false);
  assert.equal(renderer.shadowMap.needsUpdate, true, "o primeiro quadro desenha");
  renderer.shadowMap.needsUpdate = false; // o three zera depois de desenhar
  r.frame(16);
  assert.equal(renderer.shadowMap.needsUpdate, false, "parado: não redesenha");
  shell.position.y = 4;
  stage.scene.updateMatrixWorld();
  r.frame(16);
  assert.equal(renderer.shadowMap.needsUpdate, true, "mexeu: redesenha");
  stage.setQuality("ultra");
  r.frame(16);
  assert.equal(renderer.shadowMap.autoUpdate, true, "no ultra as árvores balançam: todo quadro");
});

test("render: folhas de grama ligam no alto, desligam no padrão e voltam ao trocar de nível", () => {
  const { stage, calls } = setup({ stored: JSON.stringify({ level: "alto", manual: true }) });
  assert.equal(calls.grass.at(-1), true);
  stage.setQuality("padrao");
  assert.equal(calls.grass.at(-1), false);
  stage.setQuality("ultra");
  assert.equal(calls.grass.at(-1), true);
});
