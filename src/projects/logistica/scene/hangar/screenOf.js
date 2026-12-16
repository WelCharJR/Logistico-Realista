import * as THREE from "three";
import { findStation } from "../../domain/stations/stations.js";

// Ponto na tela (px do canvas) de um objeto do hangar: topo da estante/gaveteiro/pescador/sala ou centro da
// área/caminho no chão. As bolhas de ação do celular seguem esse ponto a cada quadro.
export function createScreenOf(stage, layoutRef) {
  const { camera, renderer, kanbanMeshes, cabinetMeshes, pescadorMeshes } = stage;
  const v = new THREE.Vector3();
  const box = new THREE.Box3();
  const corner = new THREE.Vector3();
  const center = (points = []) => {
    if (!points.length) return null;
    const xs = points.map((p) => p.x),
      zs = points.map((p) => p.z);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
  };
  return (id) => {
    const mesh = kanbanMeshes.get(id) || cabinetMeshes.get(id) || stage.brocarioMeshes?.get(id) || pescadorMeshes?.get(id) || stage.roomMeshes?.get(id);
    if (mesh) {
      box.setFromObject(mesh);
      // topo e base do objeto na tela (os 8 cantos da caixa): a bolha não pode cair em cima dele
      const el = renderer.domElement;
      let top = Infinity, bottom = -Infinity;
      for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) {
        corner.set(cx, cy, cz).project(camera);
        const sy = ((1 - corner.y) / 2) * el.clientHeight;
        top = Math.min(top, sy);
        bottom = Math.max(bottom, sy);
      }
      v.set((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2).project(camera);
      return { x: ((v.x + 1) / 2) * el.clientWidth, y: Math.min(((1 - v.y) / 2) * el.clientHeight, top), bottom, visible: v.z > -1 && v.z < 1 };
    } else {
      const l = layoutRef.current;
      const item = (l.areas || []).find((a) => a.id === id) || (l.paths || []).find((p) => p.id === id);
      const st = !item && findStation(l, id)?.station;
      const c = st ? { x: st.x, z: st.z } : item && center(item.points);
      if (!c) return null;
      const root = stage.drawnById?.get((st ? "station:" : "area:") + id)?.root; // sendo movida: segue o deslocamento
      v.set(c.x + (root?.position.x || 0), 0, c.z + (root?.position.z || 0));
    }
    v.project(camera);
    const el = renderer.domElement;
    return { x: ((v.x + 1) / 2) * el.clientWidth, y: ((1 - v.y) / 2) * el.clientHeight, visible: v.z > -1 && v.z < 1 };
  };
}
