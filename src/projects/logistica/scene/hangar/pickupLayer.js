import * as THREE from "three";
import { addBox, disposeTree, mat } from "../core/theme.js";
import { PESCADOR } from "../../domain/pescador/pescador.js";
import { BOX } from "./buildPescador.js";

// Ponto de recolha (área "pickup"): as caixas de pescador pedidas ficam empilhadas ali até a
// logística levar. Cada pescador manda as suas para o ponto mais perto dele.
const TRAY = "#3c4a45";

const centerOf = (points) => ({
  x: points.reduce((s, p) => s + p.x, 0) / points.length,
  z: points.reduce((s, p) => s + p.z, 0) / points.length,
});

// away: Map("PE-01:3" → "aberto" | "recolhido"); só as "aberto" estão no ponto.
export function pickupStacks(areas = [], pescadores = [], away = new Map()) {
  const points = areas.filter((a) => a.type === "pickup" && a.points?.length >= 3).map((a) => ({ areaId: a.id, ...centerOf(a.points), boxes: [] }));
  if (!points.length) return [];
  for (const [key, status] of away) {
    if (status !== "aberto") continue;
    const [pescadorId, boxId] = key.split(":");
    const p = pescadores.find((x) => x.id === pescadorId);
    if (!p) continue;
    const near = points.reduce((best, pt) => (Math.hypot(pt.x - p.x, pt.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z) ? pt : best));
    near.boxes.push({ pescadorId, boxId });
  }
  return points.filter((pt) => pt.boxes.length);
}

export function createPickupLayer(stage) {
  const root = new THREE.Group();
  root.name = "pickup-stacks";
  stage.scene.add(root);
  const clear = () => {
    for (const g of [...root.children]) {
      root.remove(g);
      disposeTree(g);
    }
  };
  return {
    sync(areas, pescadores, away) {
      clear();
      for (const st of pickupStacks(areas, pescadores, away)) {
        const g = new THREE.Group();
        g.position.set(st.x, 0, st.z);
        st.boxes.forEach((b, i) => {
          const m = addBox(g, BOX.w, PESCADOR.boxH, BOX.d, 0, PESCADOR.boxH / 2 + i * (PESCADOR.boxH + 0.004), 0, mat(TRAY, { roughness: 0.6 }), { radius: 0.006 });
          m.rotation.y = (i % 2 ? 1 : -1) * 0.06; // pilha de verdade nunca fica alinhada
          m.userData.pickup = b;
        });
        root.add(g);
      }
    },
    dispose() {
      clear();
      stage.scene.remove(root);
    },
  };
}
