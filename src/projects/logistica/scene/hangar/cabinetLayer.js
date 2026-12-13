import * as THREE from "three";
import { buildCabinet, dressCabinet, paintCabinet } from "./buildCabinet.js";
import { loadCabinetModels } from "./cabinetModels.js";
import { disposeTree } from "../core/theme.js";
import { buildBoard, dressBoard, loadBoardModels } from "./buildBoard.js";
import { fillBoard } from "./boardTools.js";
import { isBoard } from "../../domain/tools/cabinet.js";
import { sharedToolModels } from "../tools/toolModels.js";

// Gaveteiros na cena, iguais a layout.cabinets: entram e saem sem refazer a cena; mover e girar
// só reposiciona; o selo (ponto vermelho) é repintado a cada sincronização.
// sync(cabinets, { skip, now }): skip = id do gaveteiro sendo arrastado (fica com o mouse).
// Quadros de ferramentas (model "quadro") também ficam aqui: as ferramentas deles estão sempre à
// vista, refeitas quando muda o que aparece (quais, tipo, tamanho, quem está fora).
const boardShape = (c) => JSON.stringify(c.drawers.map((d) => d.tools.map((t) => [t.id, t.type, t.size, !!t.out, t.stamps ?? null, t.at ?? null])));

export function createCabinetLayer(stage, { models = sharedToolModels() } = {}) {
  const { scene, cabinetMeshes } = stage;
  const remove = (id) => {
    const g = cabinetMeshes.get(id);
    scene.remove(g);
    disposeTree(g);
    cabinetMeshes.delete(id);
  };
  // gaveteiro do Blender: quando chegar, veste os que já estão na cena (os novos já nascem vestidos)
  let alive = true;
  loadCabinetModels().then(() => {
    if (alive) cabinetMeshes.forEach((g) => g.userData.model !== "quadro" && dressCabinet(g));
  });
  loadBoardModels().then(() => {
    if (alive) cabinetMeshes.forEach((g) => g.userData.model === "quadro" && dressBoard(g));
  });
  return {
    sync(cabinets = [], { skip = null, now = Date.now() } = {}) {
      const ids = new Set(cabinets.map((c) => c.id));
      [...cabinetMeshes.keys()].filter((id) => !ids.has(id)).forEach(remove);
      for (const c of cabinets) {
        let g = cabinetMeshes.get(c.id);
        if (g && isBoard(c) !== (g.userData.model === "quadro")) remove(c.id), (g = null);
        if (!g) {
          g = isBoard(c) ? buildBoard(c) : buildCabinet(c);
          cabinetMeshes.set(c.id, g);
          scene.add(g);
        } else if (c.id !== skip) {
          g.position.set(c.x, g.position.y, c.z);
          g.rotation.y = THREE.MathUtils.degToRad(c.rotation || 0);
        }
        paintCabinet(g, c, now);
        if (isBoard(c) && g.userData.shape !== boardShape(c)) {
          g.userData.shape = boardShape(c);
          fillBoard(g, c, models);
        }
      }
    },
    dispose() {
      alive = false;
      [...cabinetMeshes.keys()].forEach(remove);
    },
  };
}
