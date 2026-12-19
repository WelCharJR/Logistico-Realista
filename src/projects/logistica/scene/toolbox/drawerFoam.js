import * as THREE from "three";
import { BOX } from "../../domain/tools/toolbox.js";
import { COLORS } from "../core/theme.js";
import { buildFoam } from "../hangar/foam.js";

// Espuma de uma gaveta da caixa: o recorte de cada ferramenta e o contorno colorido da separada e da
// marcada. Refeita só quando muda um recorte (lugar, formato ou cor).

const CUT = 0.7; // quanto da ferramenta entra na espuma
export const FOAM_H = 0.044; // um pouco abaixo da borda da gaveta
const RING = { separada: COLORS.yellow, marcada: COLORS.green };
const FLOOR = { marcada: COLORS.green };

// here: [[key, { spot, state, outline, holder }]] das ferramentas da gaveta; cada uma ganha floorY, a
// altura do fundo do recorte dela.
export function createDrawerFoam() {
  const group = new THREE.Group();
  let foam = null;
  let rings = [];
  let last = null;
  function clear() {
    foam?.dispose();
    if (foam) group.remove(foam.group);
    rings.forEach((r) => (group.remove(r), r.geometry.dispose(), r.material.dispose()));
    rings = [];
    foam = null;
  }
  return {
    group,
    dress(here) {
      const key = here.map(([k, e]) => [k, e.spot.x, e.spot.z, e.state, !!e.holder].join()).join(";");
      if (key === last) return;
      last = key;
      clear();
      const byKey = new Map(here);
      const spots = here.map(([k, e]) => ({ ...e.spot, toolId: k }));
      foam = buildFoam({ w: BOX.w, d: BOX.d, thickness: FOAM_H, spots, cutDepth: (s) => Math.min(s.h * CUT, FOAM_H - 0.004), outlines: new Map(here.map(([k, e]) => [k, e.outline])), floorColor: (s) => FLOOR[byKey.get(s.toolId).state] || null });
      group.add(foam.group);
      for (const [k, e] of here) {
        e.floorY = foam.floors.find((f) => f.userData.toolId === k).userData.floorY;
        if (!RING[e.state]) continue;
        const { x, z, w, d } = e.spot;
        const pts = (e.outline || [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]).map(([px, pz]) => new THREE.Vector3(x + px, FOAM_H + 0.002, z + pz));
        const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: RING[e.state] }));
        ring.raycast = () => {};
        rings.push(ring);
        group.add(ring);
      }
    },
    dispose: () => (clear(), group.removeFromParent()),
  };
}
