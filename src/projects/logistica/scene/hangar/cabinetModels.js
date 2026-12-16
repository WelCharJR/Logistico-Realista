// Gaveteiro modelado no Blender (public/models/gaveteiro/): corpo.glb (tudo menos as gavetas, nas
// coordenadas do grupo do gaveteiro) e gaveta-rasa.glb / gaveta-funda.glb (a frente de uma gaveta,
// com origem no meio da altura e na face de trás da frente, como o grupo da gaveta em buildCabinet).
// Carregados uma vez; enquanto não chegam (ou se faltarem) fica o desenho em código.
import { trackLoad } from "../core/loadTracker.js";

const FILES = { corpo: "corpo", rasa: "gaveta-rasa", funda: "gaveta-funda" };
const templates = new Map();
let pending = null;

function defaultLoad(url) {
  return trackLoad(import("three/examples/jsm/loaders/GLTFLoader.js")
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
    .then((gltf) => gltf.scene));
}

const baseUrl = () => (import.meta.env?.BASE_URL ?? "/") + "models/gaveteiro/";

export function loadCabinetModels({ load = defaultLoad, base = baseUrl() } = {}) {
  if (pending) return pending;
  pending = Promise.all(
    Object.entries(FILES).map(([key, file]) =>
      load(`${base}${file}.glb`)
        .then((loaded) => {
          const model = loaded?.scene ?? loaded;
          if (!model) return;
          // todos os gaveteiros usam as mesmas geometrias e materiais: a limpeza da cena não os libera
          model.traverse((node) => {
            if (node.geometry) node.geometry.userData.shared = true;
            for (const item of [node.material].flat()) if (item) item.userData.shared = true;
            if (node.isMesh) node.castShadow = node.receiveShadow = true;
          });
          templates.set(key, model);
        })
        .catch(() => {}),
    ),
  ).then(() => undefined);
  return pending;
}

// cópia da peça (corpo, rasa ou funda), ou null se não carregou
export function cabinetPart(key) {
  const model = templates.get(key);
  return model ? model.clone(true) : null;
}

// só para testes
export function resetCabinetModels() {
  templates.clear();
  pending = null;
}
