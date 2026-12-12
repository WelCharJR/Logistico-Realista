import * as THREE from "three";
import { holeAt } from "../../domain/tools/brocario.js";
import { INSERT_TOP } from "./buildBrocario.js";

// Broca que "dá uma levantada" no furo: a do furo sob o mouse e a do furo escolhido (cartão ou
// busca) sobem um pouco, como quem puxa a broca para ler; ao sair, voltam a assentar.
//   hover(raycaster): o mouse passou pela cena (raio já mirado do mouse);
//   select(brocarioId, holeId): furo escolhido no cartão (ou o que o mouse está em cima na lista);
//   update(dt): anima, a cada quadro.
export const LIFT = 0.015; // 15 mm: a mais alta (BIT_MAX) fica 18 mm abaixo do vidro com a tampa fechada
const SECONDS = 0.18;
const GRAB = 0.005; // 5 mm em volta do eixo da broca contam como "em cima dela"

export function createBitLift(stage) {
  let hovered = null; // { id, hole }
  let selected = null;
  const toLocal = new THREE.Matrix4();
  const ray = new THREE.Ray();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -INSERT_TOP);
  const at = new THREE.Vector3();
  const clear = () => (hovered = null);
  // Mouse fora da tela: a broca assenta. A entrada ainda chama hover() ao sair (com o raio antigo),
  // então hover fica surdo até o mouse voltar a mexer na tela.
  let out = false;
  const leave = () => ((out = true), clear());
  const back = () => (out = false);
  const el = stage.renderer?.domElement;
  el?.addEventListener("pointerleave", leave);
  el?.addEventListener("pointermove", back);

  const ownerOf = (o) => {
    while (o && o.userData?.kind !== "brocario") o = o.parent;
    return o;
  };

  // A broca em pé não recebe raio (o clique é da caixa): o mouse "pega" a broca pela distância do
  // raio até o eixo dela (base → ponta), a mais perto da câmera.
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const onRay = new THREE.Vector3();
  const bitUnder = (r) => {
    let best = null;
    let far = Infinity;
    for (const [id, g] of stage.brocarioMeshes || []) {
      for (const [hole, bit] of g.userData.bits || []) {
        bit.localToWorld(a.set(0, 0, 0));
        bit.localToWorld(b.set(0, bit.userData.height || 0, 0));
        if (r.distanceSqToSegment(a, b, onRay) > GRAB * GRAB) continue;
        const along = onRay.distanceTo(r.origin);
        if (along < far) [far, best] = [along, { id, hole }];
      }
    }
    return best;
  };

  return {
    hover(raycaster) {
      if (out) return clear();
      const onBit = bitUnder(raycaster.ray);
      if (onBit) return (hovered = onBit);
      const meshes = [...(stage.brocarioMeshes?.values() || [])];
      const g = meshes.length ? ownerOf(raycaster.intersectObjects(meshes, true)[0]?.object) : null;
      if (!g) return clear();
      // o furo é o do ponto em que o raio cruza o forro (não o vidro da tampa, mais alto)
      ray.copy(raycaster.ray).applyMatrix4(toLocal.copy(g.matrixWorld).invert());
      const hole = ray.intersectPlane(plane, at) ? holeAt(at.x, at.z, g.userData.cols) : null;
      hovered = hole && g.userData.bits?.has(hole) ? { id: g.userData.id, hole } : null;
    },
    select(id, hole) {
      selected = id && hole ? { id, hole } : null;
    },
    update(dt) {
      for (const [id, g] of stage.brocarioMeshes || []) {
        for (const [hole, bit] of g.userData.bits || []) {
          const up = (hovered?.id === id && hovered.hole === hole) || (selected?.id === id && selected.hole === hole);
          bit.userData.baseY ??= bit.position.y;
          const k = bit.userData.liftK ?? 0;
          const to = up ? 1 : 0;
          if (k === to) continue;
          const next = stage.reducedMotion ? to : to > k ? Math.min(1, k + dt / SECONDS) : Math.max(0, k - dt / SECONDS);
          bit.userData.liftK = next;
          bit.position.y = bit.userData.baseY + LIFT * (1 - Math.pow(1 - next, 3)); // sai rápido e assenta devagar
        }
      }
    },
    dispose() {
      el?.removeEventListener("pointerleave", leave);
      el?.removeEventListener("pointermove", back);
      hovered = selected = null;
    },
  };
}
