import * as THREE from "three";
import { TREE_HEIGHT } from "./treeHeight.js";

// Vento nas árvores, todo na placa (vertex shader): cada árvore balança mais no alto (curva ao
// quadrado da altura) e pouco na base, numa direção de mundo única; rajadas atravessam o pátio
// como uma onda, então árvores vizinhas balançam juntas e as distantes em outro momento; a copa
// ainda treme de leve (folhas). O relógio é um uniform só (createWind), então um tick move todas.
// prefers-reduced-motion: força zero, árvores paradas.
export const WIND = { strength: 0.45, dir: [0.8, -0.6] }; // metros no topo; direção no chão (x, z)

const DECL = `
uniform float uTreeTime;
uniform float uTreeWind;
uniform float uTreeHeight;
uniform vec2 uTreeDir;
`;

const SWAY = `
#include <begin_vertex>
{
  #ifdef USE_INSTANCING
    vec3 treeBase = instanceMatrix[3].xyz;
    mat3 treeRot = mat3(instanceMatrix);
  #else
    vec3 treeBase = vec3(0.0);
    mat3 treeRot = mat3(1.0);
  #endif
  float treeScale2 = max(dot(treeRot[0], treeRot[0]), 1e-4);
  float treeH = clamp(transformed.y / uTreeHeight, 0.0, 1.0);
  float treeBend = treeH * treeH;
  float treePhase = dot(treeBase.xz, vec2(0.045, 0.061));
  float treeGust = 0.55 + 0.45 * sin(dot(treeBase.xz, uTreeDir) * 0.012 - uTreeTime * 0.9);
  float treeSway = (sin(uTreeTime * 1.1 + treePhase) * 0.55 + sin(uTreeTime * 1.9 + treePhase * 1.7) * 0.25 + 0.35) * treeGust;
  vec3 treeAlong = vec3(uTreeDir.x, 0.0, uTreeDir.y);
  vec3 treeAcross = vec3(-uTreeDir.y, 0.0, uTreeDir.x);
  vec3 treeWorld = (treeAlong * treeSway + treeAcross * sin(uTreeTime * 1.6 + treePhase * 2.3) * 0.25) * treeBend * uTreeWind;
  treeWorld.y += sin(uTreeTime * 6.0 + transformed.x * 2.1 + transformed.z * 1.7 + treePhase * 5.0) * 0.06 * treeH * uTreeWind;
  // deslocamento de mundo levado para o espaço do modelo (a instância gira e muda de escala)
  transformed += transpose(treeRot) * treeWorld / treeScale2;
}
`;

export function createWind({ reducedMotion = false } = {}) {
  const dir = new THREE.Vector2(...WIND.dir).normalize();
  const uniforms = {
    uTreeTime: { value: 0 },
    uTreeWind: { value: reducedMotion ? 0 : WIND.strength },
    uTreeHeight: { value: TREE_HEIGHT },
    uTreeDir: { value: dir },
  };
  let depth = null;
  const wind = {
    uniforms,
    tick(dt) {
      uniforms.uTreeTime.value += dt;
    },
    depthMaterial() {
      if (!depth) {
        depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
        patchTreeWind(depth, wind);
      }
      return depth;
    },
    dispose() {
      depth?.dispose();
    },
  };
  return wind;
}

const patched = new WeakSet();

export function patchTreeWind(material, wind) {
  if (patched.has(material)) return;
  patched.add(material);
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, wind.uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${DECL}`).replace("#include <begin_vertex>", SWAY);
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|tree-wind`;
  material.needsUpdate = true;
}
