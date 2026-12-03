import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { patchGroundDetail, patchWallDetail, TILE_M, TERRAIN_TEX } from "./detailShader.js";

const set = () => ({ map: new THREE.Texture(), normalMap: new THREE.Texture(), roughnessMap: new THREE.Texture(), aoMap: null });

test("detalhe: constantes do plano", () => {
  assert.deepEqual(TERRAIN_TEX, { asfalto: 0, concreto: 1, terra: 2, pista: 3, pintura: 4 });
  assert.equal(TILE_M.grama, 6);
  assert.equal(TILE_M["asfalto-pista"], 12);
});

test("detalhe do chão: com textura, o material ganha shader próprio, com chave por conjuntos presentes", () => {
  const a = new THREE.MeshStandardMaterial();
  patchGroundDetail(a, [set(), null, null, null], [8, 4, 10, 12]);
  assert.equal(typeof a.onBeforeCompile, "function");
  const b = new THREE.MeshStandardMaterial();
  patchGroundDetail(b, [set(), set(), null, null], [8, 4, 10, 12]);
  assert.notEqual(a.customProgramCacheKey(), b.customProgramCacheKey());
});

test("detalhe do chão: sem nenhuma textura, o material fica como era", () => {
  const m = new THREE.MeshStandardMaterial();
  const before = m.onBeforeCompile;
  patchGroundDetail(m, [null, null], [8, 4]);
  assert.equal(m.onBeforeCompile, before);
});

test("detalhe do chão: o shader compila os trechos com a amostra de mundo", () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  patchGroundDetail(m, [set(), set()], [8, 4], { antiTile: true });
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /vDetailWorld/);
  assert.match(shader.fragmentShader, /detailMap0/);
  assert.match(shader.fragmentShader, /detailMap1/);
  assert.ok(shader.uniforms.detailMap0.value);
});

test("detalhe de parede: triplanar com cor e aspereza; sem conjunto, nada muda", () => {
  const m = new THREE.MeshStandardMaterial();
  patchWallDetail(m, set(), 4);
  assert.equal(typeof m.onBeforeCompile, "function");
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /wallDetail/);
  const n = new THREE.MeshStandardMaterial();
  const before = n.onBeforeCompile;
  patchWallDetail(n, null, 4);
  assert.equal(n.onBeforeCompile, before);
});

test("detalhe do chão: o tipo do terreno vai como varying flat (sem costura de mip na divisa)", () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  patchGroundDetail(m, [set(), set()], [8, 4]);
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /flat varying float vDetailTex/);
  assert.match(shader.fragmentShader, /flat varying float vDetailTex/);
});

test("detalhe do chão: grama com manchas em várias escalas (aparece de longe, não vira cor chapada)", () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  patchGroundDetail(m, [set()], [6], { antiTile: true });
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(shader);
  for (const scale of ["7.0", "23.0", "90.0"]) assert.match(shader.fragmentShader, new RegExp(`detailNoise\\(vDetailWorld\\.xz / ${scale.replace(".", "\\.")}\\)`));
});

test("detalhe de parede: telhado com normal map (ondulação da telha metálica) só nas faces de cima", () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  patchWallDetail(m, set(), 4, { top: set(), topTile: 3, skipColor: new THREE.Color(0, 0, 1) });
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(shader);
  assert.ok(shader.uniforms.wallNormal, "normal do conjunto de cima");
  assert.match(shader.fragmentShader, /wallNormal/);
  assert.match(m.customProgramCacheKey(), /n/);
  const plain = new THREE.MeshStandardMaterial();
  patchWallDetail(plain, { ...set(), normalMap: null }, 4);
  const s2 = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  plain.onBeforeCompile(s2);
  assert.equal(s2.uniforms.wallNormal, undefined);
});
