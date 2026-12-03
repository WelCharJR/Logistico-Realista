import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createSiteRender } from "./siteRender.js";
import { QUALITY_KEY } from "./quality.js";

const mem = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
function setup({ stored, dragging = false } = {}) {
  const sun = new THREE.DirectionalLight();
  const renderer = { ratio: 1, setPixelRatio(r) { this.ratio = r; }, getSize: (v) => v.set(800, 600) };
  const stage = { renderer, lights: { sun }, resize: () => {} };
  const calls = { level: [], paused: [], render: 0, size: 0, trees: [] };
  const post = {
    setLevel: (l) => calls.level.push(l),
    setAoPaused: (v) => calls.paused.push(v),
    render: () => calls.render++,
    setSize: () => calls.size++,
    setPixelRatio: () => {},
    dispose: () => (calls.disposed = true),
  };
  const layer = { isDragging: () => dragging, setTreeShadows: (v) => calls.trees.push(v) };
  const storage = mem(stored ? { [QUALITY_KEY]: stored } : {});
  const r = createSiteRender(stage, layer, { post, storage, meter: { windowMs: 100, skip: 0 } });
  return { r, stage, calls, storage, renderer, sun, setDrag: (v) => (dragging = v) };
}

test("render: abre no nível salvo e aplica pixelRatio, sombra e árvores", () => {
  const { stage, calls, renderer, sun } = setup({ stored: JSON.stringify({ level: "ultra", manual: true }) });
  assert.deepEqual(stage.quality, { level: "ultra", manual: true });
  assert.equal(renderer.ratio, 2);
  assert.equal(sun.shadow.mapSize.x, 8192);
  assert.deepEqual(calls.trees.at(-1), true);
  assert.equal(calls.level.at(-1), "ultra");
});

test("render: automático sobe para ultra quando o quadro é rápido e grava", () => {
  const { r, stage, storage } = setup();
  const seen = [];
  stage.onQuality((q) => seen.push(q.level));
  for (let i = 0; i < 20; i++) r.frame(8);
  assert.equal(stage.quality.level, "ultra");
  assert.deepEqual(JSON.parse(storage.getItem(QUALITY_KEY)), { level: "ultra", manual: false });
  assert.deepEqual(seen, ["ultra"]);
});

test("render: escolha manual não é trocada pelo automático", () => {
  const { r, stage } = setup({ stored: JSON.stringify({ level: "padrao", manual: true }) });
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
