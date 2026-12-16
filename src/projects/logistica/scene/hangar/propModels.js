import { trackLoad } from "../core/loadTracker.js";
import { disposeTree } from "../core/theme.js";

// Adereços modelados no Blender (public/models/aderecos/<nome>.glb), em metros, origem no chão:
// empilhadeira (garfo para +z, nó "beacon" com a luz giratória), carregador (frente para +z),
// porta-pessoas (origem no meio da porta, no plano da parede, virada para +z), rebocador e reboque
// do carrinho (frente para +z), catraca (origem no poste) e operador (peças soltas: operatorModel.js).
// Carregados uma vez; quem foi montado em código antes de chegarem é trocado ao chegar (dressProp),
// e se faltarem fica o desenho em código.

export const PROP_FILES = ["empilhadeira", "carregador", "porta-pessoas", "rebocador", "reboque", "catraca", "operador"];
const templates = new Map();
let pending = null;

function defaultLoad(url) {
  return trackLoad(import("three/examples/jsm/loaders/GLTFLoader.js")
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
    .then((gltf) => gltf.scene));
}

const baseUrl = () => (import.meta.env?.BASE_URL ?? "/") + "models/aderecos/";

export function loadPropModels({ load = defaultLoad, base = baseUrl() } = {}) {
  if (pending) return pending;
  pending = Promise.all(
    PROP_FILES.map((name) =>
      load(`${base}${name}.glb`)
        .then((loaded) => {
          const model = loaded?.scene ?? loaded;
          if (!model) return;
          // todas as cópias usam as mesmas geometrias e materiais: a limpeza da cena não os libera
          model.traverse((node) => {
            if (node.geometry) node.geometry.userData.shared = true;
            for (const item of [node.material].flat()) if (item) item.userData.shared = true;
            if (node.isMesh) node.castShadow = node.receiveShadow = true;
          });
          templates.set(name, model);
        })
        .catch(() => {}),
    ),
  ).then(() => undefined);
  return pending;
}

// cópia do adereço, ou null se não carregou
export function propModel(name) {
  const model = templates.get(name);
  return model ? model.clone(true) : null;
}

// cópia de um nó do adereço (ex.: o braço do operador), na origem, ou null
export function propPart(name, node) {
  const found = templates.get(name)?.getObjectByName(node);
  if (!found) return null;
  const part = found.clone(true);
  part.position.set(0, 0, 0);
  part.quaternion.identity();
  return part;
}

export const propLoaded = (name) => templates.has(name);

// Troca o filho "codigo" de `group` (o desenho em código; o resto, como o palete da empilhadeira,
// fica) pelo modelo `name`, com a mesma posição e giro, agora se já carregou ou assim que carregar.
// `after(model)` ajusta o grupo (ex.: aponta userData.beacon para o nó novo).
export function dressProp(group, name, after = () => {}) {
  const swap = () => {
    const code = group.getObjectByName("codigo");
    if (!code || code.parent !== group) return;
    const model = propModel(name);
    if (!model) return;
    model.name = "modelo";
    model.position.copy(code.position);
    model.quaternion.copy(code.quaternion);
    group.remove(code);
    disposeTree(code);
    group.add(model);
    after(model);
  };
  if (templates.has(name)) swap();
  else loadPropModels().then(swap);
}

// só para testes
export function resetPropModels() {
  templates.clear();
  pending = null;
}
