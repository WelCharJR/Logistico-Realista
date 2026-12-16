import { trackLoad } from "../core/loadTracker.js";
import { RIVET_SETS, SQUEEZE_SETS } from "../../domain/tools/rivetSets.js";

// Estampos modelados no Blender (public/models/estampos/<chave>.glb; os do squeezer em
// public/models/sets-squeezer/<chave>.glb), em metros, com o eixo em +z:
// fim da haste em z = 0 e a face (concha) em z = total. Carregados uma vez; quem não vier fica null
// e a caixa e o martelete usam o desenho em código (stampCase.js, toolMeshes.js).

const templates = new Map();
let pending = null;

function defaultLoad(url) {
  return trackLoad(import("three/examples/jsm/loaders/GLTFLoader.js")
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
    .then((gltf) => gltf.scene));
}

const baseUrl = () => (import.meta.env?.BASE_URL ?? "/") + "models/";
const FOLDERS = [...Object.keys(RIVET_SETS).map((k) => ["estampos/", k]), ...Object.keys(SQUEEZE_SETS).map((k) => ["sets-squeezer/", k])];

export function loadStampModels({ load = defaultLoad, base = baseUrl() } = {}) {
  if (pending) return pending;
  pending = Promise.all(
    FOLDERS.map(([folder, k]) =>
      load(`${base}${folder}${k}.glb`)
        .then((loaded) => {
          const model = loaded?.scene ?? loaded;
          if (!model) return;
          // as cópias usam as mesmas geometrias e materiais: a limpeza da cena não os libera
          model.traverse((node) => {
            if (node.geometry) node.geometry.userData.shared = true;
            for (const item of [node.material].flat()) if (item) item.userData.shared = true;
          });
          templates.set(k, model);
        })
        .catch(() => {}),
    ),
  ).then(() => undefined);
  return pending;
}

// cópia do estampo k (ou null, se o modelo não carregou ou ainda não chegou)
export function stampModel(k) {
  const model = templates.get(k);
  return model ? model.clone(true) : null;
}

// só para testes
export function resetStampModels() {
  templates.clear();
  pending = null;
}
