import { trackLoad } from "../core/loadTracker.js";
import { FRONT_FACE, PITCH } from "./chestDims.js";

// A caixa modelada no Blender (public/models/caixa/caixa.glb), nas medidas de chestDims.js. Partes:
// corpo (para 5 gavetas), tampa, trava_E/D_base com a alavanca (trava_E/D) e o arame (arame_E/D), e uma
// gaveta, uma chapinha e um gancho, que a cena repete. Carregada uma vez; enquanto não chega (ou se
// faltar) fica o desenho em código (chestShapes.js).

const DRAWERS = 5; // gavetas do corpo modelado
const CUT_Y = 0.2; // entre dois rebaixos da lateral: daqui para cima sobe quando há mais gavetas
const BAY = { x: 0.327, z: [-0.187, 0.18], y: [0.362, 0.395], floor: 0.36 }; // divisórias baixas debaixo da tampa, no modelo
const PARTS = ["corpo", "tampa", "trava_E_base", "trava_D_base", "gaveta", "chapinha", "gancho"];
let template = null;
let pending = null;

function defaultLoad(url) {
  return trackLoad(import("three/examples/jsm/loaders/GLTFLoader.js")
    .then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url))
    .then((gltf) => gltf.scene));
}

const baseUrl = () => (import.meta.env?.BASE_URL ?? "/") + "models/caixa/";

export function loadChestModel({ load = defaultLoad, base = baseUrl() } = {}) {
  return (pending ??= load(base + "caixa.glb")
    .then((loaded) => {
      if (!loaded || PARTS.some((p) => !loaded.getObjectByName(p))) return;
      // as caixas montadas usam as mesmas geometrias e materiais: quem desmonta uma não os libera
      loaded.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.userData.shared = o.material.userData.shared = true;
        o.castShadow = o.receiveShadow = true;
      });
      clearBay(loaded.getObjectByName("corpo"));
      template = loaded;
    })
    .catch(() => {}));
}

// o compartimento da tampa leva espuma, como as gavetas: as divisórias do modelo descem até o fundo
function clearBay(body) {
  body.traverse((o) => {
    if (!o.isMesh || o.material.name !== "plastico_preto") return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      if (Math.abs(x) < BAY.x && z > BAY.z[0] && z < BAY.z[1] && y > BAY.y[0] && y < BAY.y[1]) p.setY(i, BAY.floor);
    }
  });
}

export const chestModel = () => template;

// só para testes
export function resetChestModel() {
  template = pending = null;
}

// corpo mais alto: o que está acima do corte sobe; as paredes que o cruzam esticam
function raise(kit, mesh, dy) {
  const g = kit.geo(mesh.geometry.clone());
  g.userData = {};
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > CUT_Y) p.setY(i, p.getY(i) + dy);
  g.computeBoundingBox(); // o clone traz os limites do corpo mais baixo (toque e recorte da câmera)
  g.computeBoundingSphere();
  mesh.geometry = g;
}

export function modelChest(kit, model) {
  const part = (name) => model.getObjectByName(name).clone(true);
  const meshes = [];
  model.traverse((o) => o.isMesh && meshes.push(o));

  function shell(group, n) {
    const dy = PITCH * (n - DRAWERS);
    const body = part("corpo");
    if (dy) body.traverse((o) => o.isMesh && raise(kit, o, dy));
    const top = ["tampa", "trava_E_base", "trava_D_base"].map(part);
    for (const o of top) o.position.y += dy;
    group.add(body, ...top);
    return { levers: ["trava_E", "trava_D"].map((name) => group.getObjectByName(name)), lid: top[0] }; // a origem da tampa é a dobradiça
  }

  function drawer(g, front) {
    const o = part("gaveta");
    o.position.set(0, 0, 0);
    front.add(o);
  }

  const only = (name) => {
    const o = model.getObjectByName(name);
    return { geometry: o.geometry, material: o.material };
  };
  return {
    shell,
    drawer,
    badge: { disc: only("chapinha"), hook: only("gancho") },
    lidTop: 0.02,
    sealZ: FRONT_FACE + 0.0012, // o selo da frente já vem no modelo: o número fica sobre ele
    // só os metais refletem o ambiente: sem ele, metal de verdade fica preto
    setEnvironment(texture) {
      for (const { material: m } of meshes) {
        if (m.metalness < 0.5 || m.envMap === texture) continue;
        m.envMap = texture;
        m.needsUpdate = true;
      }
    },
  };
}

export const modelFits = (n) => Boolean(template) && n >= DRAWERS;
