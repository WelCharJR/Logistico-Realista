import * as THREE from "three";
import { buildPescador, pescadorShape } from "./buildPescador.js";
import { disposeTree } from "../core/theme.js";

// Caixa fora do armário (no ponto de recolha ou na logística): o lugar dela fica "fantasma".
const GHOST = new THREE.MeshStandardMaterial({ color: "#9aa4b2", transparent: true, opacity: 0.18, depthWrite: false });
GHOST.userData.shared = true;
function ghostTray(tray, on) {
  tray.traverse((o) => {
    if (!o.isMesh) return;
    if (on && !o.userData.solid) {
      o.userData.solid = o.material;
      o.material = GHOST;
    } else if (!on && o.userData.solid) {
      o.material = o.userData.solid;
      delete o.userData.solid;
    }
  });
}
const trays = (g) => g.children.filter((c) => c.userData.drawerId);

// Armários pescador na cena, iguais a layout.pescadores: entram e saem sem refazer a cena; mover e
// girar só reposiciona; mudar o número de caixas ou o formato de uma refaz só aquele armário.
// sync(list, { skip }): skip = id do armário sendo arrastado (fica com o mouse/dedo).
// setAway(map): caixas fora do armário ficam translúcidas.
export function createPescadorLayer(stage) {
  const { scene, pescadorMeshes } = stage;
  let away = new Map(); // "PE-01:3" → status (setAway)
  const paint = (g, id) => trays(g).forEach((t) => ghostTray(t, away.has(`${id}:${t.userData.drawerId}`)));
  const remove = (id) => {
    const g = pescadorMeshes.get(id);
    trays(g).forEach((t) => ghostTray(t, false)); // devolve os materiais próprios para serem liberados
    scene.remove(g);
    disposeTree(g);
    pescadorMeshes.delete(id);
  };
  return {
    // devolve os ids refeitos (a caixa aberta neles precisa ser reaberta)
    sync(list = [], { skip = null } = {}) {
      const ids = new Set(list.map((p) => p.id));
      [...pescadorMeshes.keys()].filter((id) => !ids.has(id)).forEach(remove);
      const rebuilt = [];
      for (const p of list) {
        let g = pescadorMeshes.get(p.id);
        if (g && g.userData.shape !== pescadorShape(p)) {
          remove(p.id);
          g = null;
          rebuilt.push(p.id);
        }
        if (!g) {
          g = buildPescador(p);
          g.userData.shape = pescadorShape(p);
          pescadorMeshes.set(p.id, g);
          scene.add(g);
          paint(g, p.id);
        } else if (p.id !== skip) {
          g.position.set(p.x, g.position.y, p.z);
          g.rotation.y = THREE.MathUtils.degToRad(p.rotation || 0);
        }
      }
      return rebuilt;
    },
    // caixas fora do lugar (fila de reposição)
    setAway(next = new Map()) {
      away = next;
      for (const [id, g] of pescadorMeshes) paint(g, id);
    },
    dispose() {
      [...pescadorMeshes.keys()].forEach(remove);
    },
  };
}
