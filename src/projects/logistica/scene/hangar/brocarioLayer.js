import * as THREE from "three";
import { buildBrocario } from "./buildBrocario.js";
import { disposeTree } from "../core/theme.js";

// Brocários na cena, iguais a layout.brocarios: entrar e sair não refaz os outros. Mudar as brocas
// refaz só o brocário que mudou (as etiquetas e as brocas vêm do modelo); mover só reposiciona.
// sync(brocarios, { skip }): skip = id do brocário sendo arrastado (fica com o mouse).
const bitsKey = (b) => JSON.stringify([b.cols, b.rows, b.bits || []]);

export function createBrocarioLayer(stage) {
  const { scene } = stage;
  stage.brocarioMeshes ??= new Map();
  const meshes = stage.brocarioMeshes;
  const remove = (id) => {
    const g = meshes.get(id);
    if (!g) return;
    scene.remove(g);
    disposeTree(g);
    meshes.delete(id);
  };
  return {
    sync(brocarios = [], { skip = null } = {}) {
      const ids = new Set(brocarios.map((b) => b.id));
      [...meshes.keys()].filter((id) => !ids.has(id)).forEach(remove);
      for (const b of brocarios) {
        const key = bitsKey(b);
        let g = meshes.get(b.id);
        if (g && g.userData.bitsKey !== key) {
          remove(b.id); // conteúdo mudou: as etiquetas e as brocas são refeitas
          g = null;
        }
        if (!g) {
          g = buildBrocario(b);
          g.userData.bitsKey = key;
          meshes.set(b.id, g);
          scene.add(g);
        }
        g.userData.on = b.on || null;
        if (b.id !== skip && !g.userData.on) {
          g.position.set(b.x, 0, b.z);
          g.rotation.y = THREE.MathUtils.degToRad(b.rotation || 0);
        }
      }
    },
    // A cada quadro: o que está em cima de um pescador acompanha o armário (inclusive enquanto ele é
    // arrastado ou ganha caixas e fica mais alto). skip = brocário que o mouse está levando.
    follow(skip = null) {
      for (const [id, g] of meshes) {
        const pe = g.userData.on && id !== skip && stage.pescadorMeshes?.get(g.userData.on);
        if (!pe) continue;
        g.position.set(pe.position.x, pe.userData.height || 0, pe.position.z);
        g.rotation.y = pe.rotation.y;
      }
    },
    dispose() {
      [...meshes.keys()].forEach(remove);
    },
  };
}
