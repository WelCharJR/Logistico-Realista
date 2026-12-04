import * as THREE from "three";
import { buildCabinet, paintCabinet } from "./buildCabinet.js";
import { disposeTree } from "../core/theme.js";

// Gaveteiros na cena, iguais a layout.cabinets: entram e saem sem refazer a cena; mover e girar
// só reposiciona; o selo (ponto vermelho) é repintado a cada sincronização.
// sync(cabinets, { skip, now }): skip = id do gaveteiro sendo arrastado (fica com o mouse).
export function createCabinetLayer(stage) {
  const { scene, cabinetMeshes } = stage;
  const remove = (id) => {
    const g = cabinetMeshes.get(id);
    scene.remove(g);
    disposeTree(g);
    cabinetMeshes.delete(id);
  };
  return {
    sync(cabinets = [], { skip = null, now = Date.now() } = {}) {
      const ids = new Set(cabinets.map((c) => c.id));
      [...cabinetMeshes.keys()].filter((id) => !ids.has(id)).forEach(remove);
      for (const c of cabinets) {
        let g = cabinetMeshes.get(c.id);
        if (!g) {
          g = buildCabinet(c);
          cabinetMeshes.set(c.id, g);
          scene.add(g);
        } else if (c.id !== skip) {
          g.position.set(c.x, g.position.y, c.z);
          g.rotation.y = THREE.MathUtils.degToRad(c.rotation || 0);
        }
        paintCabinet(g, c, now);
      }
    },
    dispose() {
      [...cabinetMeshes.keys()].forEach(remove);
    },
  };
}
