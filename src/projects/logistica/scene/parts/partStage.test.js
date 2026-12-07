import test from "node:test";
import assert from "node:assert/strict";
import { partSpec } from "../../domain/parts/partSpec.js";
import { buildPart } from "./partGeometry.js";
import { createPartStage } from "./partStage.js";

function fakeCanvas() {
  const listeners = new Map();
  return {
    clientWidth: 600,
    clientHeight: 400,
    style: {},
    listeners,
    addEventListener: (t, f) => listeners.set(t, f),
    removeEventListener: (t) => listeners.delete(t),
    setPointerCapture() {},
    releasePointerCapture() {},
  };
}
const fakeRenderer = () => ({ renders: 0, disposed: false, setPixelRatio() {}, setSize() {}, setClearColor() {}, render() { this.renders++; }, dispose() { this.disposed = true; } });

const make = () => {
  const canvas = fakeCanvas();
  let renderer;
  const stage = createPartStage(canvas, { makeRenderer: () => (renderer = fakeRenderer()), raf: (f) => f() });
  return { stage, canvas, renderer: () => renderer };
};

test("fechar a janela descarta geometrias, materiais, renderizador e eventos", () => {
  const { stage, canvas, renderer } = make();
  stage.resize(600, 400);
  stage.show(buildPart(partSpec("AN4-10A")));
  const resources = new Set();
  stage.scene.traverse((o) => o.isMesh && resources.add(o.geometry).add(o.material));
  const disposed = new Set();
  for (const r of resources) r.addEventListener("dispose", () => disposed.add(r));
  assert.ok(resources.size >= 4);
  stage.dispose();
  assert.equal(disposed.size, resources.size);
  assert.equal(renderer().disposed, true);
  assert.equal(canvas.listeners.size, 0);
});

test("trocar de peça descarta a anterior", () => {
  const { stage } = make();
  const a = buildPart(partSpec("AN960-10"));
  let n = 0;
  a.traverse((o) => o.isMesh && o.geometry.addEventListener("dispose", () => n++));
  stage.show(a);
  stage.show(buildPart(partSpec("AN960-416")));
  assert.equal(n, 1);
  stage.dispose();
});

test("tamanho real: câmera ortográfica com 1 mm = pxPerMm px", () => {
  const { stage } = make();
  stage.resize(600, 400);
  stage.show(buildPart(partSpec("AN960-10")));
  stage.setMode({ real: 6, view: "front" });
  const c = stage.camera;
  assert.ok(c.isOrthographicCamera);
  assert.ok(Math.abs(c.right - c.left - 600 / 6 / 1000) < 1e-12);
  assert.ok(Math.abs(c.top - c.bottom - 400 / 6 / 1000) < 1e-12);
  stage.setMode("orbit");
  assert.ok(stage.camera.isPerspectiveCamera);
  stage.dispose();
});

test("desenha de novo quando algo muda", () => {
  const { stage, renderer } = make();
  const before = renderer().renders;
  stage.show(buildPart(partSpec("DR-1/4")));
  assert.ok(renderer().renders > before);
  stage.dispose();
});

test("fechar perde o contexto WebGL e descarta texturas", async () => {
  const THREE = await import("three");
  const canvas = fakeCanvas();
  let lost = false;
  const stage = createPartStage(canvas, { makeRenderer: () => ({ ...fakeRenderer(), forceContextLoss() { lost = true; } }), raf: (f) => f() });
  const map = new THREE.Texture();
  let texGone = false;
  map.addEventListener("dispose", () => (texGone = true));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), new THREE.MeshStandardMaterial({ map })));
  stage.show(g);
  stage.dispose();
  assert.equal(lost, true);
  assert.equal(texGone, true);
});

test("clear() tira a peça e a régua da cena (estado sem peça não mostra a anterior)", () => {
  const { stage } = make();
  stage.show(buildPart(partSpec("AN960-10")));
  stage.clear();
  let meshes = 0;
  stage.scene.traverse((o) => o.isMesh && meshes++);
  assert.equal(meshes, 0);
  stage.dispose();
});

test("tamanho real em pé: o eixo x da peça aponta para cima na tela", () => {
  const { stage } = make();
  stage.resize(390, 700);
  stage.show(buildPart(partSpec("AN4-10A")));
  stage.setMode({ real: 6, view: "front", upright: true });
  const up = stage.camera.up;
  assert.equal(Math.abs(up.x), 1);
  assert.ok(Math.abs(stage.camera.right - stage.camera.left - 390 / 6 / 1000) < 1e-12);
  stage.dispose();
});
