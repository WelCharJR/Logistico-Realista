import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { applyShellDetail } from "./shellDetail.js";
import { buildShell } from "./buildShell.js";
import { buildOtherShell } from "./buildOtherShell.js";
import { COLORS } from "../core/theme.js";

const set = () => ({ map: new THREE.Texture(), normalMap: null, roughnessMap: new THREE.Texture(), aoMap: null });
const compile = (m) => {
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  m.onBeforeCompile(shader);
  return shader;
};
const hangar = { id: "H-01", type: "hangar", x: 0, z: 0, width: 60, depth: 40, height: 12, gates: { start: true, end: true }, docks: 2 };

test("cascas: telhado com textura de telhado; paredes com parede e topo de telhado; a faixa azul fica lisa", () => {
  const g = buildShell(hangar);
  applyShellDetail(g, { parede: set(), telhado: set() });
  const meshes = [];
  g.traverse((o) => o.isMesh && meshes.push(o));
  const roof = meshes.find((m) => m.userData.role === "roof");
  assert.match(compile(roof.material).fragmentShader, /wallDetail/);
  const opaque = meshes.find((m) => !m.userData.role && !m.material.transparent && !m.material.map);
  const s = compile(opaque.material);
  assert.ok(s.uniforms.wallTop, "topo com telhado");
  const blue = new THREE.Color(COLORS.blue);
  assert.ok(s.uniforms.wallSkip.value.equals(blue), "faixa azul sem textura");
  for (const m of meshes.filter((x) => x.material.transparent)) assert.equal(m.material.customProgramCacheKey(), new THREE.MeshStandardMaterial().customProgramCacheKey());
});

test("cascas: outros prédios também, e sem recursos nada muda", () => {
  const g = buildOtherShell({ id: "P-01", type: "predio", x: 0, z: 0, width: 30, depth: 20, height: 8 });
  applyShellDetail(g, { parede: null, telhado: null });
  const mesh = g.children[0];
  assert.equal(mesh.material.customProgramCacheKey(), new THREE.MeshStandardMaterial().customProgramCacheKey());
  applyShellDetail(g, { parede: set(), telhado: null });
  assert.match(compile(mesh.material).fragmentShader, /wallDetail/);
});
