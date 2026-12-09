import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { treeSpots } from "./treeSpots.js";
import { TREE_HEIGHT } from "./treeHeight.js";
import { createWind, patchTreeWind } from "./treeWind.js";

export { TREE_HEIGHT };

// Árvores do pátio. Com os modelos CC0 (public/recursos/arvore-N), cada ponto usa um modelo
// (i % modelos) e cada parte do modelo (uma por material) vira uma malha instanciada. Sem modelos,
// a árvore simples de antes: tronco e copa facetada numa malha só. Tamanho e tom variam um pouco.
// A sombra das árvores é ligada só no nível de qualidade "ultra" (setShadows).
const TRUNK = "#7a5a3e";
const LEAVES = "#5f8f45";
// Muitos modelos low-poly vêm com cores escuras demais para o pátio iluminado de dia: se a cor mais
// clara do modelo (em luminância linear) fica abaixo disto, todas as cores sobem pelo mesmo fator.
const MIN_TREE_LUMINANCE = 0.12;
const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

function paint(g, color) {
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

export function treeGeometry() {
  const trunk = paint(new THREE.CylinderGeometry(0.25, 0.35, 2.6, 6).translate(0, 1.3, 0), TRUNK);
  const crown = paint(new THREE.IcosahedronGeometry(2.6, 0).scale(1, 1.2, 1).translate(0, 4.6, 0), LEAVES);
  const merged = mergeGeometries([trunk.toNonIndexed(), crown.toNonIndexed()]);
  merged.computeVertexNormals();
  return merged;
}

// Geometria de uma malha no espaço do modelo, só com posição, normal e uv (o que as partes
// precisam ter em comum para serem mescladas).
function bake(mesh) {
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", src.attributes.position);
  if (src.attributes.normal) g.setAttribute("normal", src.attributes.normal);
  else g.computeVertexNormals();
  const n = g.attributes.position.count;
  g.setAttribute("uv", src.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.applyMatrix4(mesh.matrixWorld);
  return g;
}

// Partes do modelo, uma por material, com altura de 7,5 m, base em y = 0 e tronco no centro.
export function treeParts(model) {
  model.updateMatrixWorld(true);
  const byMaterial = new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    const list = byMaterial.get(o.material) ?? [];
    list.push(bake(o));
    byMaterial.set(o.material, list);
  });
  const parts = [...byMaterial].map(([source, list]) => {
    // bake() descarta a cor por vértice: um material que a usasse leria cor 0 (árvore preta)
    const material = source.vertexColors ? Object.assign(source.clone(), { vertexColors: false }) : source;
    const geometry = list.length === 1 ? list[0] : mergeGeometries(list);
    if (list.length > 1) list.forEach((g) => g.dispose());
    return { geometry, material, ownMaterial: material !== source };
  });
  const brightest = Math.max(0, ...parts.map((p) => (p.material.color ? luminance(p.material.color) : 0)));
  if (brightest > 0 && brightest < MIN_TREE_LUMINANCE) {
    const k = MIN_TREE_LUMINANCE / brightest;
    for (const p of parts) {
      if (!p.material.color) continue;
      if (!p.ownMaterial) Object.assign(p, { material: p.material.clone(), ownMaterial: true });
      p.material.color.multiplyScalar(k);
    }
  }
  const box = new THREE.Box3();
  parts.forEach((p) => {
    p.geometry.computeBoundingBox();
    box.union(p.geometry.boundingBox);
  });
  const k = TREE_HEIGHT / Math.max(1e-6, box.max.y - box.min.y);
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  parts.forEach((p) => p.geometry.translate(-cx, -box.min.y, -cz).scale(k, k, k));
  return parts;
}

// detailed(spot): quais árvores usam o modelo de verdade; as outras ficam na árvore simples (poucos
// triângulos). Sem ele, todas usam o modelo.
export function createTrees(parent, { assets = null, reducedMotion = false, detailed = null } = {}) {
  const wind = createWind({ reducedMotion });
  const simple = { geometry: treeGeometry(), material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }) };
  let models = []; // [[{ geometry, material }]] por modelo
  let meshes = [];
  let key = null;
  let last = null;
  let shadows = false;
  let disposed = false;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();

  const clear = () => {
    meshes.forEach((mesh) => {
      mesh.removeFromParent();
      mesh.dispose();
    });
    meshes = [];
  };
  const instanced = (part, spots, name, model) => {
    patchTreeWind(part.material, wind); // balança com o vento (a sombra também, pelo material de profundidade)
    const mesh = new THREE.InstancedMesh(part.geometry, part.material, spots.length);
    mesh.customDepthMaterial = wind.depthMaterial();
    mesh.name = name;
    mesh.castShadow = shadows;
    mesh.userData.decor = true;
    if (model !== undefined) mesh.userData.treeModel = model;
    spots.forEach((p, i) => {
      q.setFromAxisAngle(up, p.tint * Math.PI * 2);
      m.compose(new THREE.Vector3(p.x, 0, p.z), q, new THREE.Vector3(p.scale, p.scale, p.scale));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, tint.setScalar(0.85 + p.tint * 0.3));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    parent.add(mesh);
    meshes.push(mesh);
  };
  const build = (factory) => {
    clear();
    const spots = factory ? treeSpots(factory) : [];
    if (!spots.length) return;
    if (!models.length) return instanced(simple, spots, "trees");
    const rich = detailed ? spots.filter(detailed) : spots;
    if (rich.length < spots.length) instanced(simple, spots.filter((p) => !detailed(p)), "trees-far");
    models.forEach((parts, k) => {
      const mine = rich.filter((_, i) => i % models.length === k);
      if (mine.length) parts.forEach((part) => instanced(part, mine, `trees-${k}`, k));
    });
  };

  const ready = assets?.trees
    ? assets.trees().then((list) => {
        if (disposed || !list.length) return;
        models = list.map(treeParts);
        if (last) build(last);
      })
    : Promise.resolve();

  return {
    ready,
    wind,
    tick: (dt) => wind.tick(dt),
    get mesh() {
      return meshes[0] ?? null;
    },
    meshes: () => [...meshes],
    // Refaz só quando prédios ou terreno mudaram (mover um prédio muda onde cabem árvores).
    sync(factory) {
      // as árvores só dependem de onde ficam os prédios (não do que tem dentro): mexer num kanban
      // trocava a lista de prédios e refazia milhares de árvores a cada soltura
      const next = factory?.buildings && factory?.site ? [factory.buildings.map((b) => [b.id, b.x, b.z, b.rotation || 0, b.width, b.depth].join()).join("|"), factory.site.surfaces] : null;
      if (next && key && next[0] === key[0] && next[1] === key[1]) return;
      key = next;
      last = factory;
      build(factory);
    },
    setShadows(on) {
      shadows = !!on;
      meshes.forEach((mesh) => (mesh.castShadow = shadows));
    },
    dispose() {
      disposed = true;
      clear();
      simple.geometry.dispose();
      simple.material.dispose();
      wind.dispose();
      // os materiais são do modelo (cache da store), menos as cópias feitas aqui
      models.flat().forEach((p) => {
        p.geometry.dispose();
        if (p.ownMaterial) p.material.dispose();
      });
    },
  };
}
