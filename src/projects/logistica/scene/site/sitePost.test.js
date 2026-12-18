import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createSitePost } from "./sitePost.js";
import { OVERLAY_LAYER } from "./overlayLayer.js";

const pass = () => ({ enabled: true, disposed: 0, rendered: 0, render() { this.rendered++; }, dispose() { this.disposed++; } });
function fakes() {
  const list = [];
  const composer = { passes: list, addPass: (p) => list.push(p), render: () => (composer.rendered = (composer.rendered ?? 0) + 1), setSize: () => {}, dispose: () => (composer.disposed = true) };
  const p = { render: pass(), gtao: pass(), overlay: pass(), output: pass(), smaa: pass() };
  return { composer, p, opts: { makeComposer: () => composer, makePasses: () => p } };
}

test("pós: nível padrão sem GTAO e sem SMAA; alto liga os dois; ordem dos passos", () => {
  const { composer, p, opts } = fakes();
  const camera = new THREE.PerspectiveCamera();
  const post = createSitePost({}, new THREE.Scene(), camera, opts);
  assert.deepEqual(composer.passes, [p.render, p.gtao, p.output, p.smaa]);
  post.setLevel("padrao");
  assert.equal(p.gtao.enabled, false);
  assert.equal(p.smaa.enabled, false);
  post.setLevel("alto");
  assert.equal(p.gtao.enabled, true);
  assert.equal(p.smaa.enabled, true);
  assert.equal(camera.layers.isEnabled(OVERLAY_LAYER), false, "a câmera principal não vê a sobreposição");
});

test("pós: GTAO pausa no arrasto e volta ao soltar, só se o nível tem AO", () => {
  const { p, opts } = fakes();
  const post = createSitePost({}, new THREE.Scene(), new THREE.PerspectiveCamera(), opts);
  post.setLevel("ultra");
  post.setAoPaused(true);
  assert.equal(p.gtao.enabled, false);
  post.setAoPaused(false);
  assert.equal(p.gtao.enabled, true);
  post.setLevel("padrao");
  post.setAoPaused(false);
  assert.equal(p.gtao.enabled, false);
});

test("pós: descarta o composer e cada passo", () => {
  const { composer, p, opts } = fakes();
  const post = createSitePost({}, new THREE.Scene(), new THREE.PerspectiveCamera(), opts);
  post.render();
  assert.equal(composer.rendered, 1);
  assert.equal(p.overlay.rendered, 1, "sobreposição desenhada direto na tela, depois do pós (sem tom de cor)");
  assert.equal(p.overlay.renderToScreen, true);
  post.dispose();
  assert.equal(composer.disposed, true);
  for (const k of Object.keys(p)) assert.equal(p[k].disposed, 1, k);
});

test("pós: a passada de sobreposição não redesenha o fundo do céu por cima da cena", async () => {
  const { OverlayPass } = await import("./sitePost.js");
  const scene = new THREE.Scene();
  const bg = new THREE.Color(1, 0, 0);
  scene.background = bg;
  const pass = new OverlayPass(scene, new THREE.PerspectiveCamera());
  let seen = "não chamado";
  const renderer = {
    autoClear: true,
    getClearColor: (c) => c,
    getClearAlpha: () => 1,
    setClearColor: () => {},
    setClearAlpha: () => {},
    getRenderTarget: () => null,
    setRenderTarget: () => {},
    clear: () => {},
    cleared: 0,
    clearDepth() { this.cleared++; },
    render: (s) => (seen = s.background),
  };
  pass.render(renderer, null, {});
  assert.equal(seen, null);
  assert.equal(scene.background, bg, "o fundo volta depois");
  assert.equal(renderer.cleared, 1, "limpa a profundidade: o último quad do pós grava profundidade 0 na tela");
});

test("pós: o GTAO esconde o que tem userData.noAO durante o passo dele e devolve depois", async () => {
  const { hideFromAO } = await import("./sitePost.js");
  const THREE = await import("three");
  const scene = new THREE.Scene();
  const grama = new THREE.Mesh();
  grama.userData.noAO = true;
  const predio = new THREE.Mesh();
  const escondida = new THREE.Mesh();
  escondida.userData.noAO = true;
  escondida.visible = false;
  scene.add(grama, predio, escondida);
  const cache = [];
  hideFromAO(scene, cache);
  assert.equal(grama.visible, false);
  assert.equal(predio.visible, true);
  assert.deepEqual(cache, [grama], "só o que estava visível volta a aparecer depois");
});
