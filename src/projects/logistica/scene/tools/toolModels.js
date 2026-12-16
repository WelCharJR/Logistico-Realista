import { trackLoad } from "../core/loadTracker.js";
import { countTriangles } from "../models/loadModel.js";
import { buildToolMesh } from "./toolMeshes.js";
import { normalizeTool } from "./toolFit.js";
import { loadStampModels, stampModel } from "./stampModels.js";

const MAX_TRIANGLES = 4000;

function defaultLoad(url) {
  return trackLoad(import("three/examples/jsm/loaders/GLTFLoader.js")
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
    .then((gltf) => gltf.scene));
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

// modelos do Blender versionados no repositório (public/models/ferramentas/<tipo>.glb), em metros
const defaultBase = () => (import.meta.env?.BASE_URL ?? "/") + "models/ferramentas/";

// martelete de rebite do Blender: vem sem estampo e com um nó "ponta" na boca da mola-colmeia;
// o estampo universal 1/8" entra ali, com o colar (38 mm da haste) na boca e a face para +x
function fitSet(model) {
  const tip = model.getObjectByName("ponta");
  const set = stampModel("u4");
  if (!tip || !set) return;
  set.rotation.y = Math.PI / 2;
  set.position.x = -0.038;
  tip.add(set);
}

export function createToolModels({ base = defaultBase(), loadGltf = defaultLoad, warn = console.warn } = {}) {
  const templates = new Map();
  let warned = false;
  let disposed = false;
  const warning = (message) => {
    if (!warned) { warned = true; warn(message); }
  };
  const getTemplate = (type) => {
    if (templates.has(type)) return templates.get(type);
    // o martelete de rebite usa o estampo do Blender na ponta: espera ele antes do desenho em código
    const pending = (type === "martelete-rebite" ? loadStampModels().catch(() => {}) : Promise.resolve())
      .then(() => loadGltf(`${base}${encodeURIComponent(type)}.glb`))
      .then((loaded) => {
        const model = loaded?.scene ?? loaded;
        if (!model || countTriangles(model) > MAX_TRIANGLES) {
          warning(`Modelo de ferramenta ausente ou acima de ${MAX_TRIANGLES} triângulos: ${type}; usando o desenho em código.`);
          return buildToolMesh(type);
        }
        if (type === "martelete-rebite") fitSet(model);
        return normalizeTool(model) ?? buildToolMesh(type);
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

// Um conjunto só para o app (carregados na primeira vez e reaproveitados nas gavetas, nos quadros e
// nos outros hangares).
let shared = null;
export const sharedToolModels = () => (shared ??= createToolModels());
