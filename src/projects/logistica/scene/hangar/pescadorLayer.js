import * as THREE from "three";
import { buildPescador, pescadorShape } from "./buildPescador.js";
import { disposeTree } from "../core/theme.js";

// Armários pescador na cena, iguais a layout.pescadores: entram e saem sem refazer a cena; mover e
// girar só reposiciona; mudar o número de caixas ou o formato de uma refaz só aquele armário.
// sync(list, { skip }): skip = id do armário sendo arrastado (fica com o mouse/dedo).
export function createPescadorLayer(stage) {
  const { scene, pescadorMeshes } = stage;
  const remove = (id) => {
    const g = pescadorMeshes.get(id);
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
        } else if (p.id !== skip) {
          g.position.set(p.x, g.position.y, p.z);
          g.rotation.y = THREE.MathUtils.degToRad(p.rotation || 0);
        }
      }
      return rebuilt;
    },
    dispose() {
      [...pescadorMeshes.keys()].forEach(remove);
    },
  };
}
