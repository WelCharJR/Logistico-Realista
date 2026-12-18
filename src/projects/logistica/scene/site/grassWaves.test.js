import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { patchGrassWaves } from "./grassWaves.js";
import { createWind } from "./treeWind.js";

const fakeShader = () => ({
  uniforms: {},
  vertexShader: "#include <common>\n#include <begin_vertex>\n#include <worldpos_vertex>",
  fragmentShader: "#include <common>\n#include <color_fragment>",
});

test("encadeia com o patch anterior e soma na chave de cache", () => {
  const wind = createWind();
  const m = new THREE.MeshStandardMaterial();
  let antes = false;
  m.onBeforeCompile = () => (antes = true);
  m.customProgramCacheKey = () => "x";
  patchGrassWaves(m, wind);
  const s = fakeShader();
  m.onBeforeCompile(s);
  assert.ok(antes);
  assert.equal(s.uniforms.uTreeTime, wind.uniforms.uTreeTime);
  assert.ok(s.fragmentShader.includes("uTreeDir"));
  assert.ok(m.customProgramCacheKey().includes("x"));
  assert.ok(m.customProgramCacheKey().includes("grass-waves"));
});

test("aplicar duas vezes não duplica", () => {
  const wind = createWind();
  const m = new THREE.MeshStandardMaterial();
  patchGrassWaves(m, wind);
  patchGrassWaves(m, wind);
  const s = fakeShader();
  m.onBeforeCompile(s);
  assert.equal(s.fragmentShader.split("grassWaveBand").length - 1, 2); // declaração + uso
  assert.equal(m.customProgramCacheKey().split("grass-waves").length - 1, 1);
});

test("convive com o patch do gramado aplicado depois (que sobrescreve os ganchos)", () => {
  const wind = createWind();
  const m = new THREE.MeshStandardMaterial();
  patchGrassWaves(m, wind);
  let detalhe = false;
  m.onBeforeCompile = () => (detalhe = true); // como patchGroundDetail faz
  m.customProgramCacheKey = () => "ground";
  patchGrassWaves(m, wind);
  const s = fakeShader();
  m.onBeforeCompile(s);
  assert.ok(detalhe);
  assert.ok(s.fragmentShader.includes("uTreeDir"));
  assert.equal(m.customProgramCacheKey(), "ground|grass-waves");
});
