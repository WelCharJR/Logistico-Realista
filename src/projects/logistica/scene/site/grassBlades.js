import * as THREE from "three";
import { GRASS_COLOR } from "./landscape.js";
import { lawnMask } from "./lawnMask.js";
import { WIND } from "./treeWind.js";

// Folhas de grama baixas (18–30 cm: menos que isso some na câmera do pátio, que fica a 30 m ou mais) em volta do ponto que a câmera olha, balançando no mesmo vento
// das árvores. Uma InstancedMesh numa grade fixa de size × size metros; quem "segue" o alvo é o
// vertex shader (cada tufo fica no ponto da grade infinita mais perto do alvo), então a CPU não
// mexe em nada por quadro. Posição, altura, giro e tom saem de um hash do índice da instância.
// A máscara do gramado (DataTexture) zera os tufos em cima de ruas, pistas, pavimentos e prédios.
const MASK_CELL = 0.5; // metros por célula da máscara
const BLADE_W = 0.045; // meia largura da base da folha (m)

// Tufo: 3 folhas finas cruzadas a 60°, altura 1 (o shader escala para 18–30 cm), normais para cima.
function tuftGeometry() {
  const pos = [];
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    pos.push(-BLADE_W * dx, 0, -BLADE_W * dz, BLADE_W * dx, 0, BLADE_W * dz, -0.12 * dz, 1, 0.12 * dx);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

const VERT_DECL = `
uniform float uTreeTime;
uniform float uTreeWind;
uniform vec2 uTreeDir;
uniform sampler2D uGrassMask;
uniform vec2 uGrassTarget;
uniform vec2 uGrassMaskOrigin;
uniform float uGrassMaskSize;
uniform float uGrassSize;
uniform float uGrassSpacing;
uniform int uGrassN;
varying float vGrassTone;
varying float vGrassY;
float grassHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

const VERT_BODY = `#include <begin_vertex>
{
  // linha e coluna em inteiros (em float, a divisão por recíproco erra perto dos múltiplos de N)
  vec2 gcell = vec2(gl_InstanceID % uGrassN, gl_InstanceID / uGrassN);
  float gh1 = grassHash(gcell);
  float gh2 = grassHash(gcell + 17.3);
  float gh3 = grassHash(gcell + 41.7);
  // ponto da grade infinita (período = size) mais perto do alvo
  vec2 gbase = (gcell + vec2(gh1, gh2)) * uGrassSpacing;
  vec2 grel = mod(gbase - uGrassTarget + uGrassSize * 0.5, uGrassSize) - uGrassSize * 0.5;
  vec2 gw = uGrassTarget + grel;
  float gmask = texture(uGrassMask, (gw - uGrassMaskOrigin) / uGrassMaskSize).r;
  float gfade = 1.0 - smoothstep(0.7, 1.0, length(grel) / (uGrassSize * 0.5));
  float gscale = gmask * gfade;
  float gy = transformed.y;
  float gh = (0.18 + 0.12 * gh3) * gscale;
  float ga = gh1 * 6.2831853;
  vec2 grot = vec2(cos(ga) * transformed.x - sin(ga) * transformed.z, sin(ga) * transformed.x + cos(ga) * transformed.z) * gscale;
  // vento: a mesma rajada das árvores, dobra ao quadrado da altura, mais um tremor rápido
  float gphase = dot(gw, vec2(0.045, 0.061));
  float ggust = 0.55 + 0.45 * sin(dot(gw, uTreeDir) * 0.012 - uTreeTime * 0.9);
  float gsway = (sin(uTreeTime * 1.1 + gphase) * 0.55 + sin(uTreeTime * 1.9 + gphase * 1.7) * 0.25 + 0.35) * ggust;
  float gk = uTreeWind / ${WIND.strength.toFixed(2)};
  float gbend = gy * gy;
  vec2 goff = (uTreeDir * gsway + vec2(-uTreeDir.y, uTreeDir.x) * sin(uTreeTime * 1.6 + gphase * 2.3) * 0.25) * gbend * gh * 0.9 * gk;
  goff += uTreeDir * sin(uTreeTime * 7.0 + gphase * 5.0 + gy * 3.0) * 0.01 * gbend * gk * gscale;
  transformed = vec3(gw.x + grot.x + goff.x, gy * gh, gw.y + grot.y + goff.y);
  vGrassTone = gh2;
  vGrassY = gy;
}`;

const FRAG_DECL = `
varying float vGrassTone;
varying float vGrassY;
`;
// sombreada como o gramado: normal sempre para cima (a folha fina não tem lado de dentro nem de fora)
const FRAG_COLOR = `#include <color_fragment>
  diffuseColor.rgb *= mix(0.75, 1.15, vGrassTone) * mix(0.55, 1.0, vGrassY);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.4, 1.05), smoothstep(0.55, 1.0, vGrassY)); // ponta clara, puxando para o amarelo`;
const FRAG_NORMAL = `#include <normal_fragment_begin>
  normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`;

// Tudo (alvo, máscara, shader) é nas coordenadas do root: no pátio do hangar o root é deslocado e
// girado (placeSiteRoot), e a câmera é levada para dentro dele antes de achar o alvo.
export function createGrassBlades(root, { wind, size = 90, spacing = 0.3, maxRadius = 150 } = {}) {
  const n = Math.round(size / spacing);
  const maskSize = size * 1.5; // cobre o alvo ± size/2 enquanto ele anda até size/4 da última máscara
  const cells = Math.round(maskSize / MASK_CELL);
  const texture = new THREE.DataTexture(new Uint8Array(cells * cells), cells, cells, THREE.RedFormat, THREE.UnsignedByteType);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  const uniforms = {
    ...wind.uniforms,
    uGrassMask: { value: texture },
    uGrassTarget: { value: new THREE.Vector2() },
    uGrassMaskOrigin: { value: new THREE.Vector2() },
    uGrassMaskSize: { value: maskSize },
    uGrassSize: { value: size },
    uGrassSpacing: { value: size / n },
    uGrassN: { value: n },
  };
  const material = new THREE.MeshStandardMaterial({ color: GRASS_COLOR, roughness: 0.95, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${VERT_DECL}`).replace("#include <begin_vertex>", VERT_BODY);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_DECL}`)
      .replace("#include <color_fragment>", FRAG_COLOR)
      .replace("#include <normal_fragment_begin>", FRAG_NORMAL);
  };
  material.customProgramCacheKey = () => "grass-blades";
  const mesh = new THREE.InstancedMesh(tuftGeometry(), material, n * n);
  // o shader põe cada tufo no mundo sozinho: a matriz de instância fica identidade
  const m = mesh.instanceMatrix.array;
  for (let i = 0; i < n * n; i++) m[i * 16] = m[i * 16 + 5] = m[i * 16 + 10] = m[i * 16 + 15] = 1;
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  mesh.name = "grass-blades";
  mesh.userData.noAO = true; // fora do passo do GTAO (lá não há este shader: sairiam empilhadas na origem)
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.raycast = () => {}; // nunca é alvo de clique (90 mil instâncias custariam caro a cada movimento do mouse)
  mesh.visible = false;
  root.add(mesh);

  let factory = { buildings: [] };
  let enabled = false;
  let dirty = true;
  const maskCenter = new THREE.Vector2(Infinity, Infinity);
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const target = new THREE.Vector2();
  const rootQuat = new THREE.Quaternion();

  function refreshMask() {
    texture.image.data = lawnMask(factory, { cx: target.x, cz: target.y, size: maskSize, cells });
    texture.needsUpdate = true;
    maskCenter.copy(target);
    uniforms.uGrassMaskOrigin.value.set(target.x - maskSize / 2, target.y - maskSize / 2);
    dirty = false;
  }

  return {
    mesh,
    texture,
    target: uniforms.uGrassTarget.value, // alvo atual (coordenadas do root), para os testes
    // A fábrica mudou: a máscara é refeita no próximo update (se a malha estiver à vista).
    sync(next) {
      factory = next ?? { buildings: [] };
      dirty = true;
    },
    // Quadro: acha o alvo (raio central da câmera no chão) e liga a malha só se estiver perto.
    update(camera) {
      mesh.visible = false;
      if (!enabled) return;
      camera.getWorldPosition(origin);
      camera.getWorldDirection(dir);
      root.worldToLocal(origin);
      dir.applyQuaternion(root.getWorldQuaternion(rootQuat).invert());
      if (dir.y >= -1e-4) return;
      const t = -origin.y / dir.y;
      if (t < 0 || t > maxRadius) return;
      target.set(origin.x + dir.x * t, origin.z + dir.z * t);
      if (dirty || target.distanceTo(maskCenter) > size / 4) refreshMask();
      uniforms.uGrassTarget.value.copy(target);
      mesh.visible = true;
    },
    setEnabled(on) {
      enabled = !!on;
      if (!enabled) mesh.visible = false;
    },
    dispose() {
      root.remove(mesh);
      mesh.geometry.dispose();
      material.dispose();
      texture.dispose();
      mesh.dispose();
    },
  };
}
