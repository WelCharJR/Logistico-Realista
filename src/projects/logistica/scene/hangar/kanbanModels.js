import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { binGeometry } from "./binModel.js";
import { refreshFar } from "./rackLod.js";

// Estante kanban do Blender (public/models/kanban/): estante.glb (a estrutura, sem caixas nem placa,
// origem no chão no centro) e caixa-bin.glb (uma malha "caixa" com o mesmo envelope de BIN).
// A cor das caixas continua sendo só troca de material (binMaterials): o modelo da caixa entra no
// lugar da geometria compartilhada, no mesmo objeto, então todas as caixas já montadas mudam de
// uma vez sem mexer em seleção, hover, busca ou esmaecimento. A estrutura troca as malhas marcadas
// userData.frame de cada estante (applyKanbanModels). Sem os arquivos fica o desenho em código.

let frame = null; // [{ geometry, material }] da estante do Blender
let pending = null;
let binVersion = 0; // sobe quando a caixa do Blender chega (a geometria compartilhada muda no lugar)
export const kanbanBinVersion = () => binVersion;

function defaultLoad(url) {
  return import("three/examples/jsm/loaders/GLTFLoader.js")
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
    .then((gltf) => gltf.scene);
}

const baseUrl = () => (import.meta.env?.BASE_URL ?? "/") + "models/kanban/";

// geometria só com posição e normal, na posição do nó dentro do modelo
function bake(mesh, root) {
  mesh.updateWorldMatrix(true, false);
  const matrix = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
  let geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  for (const name of Object.keys(geo.attributes)) if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  return geo.applyMatrix4(matrix);
}

function meshesIn(root) {
  root.updateMatrixWorld(true);
  const out = [];
  root.traverse((o) => o.isMesh && out.push(o));
  return out;
}

// a caixa do Blender passa a ser a geometria compartilhada de todas as caixas (no mesmo objeto)
function adoptBin(root) {
  const [mesh] = meshesIn(root);
  if (!mesh) return;
  const source = bake(mesh, root);
  const target = binGeometry();
  for (const name of Object.keys(target.attributes)) target.deleteAttribute(name);
  target.setIndex(null);
  target.clearGroups();
  target.setAttribute("position", source.getAttribute("position"));
  target.setAttribute("normal", source.getAttribute("normal"));
  target.boundingBox = null;
  target.computeBoundingBox();
  target.computeBoundingSphere();
  binVersion++;
}

// estrutura: uma malha por material (como a do código, fundida)
function adoptFrame(root) {
  const buckets = new Map();
  for (const mesh of meshesIn(root)) {
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    material.userData.shared = true;
    if (!buckets.has(material)) buckets.set(material, []);
    buckets.get(material).push(bake(mesh, root));
  }
  frame = [...buckets].map(([material, geos]) => {
    const geometry = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    geometry.userData.shared = true;
    return { geometry, material };
  });
}

export function loadKanbanModels({ load = defaultLoad, base = baseUrl() } = {}) {
  pending ??= Promise.all([
    load(`${base}caixa-bin.glb`).then((m) => adoptBin(m?.scene ?? m)).catch(() => {}),
    load(`${base}estante.glb`).then((m) => adoptFrame(m?.scene ?? m)).catch(() => {}),
  ]).then(() => undefined);
  return pending;
}

// estrutura do Blender para uma estante nova, ou null (fica a do código)
export const kanbanFrame = () => frame;

// Estante montada antes dos modelos chegarem: troca a estrutura e refaz a versão de longe (que
// junta as caixas, agora com a geometria nova).
export function applyKanbanModels(rack) {
  // já tem a estrutura e a caixa de agora: refundir a versão de longe seria trabalho jogado fora
  if (rack.userData.frameModel && rack.userData.binVersion === binVersion) return;
  rack.userData.binVersion = binVersion;
  if (frame) {
    for (const mesh of rack.children.filter((o) => o.userData.frame)) rack.remove(mesh);
    for (const { geometry, material } of frame) rack.add(frameMesh(geometry, material));
    rack.userData.frameModel = true;
  }
  rack.userData.farDirty = true;
  rack.userData.fadeDirty = true;
  if (rack.userData.far?.visible) refreshFar(rack);
}

export function frameMesh(geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.frame = true;
  return mesh;
}

// só para testes
export function resetKanbanModels() {
  frame = null;
  pending = null;
  binVersion++; // a caixa volta a ser a do código
}
