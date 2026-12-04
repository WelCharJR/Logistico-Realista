import * as THREE from "three";
import { countTriangles } from "../models/loadModel.js";
import { buildToolMesh } from "./toolMeshes.js";

const MAX_TRIANGLES = 4000;

function normalize(model) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  if (![size.x, size.y, size.z].every((n) => n > 0 && Number.isFinite(n))) return null;
  const fitted = new THREE.Group();
  fitted.add(model);
  fitted.scale.set(1 / size.x, 1 / size.y, 1 / size.z);
  fitted.position.set(-(box.min.x + box.max.x) / (2 * size.x), -box.min.y / size.y, -(box.min.z + box.max.z) / (2 * size.z));
  fitted.updateMatrixWorld(true);
  return fitted;
}

function defaultLoad(url) {
  return import("three/examples/jsm/loaders/GLTFLoader.js")
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
    .then((gltf) => gltf.scene);
}

function clone(model) {
  const result = model.clone(true);
  result.updateMatrixWorld(true);
  return result;
}

function disposeObject(object) {
  const geometries = new Set(), materials = new Set();
  object.traverse((node) => {
    if (!node.isMesh) return;
    if (node.geometry) geometries.add(node.geometry);
    for (const item of [node.material].flat()) if (item) materials.add(item);
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((item) => item.dispose());
}

export function createToolModels({ base = "/recursos/ferramentas/", loadGltf = defaultLoad, warn = console.warn } = {}) {
  const templates = new Map();
  let warned = false;
  let disposed = false;
  const warning = (message) => {
    if (!warned) { warned = true; warn(message); }
  };
  const getTemplate = (type) => {
    if (templates.has(type)) return templates.get(type);
    const pending = Promise.resolve()
      .then(() => loadGltf(`${base}${encodeURIComponent(type)}.glb`))
      .then((loaded) => {
        const model = loaded?.scene ?? loaded;
        if (!model || countTriangles(model) > MAX_TRIANGLES) {
          warning(`Modelo de ferramenta ausente ou acima de ${MAX_TRIANGLES} triângulos: ${type}; usando o desenho em código.`);
          return buildToolMesh(type);
        }
        return normalize(model) ?? buildToolMesh(type);
      })
      .catch(() => {
        warning(`Modelo de ferramenta não carregou: ${type}; usando o desenho em código.`);
        return buildToolMesh(type);
      });
    // as cópias usam as mesmas geometrias e materiais: marcados como compartilhados, a limpeza da
    // cena (disposeTree) não os libera; só dispose() daqui
    const marked = pending.then((model) => {
      model.traverse((node) => {
        if (node.geometry) node.geometry.userData.shared = true;
        for (const item of [node.material].flat()) if (item) item.userData.shared = true;
      });
      return model;
    });
    templates.set(type, marked);
    return marked;
  };
  return {
    async get(type) {
      if (disposed) throw new Error("Modelos de ferramenta já foram descartados.");
      return clone(await getTemplate(type));
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const model of templates.values()) model.then(disposeObject);
      templates.clear();
    },
  };
}
