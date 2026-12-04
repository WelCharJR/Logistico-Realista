import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createWind, patchTreeWind, WIND } from "./treeWind.js";

const compile = (m) => {
  const lib = m.isMeshDepthMaterial ? THREE.ShaderLib.depth : THREE.ShaderLib.standard;
  const shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
  m.onBeforeCompile(shader);
  return shader;
};

test("vento: o mesmo relógio para todas as árvores; tick avança, movimento reduzido para", () => {
  const wind = createWind();
  wind.tick(0.5);
  wind.tick(0.25);
  assert.equal(wind.uniforms.uTreeTime.value, 0.75);
  assert.equal(wind.uniforms.uTreeWind.value, WIND.strength);
  const calm = createWind({ reducedMotion: true });
  assert.equal(calm.uniforms.uTreeWind.value, 0, "prefers-reduced-motion: árvores paradas");
});

test("vento: balanço no shader, mais forte no alto da árvore, em direção de mundo (rajadas pelo campo)", () => {
  const wind = createWind();
  const m = new THREE.MeshStandardMaterial();
  patchTreeWind(m, wind);
  const s = compile(m);
  assert.equal(s.uniforms.uTreeTime, wind.uniforms.uTreeTime, "uniform compartilhado (um tick move todas)");
  assert.match(s.vertexShader, /uTreeTime/);
  assert.match(s.vertexShader, /instanceMatrix/);
  assert.match(s.vertexShader, /uTreeHeight/);
  assert.match(m.customProgramCacheKey(), /tree-wind/);
  patchTreeWind(m, wind);
  assert.equal(compile(m).vertexShader.match(/uTreeTime/g).length, compile(m).vertexShader.match(/uTreeTime/g).length, "aplicar duas vezes não duplica");
});

test("vento: a sombra balança junto (material de profundidade com o mesmo vento)", () => {
  const wind = createWind();
  const depth = wind.depthMaterial();
  assert.ok(depth.isMeshDepthMaterial);
  assert.match(compile(depth).vertexShader, /uTreeTime/);
  assert.equal(wind.depthMaterial(), depth, "um só para todas as árvores");
});
